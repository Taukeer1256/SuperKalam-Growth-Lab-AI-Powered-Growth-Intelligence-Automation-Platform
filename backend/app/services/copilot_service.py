"""Grounded AI Growth Copilot querying structured application metrics via controlled backend tools."""

import time
from typing import Any, Dict, List

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import sanitize_text_input
from app.models.models import CopilotConversation
from app.repositories.experiments_repo import ExperimentRepository
from app.schemas.copilot import CopilotChatRequest, CopilotChatResponse, CopilotMessageRecord
from app.services.ai_service import AIService
from app.services.analytics_service import AnalyticsService


class CopilotService:
    """Chat-based growth analyst grounded strictly in verified SQLite demonstration metrics."""

    def __init__(self, db: Session):
        self.db = db
        self.analytics = AnalyticsService(db)
        self.exp_repo = ExperimentRepository(db)
        self.ai = AIService()

    def get_history(self, conversation_key: str) -> List[CopilotConversation]:
        stmt = (
            select(CopilotConversation)
            .where(CopilotConversation.conversation_key == conversation_key)
            .order_by(CopilotConversation.id.asc())
        )
        return list(self.db.scalars(stmt).all())

    def _gather_grounded_context(self, period_days: int) -> Dict[str, Any]:
        """Controlled backend metric fetcher — prevents hallucinated or invented numbers."""
        overview = self.analytics.get_overview(period_days=period_days)
        acq = self.analytics.get_acquisition(period_days=period_days)
        funnel = self.analytics.get_funnel(period_days=period_days)
        ret = self.analytics.get_retention(period_days=period_days)
        exps = self.exp_repo.list_experiments(sort_by="ice_score", sort_order="desc")

        sorted_by_cvr = sorted(acq.channels, key=lambda c: c.conversion_rate_pct, reverse=True)
        sorted_by_vol = sorted(acq.channels, key=lambda c: c.signups, reverse=True)
        sorted_by_cac = sorted(acq.channels, key=lambda c: c.cac_inr, reverse=True)

        return {
            "period_days": overview.period_days,
            "date_window": f"{overview.start_date.isoformat()} to {overview.end_date.isoformat()}",
            "kpis": {k: {"value": v.value, "delta_pct": v.delta_pct, "unit": v.unit} for k, v in overview.kpis.items()},
            "best_converting_channel": sorted_by_cvr[0].model_dump() if sorted_by_cvr else {},
            "highest_volume_channel": sorted_by_vol[0].model_dump() if sorted_by_vol else {},
            "highest_cac_channel": sorted_by_cac[0].model_dump() if sorted_by_cac else {},
            "all_channels": [
                {
                    "name": c.channel_name,
                    "visitors": c.visitors,
                    "signups": c.signups,
                    "cvr_pct": c.conversion_rate_pct,
                    "activation_pct": c.activation_rate_pct,
                    "cac_inr": c.cac_inr,
                    "ltv_cac": c.ltv_cac_ratio,
                }
                for c in acq.channels
            ],
            "funnel_stages": [
                {
                    "stage": s.stage,
                    "users": s.users,
                    "stage_conv_pct": s.stage_conversion_pct,
                    "drop_off_pct": s.drop_off_pct,
                    "delta_pct": s.delta_pct,
                }
                for s in funnel.stages
            ],
            "largest_bottleneck": funnel.largest_bottleneck,
            "retention": {
                "d1_pct": ret.d1_retention_pct,
                "d7_pct": ret.d7_retention_pct,
                "d30_pct": ret.d30_retention_pct,
                "dau": ret.dau_latest,
                "wau": ret.wau_latest,
                "mau": ret.mau_latest,
                "stickiness_pct": ret.dau_mau_stickiness_pct,
                "churn_pct": ret.churn_rate_pct,
            },
            "top_experiments": [
                {
                    "id": e.id,
                    "name": e.name,
                    "stage": e.funnel_stage,
                    "ice_score": e.ice_score,
                    "status": e.status,
                    "primary_metric": e.primary_metric,
                }
                for e in exps[:5]
            ],
        }

    def chat(self, req: CopilotChatRequest) -> CopilotChatResponse:
        user_msg = sanitize_text_input(req.message, 2000)
        conv_key = sanitize_text_input(req.conversation_key, 64) or "default-growth-session"

        # Save user message
        self.db.add(
            CopilotConversation(
                conversation_key=conv_key,
                role="user",
                message=user_msg,
                evidence={},
                suggested_actions=[],
                generation_mode="user_input",
            )
        )
        self.db.flush()

        ctx = self._gather_grounded_context(req.period_days)

        # Build deterministic grounded analysis first (also serves as fallback & structural guide)
        det = self._build_grounded_analysis(user_msg, ctx)

        system_prompt = (
            "You are SuperKalam Growth Lab's AI Growth Copilot (synthetic demonstration data analyst). "
            "Use ONLY the numerical evidence provided in <metrics_context>. Never invent metrics, company stats, "
            "or claim proposed experiments have already run. Clearly separate Observed Data from Growth Hypotheses. "
            "Respond strictly as JSON with keys: reply (markdown string), observations (list of strings), "
            "hypotheses (list of strings)."
        )
        user_prompt = (
            f"Question: {user_msg}\n\n"
            f"<metrics_context>\n{ctx}\n</metrics_context>\n"
            "Provide concise founder-ready analysis with exact numbers from metrics_context."
        )

        ai_json, mode, _ = self.ai.chat_json(system_prompt, user_prompt)
        if ai_json and ai_json.get("reply"):
            reply = sanitize_text_input(str(ai_json["reply"]), 6000)
            observations = [sanitize_text_input(str(x), 400) for x in (ai_json.get("observations") or det["observations"])[:5]]
            hypotheses = [sanitize_text_input(str(x), 400) for x in (ai_json.get("hypotheses") or det["hypotheses"])[:5]]
            gen_mode = mode
        else:
            reply = det["reply"]
            observations = det["observations"]
            hypotheses = det["hypotheses"]
            gen_mode = "grounded_demo_analyst"

        evidence = det["evidence"]
        actions = det["suggested_actions"]

        self.db.add(
            CopilotConversation(
                conversation_key=conv_key,
                role="assistant",
                message=reply,
                evidence={"observations": observations, "hypotheses": hypotheses, **evidence},
                suggested_actions=actions,
                generation_mode=gen_mode,
            )
        )
        self.db.commit()

        history_rows = self.get_history(conv_key)
        return CopilotChatResponse(
            conversation_key=conv_key,
            reply=reply,
            observations=observations,
            hypotheses=hypotheses,
            evidence=evidence,
            suggested_actions=actions,
            generation_mode=gen_mode,
            history=[CopilotMessageRecord.model_validate(r) for r in history_rows],
        )

    def _build_grounded_analysis(self, query: str, ctx: Dict[str, Any]) -> Dict[str, Any]:
        q = query.lower()
        kpis = ctx["kpis"]
        best_cvr = ctx["best_converting_channel"]
        top_vol = ctx["highest_volume_channel"]
        high_cac = ctx["highest_cac_channel"]
        bottleneck = ctx["largest_bottleneck"]
        ret = ctx["retention"]
        top_exp = ctx["top_experiments"][0] if ctx["top_experiments"] else {}

        if "channel" in q or "acquisition" in q:
            obs = [
                f"[Synthetic {ctx['period_days']}d] {best_cvr.get('channel_name')} leads in conversion efficiency at {best_cvr.get('conversion_rate_pct')}% signup CVR and {best_cvr.get('activation_rate_pct')}% activation.",
                f"{top_vol.get('channel_name')} drives the largest signup volume ({top_vol.get('signups')} signups from {top_vol.get('visitors'):,} visitors).",
                f"{high_cac.get('channel_name')} carries the highest blended CAC at ₹{high_cac.get('cac_inr', 0):,.0f} with {high_cac.get('activation_rate_pct')}% activation.",
            ]
            hyps = [
                "Routing paid & social clicks to a free 5-minute UPSC Readiness Assessment instead of a generic signup page could improve conversion and lower effective CAC.",
                "Scaling peer scorecard sharing in Referrals and topic SEO quizzes in Organic Search compounds low-CAC growth.",
            ]
            actions = [
                {"label": "Inspect Acquisition Channels", "route": "/acquisition"},
                {"label": "Build Assessment UTM Campaign", "route": "/acquisition"},
            ]
            evidence = {"channels": ctx["all_channels"][:4], "period": ctx["date_window"]}
            reply = (
                f"### Channel Performance Summary *(Synthetic {ctx['period_days']}-Day Demo Data)*\n\n"
                f"**Observed Data:**\n"
                f"- **Highest Conversion Rate**: {best_cvr.get('channel_name')} at **{best_cvr.get('conversion_rate_pct')}%** CVR ({best_cvr.get('signups')} signups, ₹{best_cvr.get('cac_inr', 0):,.0f} CAC).\n"
                f"- **Highest Volume**: {top_vol.get('channel_name')} generated **{top_vol.get('signups')} signups** ({top_vol.get('visitors'):,} visitors).\n"
                f"- **Highest Cost / CAC**: {high_cac.get('channel_name')} at **₹{high_cac.get('cac_inr', 0):,.0f} CAC** and {high_cac.get('activation_rate_pct')}% activation.\n\n"
                "**Growth Hypotheses (Proposed, Not Executed):**\n"
                + "\n".join(f"- {h}" for h in hyps)
            )
        elif "drop" in q or "funnel" in q or "bottleneck" in q:
            obs = [
                f"Largest post-signup funnel bottleneck is **{bottleneck.get('stage')}** with a **{bottleneck.get('drop_off_pct')}% drop-off** ({bottleneck.get('stage_conversion_pct')}% stage conversion).",
                f"Overall Visitor-to-Signup rate is {kpis['signup_conversion_rate']['value']}% ({kpis['signup_conversion_rate']['delta_pct']:+.1f}% vs prior period).",
                f"Activation rate stands at {kpis['activation_rate']['value']}% ({kpis['activated_users']['value']:.0f} activated learners).",
            ]
            hyps = [
                f"Addressing {bottleneck.get('stage')} via '{bottleneck.get('recommended_focus')}' offers the highest leverage on downstream paid conversion.",
            ]
            actions = [
                {"label": "Simulate Funnel Lift", "route": "/funnel"},
                {"label": "Launch Readiness Assessment", "route": "/assessment"},
            ]
            evidence = {"funnel_stages": ctx["funnel_stages"], "largest_bottleneck": bottleneck}
            reply = (
                f"### AARRR Funnel Bottleneck Analysis *(Synthetic Demo Data)*\n\n"
                f"**Observed Data:**\n"
                f"- **Largest Funnel Drop-off**: Entering **{bottleneck.get('stage')}** (**{bottleneck.get('drop_off_pct')}% drop-off**, {bottleneck.get('users_remaining')} learners remaining).\n"
                f"- **Signup Conversion**: {kpis['signup_conversion_rate']['value']}% | **Activation**: {kpis['activation_rate']['value']}% | **Free-to-Paid**: {kpis['free_to_paid_conversion']['value']}%.\n\n"
                "**Hypotheses & Next Tests:**\n"
                f"- {hyps[0]}\n"
                "- Use the Conversion Simulator in `/funnel` to model projected MRR impact before running experiments."
            )
        elif "declin" in q or "signup" in q or "why" in q:
            delta_cvr = kpis["signup_conversion_rate"]["delta_pct"]
            obs = [
                f"Period signup conversion rate is {kpis['signup_conversion_rate']['value']}% ({delta_cvr:+.2f}% change vs previous {ctx['period_days']} days).",
                f"Blended CAC is ₹{kpis['cac']['value']:,.0f} ({kpis['cac']['delta_pct']:+.1f}% vs prior period).",
                f"Social & paid channels show lower signup conversion ({high_cac.get('conversion_rate_pct')}% on {high_cac.get('channel_name')}) than Organic Search or Referrals.",
            ]
            hyps = [
                "Hypothesis 1 (Traffic Mix Shift): Rising share of colder top-of-funnel social/paid clicks lowers blended signup CVR when visitors hit a generic registration wall.",
                "Hypothesis 2 (Value-Before-Signup Gap): Aspirants want immediate diagnostic proof (a sample quiz or study plan) before creating an account.",
                "Hypothesis 3 (Form Friction): Multi-step registration causes mobile abandonment.",
            ]
            actions = [
                {"label": "Test CTA in A/B Lab", "route": "/ab-testing"},
                {"label": "Inspect Experiment #9 & #10", "route": "/experiments"},
            ]
            evidence = {"signup_cvr": kpis["signup_conversion_rate"], "cac": kpis["cac"]}
            reply = (
                f"### Diagnostic: Why Signup Conversion Could Be Softening *(Synthetic Demo Data)*\n\n"
                f"**Observed Data:**\n"
                f"- Signup conversion rate: **{kpis['signup_conversion_rate']['value']}%** ({delta_cvr:+.2f}% vs prior period).\n"
                f"- Total signups: **{int(kpis['new_signups']['value']):,}** from **{int(kpis['total_visitors']['value']):,}** visitors.\n\n"
                "**Distinguished Hypotheses (Require A/B Validation):**\n"
                + "\n".join(f"- {h}" for h in hyps)
            )
        elif "ice" in q or "experiment" in q or "priorit" in q:
            top3 = ctx["top_experiments"][:3]
            obs = [
                f"Highest-ICE proposed experiment is **{top_exp.get('name')}** (ICE = **{top_exp.get('ice_score')}**, Stage: {top_exp.get('stage')}, Status: {top_exp.get('status')}).",
                "All 15 seeded experiments remain in `Proposed` status — none are claimed as already executed.",
            ]
            hyps = [
                "Sequencing top-3 ICE items (Readiness Assessment -> 7-Day Onboarding Plan -> Signup Friction Reduction) aligns directly with the funnel's highest-drop stages.",
            ]
            actions = [
                {"label": "Open ICE Experiment Board", "route": "/experiments"},
                {"label": "View 30-Day Growth Roadmap", "route": "/strategy"},
            ]
            evidence = {"top_experiments": top3}
            reply = (
                "### Highest-ICE Growth Priorities *(All Proposed, Not Yet Executed)*\n\n"
                + "\n".join(
                    f"{idx+1}. **{e['name']}** — ICE **{e['ice_score']}** ({e['stage']} | KPI: {e['primary_metric']} | Status: `{e['status']}`)"
                    for idx, e in enumerate(top3)
                )
                + "\n\n**Strategic Rationale:** Prioritizing diagnostic lead capture and Day-1 activation compounds efficiency across every acquisition channel."
            )
        elif "activation" in q:
            obs = [
                f"Current synthetic Activation Rate is **{kpis['activation_rate']['value']}%** ({int(kpis['activated_users']['value']):,} activated out of {int(kpis['new_signups']['value']):,} signups).",
                f"High-intent channels like {best_cvr.get('channel_name')} activate at {best_cvr.get('activation_rate_pct')}%, while {high_cac.get('channel_name')} activates at {high_cac.get('activation_rate_pct')}%.",
            ]
            hyps = [
                "Generating an immediate 7-day study schedule right after a 5-minute assessment gives aspirants a clear Day-1 win.",
                "Deferring optional demographic questions reduces drop-off before first quiz completion.",
            ]
            actions = [
                {"label": "Try Study Plan Generator", "route": "/study-plan"},
                {"label": "Preview Assessment Flow", "route": "/assessment"},
            ]
            evidence = {"activation_rate": kpis["activation_rate"], "activated_users": kpis["activated_users"]}
            reply = (
                f"### How Activation Can Be Improved *(Synthetic Demo Data)*\n\n"
                f"**Observed Data:** Activation sits at **{kpis['activation_rate']['value']}%** ({kpis['activation_rate']['delta_pct']:+.1f}% vs prior period).\n\n"
                "**Proposed Activation Interventions:**\n"
                "- **Personalized 7-Day Onboarding Plan** (Proposed Experiment #2): convert first-session ambiguity into a 20-minute Day-1 action block.\n"
                "- **Signup Friction Reduction** (Proposed Experiment #10): let visitors answer 1 micro-goal before filling multi-field forms."
            )
        elif "retention" in q:
            obs = [
                f"Synthetic retention metrics: D1 = **{ret['d1_pct']}%**, D7 = **{ret['d7_pct']}%**, D30 = **{ret['d30_pct']}%**.",
                f"Stickiness (DAU/MAU) = **{ret['stickiness_pct']}%** (DAU {ret['dau']} / MAU {ret['mau']}); Churn rate = **{ret['churn_pct']}%**.",
            ]
            hyps = [
                "Human-reviewed 5-question daily current affairs quizzes build voluntary active-recall habits without manipulative streak guilt.",
                "Weekly mastery progress summaries plus consent-verified study reminders help working/college aspirants re-engage in Week 2.",
            ]
            actions = [
                {"label": "Inspect Cohort Heatmap", "route": "/retention"},
                {"label": "View n8n Opt-in Reminders", "route": "/automations"},
            ]
            evidence = {"retention": ret}
            reply = (
                f"### Student Retention Analysis *(Synthetic Demo Data)*\n\n"
                f"**Observed Data:** D1 **{ret['d1_pct']}%** -> D7 **{ret['d7_pct']}%** -> D30 **{ret['d30_pct']}%** | DAU/MAU Stickiness: **{ret['stickiness_pct']}%**.\n\n"
                "**Ethical Retention Playbook (No Dark Patterns):**\n"
                "1. **Daily Current Affairs Quiz** (5 syllabus-linked MCQs, human-verified).\n"
                "2. **Adaptive 7-Day Plans** with built-in rest & catch-up buffers.\n"
                "3. **Weekly Mastery Reports** showing subject accuracy progress rather than anxiety-inducing leaderboards."
            )
        elif "content" in q or "campaign" in q:
            obs = [
                f"Organic Search ({top_vol.get('signups')} signups) & YouTube show strong engagement ({top_vol.get('avg_engagement_minutes')} min/session).",
                f"High-intent topics from UPSC Assessment (Polity, Economy, Environment) can anchor a 7-day multi-format campaign.",
            ]
            hyps = [
                "Coordinating one core UPSC concept per day across SEO blog, YouTube Short, Instagram Carousel, and opt-in newsletter compounds discovery.",
            ]
            actions = [
                {"label": "Open AI Content Studio", "route": "/content-studio"},
                {"label": "Check Content n8n Workflow", "route": "/automations"},
            ]
            evidence = {"top_channels": ctx["all_channels"][:3]}
            reply = (
                "### Recommended 7-Day Multi-Channel UPSC Content Campaign *(Demo Playbook)*\n\n"
                "- **Day 1 (SEO Pillar)**: Article 123 & Ordinance Traps + embedded 3-question mini-quiz.\n"
                "- **Day 2 (Instagram Carousel)**: Fiscal vs Primary vs Revenue Deficit visual breakdown.\n"
                "- **Day 3 (YouTube Short)**: 45s Prelims elimination trap on Writs (Prohibition vs Certiorari).\n"
                "- **Day 4 (LinkedIn Founder/Product Note)**: Why active recall beats 1,000 hours of passive videos.\n"
                "- **Day 5 (Email Digest)**: Weekly Polity + Economy recap (opt-in subscribers).\n"
                "- **Day 6 (Community Quiz)**: 10-question Ramsar Wetlands & Wildlife Act 2022 sprint.\n"
                "- **Day 7 (Conversion Asset)**: Readiness Assessment CTA -> personalized 7-day study plan."
            )
        else:  # Weekly growth report or general prioritization
            obs = [
                f"Visitors: **{int(kpis['total_visitors']['value']):,}** ({kpis['total_visitors']['delta_pct']:+.1f}%), Signups: **{int(kpis['new_signups']['value']):,}** ({kpis['new_signups']['delta_pct']:+.1f}%), MRR: **₹{kpis['mrr']['value']:,.0f}**.",
                f"Activation: **{kpis['activation_rate']['value']}%** | D7 Retention: **{ret['d7_pct']}%** | Blended CAC: **₹{kpis['cac']['value']:,.0f}**.",
                f"Largest funnel drop-off: **{bottleneck.get('stage')}** ({bottleneck.get('drop_off_pct')}%).",
                f"Top ICE priority: **{top_exp.get('name')}** (ICE {top_exp.get('ice_score')}, Status: {top_exp.get('status')}).",
            ]
            hyps = [
                "Focus Week-1 sprint on launching the diagnostic Readiness Assessment and 7-day onboarding plan to maximize activation yield from existing traffic.",
            ]
            actions = [
                {"label": "Generate Exportable Weekly Report", "route": "/reports"},
                {"label": "View Executive Overview", "route": "/"},
            ]
            evidence = {"kpis_snapshot": kpis, "bottleneck": bottleneck, "top_experiment": top_exp}
            reply = (
                f"### Weekly Growth Digest *(Synthetic {ctx['period_days']}-Day Demo Data: {ctx['date_window']})*\n\n"
                "**Observed Metrics:**\n"
                + "\n".join(f"- {o}" for o in obs)
                + "\n\n**Recommended Next Priorities:**\n"
                f"1. Prioritize **{top_exp.get('name')}** (ICE {top_exp.get('ice_score')}).\n"
                f"2. Target the **{bottleneck.get('stage')}** bottleneck ({bottleneck.get('recommended_focus')}).\n"
                "3. Shift acquisition mix toward Organic Search SEO and peer Referrals."
            )

        return {
            "reply": reply,
            "observations": obs,
            "hypotheses": hyps,
            "evidence": evidence,
            "suggested_actions": actions,
        }
