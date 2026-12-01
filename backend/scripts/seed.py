"""Deterministic repeatable database seed script for SuperKalam Growth Lab."""

import argparse
import csv
import json
import math
import random
from datetime import date, datetime, time, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import Base, SessionLocal, engine
from app.data.seed_data import (
    ACQUISITION_CHANNELS,
    COMPETITOR_RESEARCH_SEED,
    PROPOSED_EXPERIMENTS,
)
from app.data.upsc_questions import UPSC_QUESTIONS
from app.models.models import (
    AcquisitionChannel,
    AnalyticsEvent,
    ApplicationSetting,
    Assessment,
    AssessmentResult,
    AutomationLog,
    CompetitorResearch,
    CopilotConversation,
    DailyMetric,
    Experiment,
    ExperimentResult,
    GeneratedContent,
    QuizQuestion,
    RegionalCampaign,
    Report,
    ResearchSource,
    StudyPlan,
    UserSession,
    VoiceFeedback,
    VoiceGenerationLog,
)

ROOT_DATA_DIR = Path(__file__).resolve().parents[2] / "data"

CHANNEL_PROFILES: Dict[str, Dict[str, Any]] = {
    "organic_search": {
        "base_visitors": 145,
        "growth_factor": 0.45,
        "signup_prob": 0.068,
        "activation_prob": 0.56,
        "paid_prob": 0.082,
        "referral_prob": 0.075,
        "retention_strength": 0.54,
        "daily_spend_inr": 0.0,
        "arpu_inr": 1199.0,
        "avg_eng_min": 18.5,
    },
    "youtube": {
        "base_visitors": 120,
        "growth_factor": 0.42,
        "signup_prob": 0.055,
        "activation_prob": 0.50,
        "paid_prob": 0.068,
        "referral_prob": 0.065,
        "retention_strength": 0.49,
        "daily_spend_inr": 420.0,
        "arpu_inr": 1149.0,
        "avg_eng_min": 16.8,
    },
    "instagram": {
        "base_visitors": 105,
        "growth_factor": 0.30,
        "signup_prob": 0.036,
        "activation_prob": 0.41,
        "paid_prob": 0.042,
        "referral_prob": 0.055,
        "retention_strength": 0.40,
        "daily_spend_inr": 320.0,
        "arpu_inr": 999.0,
        "avg_eng_min": 11.4,
    },
    "direct": {
        "base_visitors": 72,
        "growth_factor": 0.38,
        "signup_prob": 0.084,
        "activation_prob": 0.62,
        "paid_prob": 0.095,
        "referral_prob": 0.085,
        "retention_strength": 0.58,
        "daily_spend_inr": 0.0,
        "arpu_inr": 1299.0,
        "avg_eng_min": 21.6,
    },
    "referrals": {
        "base_visitors": 40,
        "growth_factor": 0.52,
        "signup_prob": 0.115,
        "activation_prob": 0.67,
        "paid_prob": 0.105,
        "referral_prob": 0.120,
        "retention_strength": 0.63,
        "daily_spend_inr": 160.0,
        "arpu_inr": 1249.0,
        "avg_eng_min": 23.8,
    },
    "email": {
        "base_visitors": 34,
        "growth_factor": 0.25,
        "signup_prob": 0.075,
        "activation_prob": 0.58,
        "paid_prob": 0.085,
        "referral_prob": 0.060,
        "retention_strength": 0.52,
        "daily_spend_inr": 110.0,
        "arpu_inr": 1199.0,
        "avg_eng_min": 17.9,
    },
    "paid_campaigns": {
        "base_visitors": 95,
        "growth_factor": 0.15,
        "signup_prob": 0.043,
        "activation_prob": 0.37,
        "paid_prob": 0.046,
        "referral_prob": 0.032,
        "retention_strength": 0.36,
        "daily_spend_inr": 2450.0,
        "arpu_inr": 1099.0,
        "avg_eng_min": 10.6,
    },
}


def _clear_all_tables(db: Session) -> None:
    """Delete records in foreign-key-safe order."""
    for model in [
        VoiceGenerationLog,
        VoiceFeedback,
        RegionalCampaign,
        AssessmentResult,
        Assessment,
        AnalyticsEvent,
        UserSession,
        DailyMetric,
        ExperimentResult,
        Experiment,
        GeneratedContent,
        StudyPlan,
        ResearchSource,
        CompetitorResearch,
        CopilotConversation,
        Report,
        AutomationLog,
        QuizQuestion,
        AcquisitionChannel,
        ApplicationSetting,
    ]:
        db.query(model).delete()
    db.commit()


def _export_data_snapshots(
    daily_rows_for_csv: List[Dict[str, Any]],
) -> None:
    """Write inspectable dataset artifacts to /data directory."""
    ROOT_DATA_DIR.mkdir(parents=True, exist_ok=True)
    with open(ROOT_DATA_DIR / "upsc_questions.json", "w", encoding="utf-8") as f:
        json.dump(UPSC_QUESTIONS, f, indent=2, ensure_ascii=False)
    with open(ROOT_DATA_DIR / "proposed_experiments.json", "w", encoding="utf-8") as f:
        json.dump(PROPOSED_EXPERIMENTS, f, indent=2, ensure_ascii=False)

    comp_serializable = []
    for item in COMPETITOR_RESEARCH_SEED:
        c = dict(item)
        c["sources"] = [
            {**s, "research_date": s["research_date"].isoformat()} for s in item["sources"]
        ]
        comp_serializable.append(c)
    with open(ROOT_DATA_DIR / "competitor_research_templates.json", "w", encoding="utf-8") as f:
        json.dump(comp_serializable, f, indent=2, ensure_ascii=False)

    if daily_rows_for_csv:
        with open(ROOT_DATA_DIR / "synthetic_daily_metrics.csv", "w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=list(daily_rows_for_csv[0].keys()))
            writer.writeheader()
            writer.writerows(daily_rows_for_csv)


def _ensure_missing_proposed_experiments(db: Session) -> int:
    """Idempotently append any new seeded Proposed experiments without altering existing rows."""
    existing_names = set(db.scalars(select(Experiment.name)).all())
    added = 0
    for exp_data in PROPOSED_EXPERIMENTS:
        if exp_data["name"] in existing_names:
            continue
        ice = exp_data["impact_score"] * exp_data["confidence_score"] * exp_data["ease_score"]
        db.add(
            Experiment(
                **exp_data,
                ice_score=ice,
                is_proposed_only=True,
                results_summary="Not yet executed — proposed growth experiment awaiting prioritization and launch.",
                learnings="Pending test execution.",
                next_steps="Review ICE score, finalize measurement instrumentation, and run pilot cohort test.",
            )
        )
        added += 1
    if added > 0:
        db.commit()
    return added


def seed_database(
    db: Session,
    reset: bool = False,
    anchor_date: Optional[date] = None,
    days: int = 95,
) -> Dict[str, int]:
    """
    Populate SQLite/PostgreSQL with deterministic synthetic data, 35 UPSC questions,
    proposed growth experiments (including multilingual voice backlog), 6 competitor templates, and settings.
    """
    existing_channels = db.scalar(select(func.count(AcquisitionChannel.id))) or 0
    if existing_channels > 0 and not reset:
        added_exp = _ensure_missing_proposed_experiments(db)
        return {"skipped": 1, "channels": existing_channels, "added_experiments": added_exp}

    if reset:
        _clear_all_tables(db)

    rng = random.Random(42)
    end_dt = anchor_date or date.today()
    start_dt = end_dt - timedelta(days=days - 1)

    # 1. Acquisition Channels
    channel_map: Dict[str, AcquisitionChannel] = {}
    for ch_def in ACQUISITION_CHANNELS:
        ch = AcquisitionChannel(**ch_def, is_synthetic=True)
        db.add(ch)
        db.flush()
        channel_map[ch.slug] = ch

    # 2. 95-Day Synthetic Visitor, Signup, Activation, Retention & Revenue Event Simulation
    # Track daily DAU per channel via active user sets on each date
    daily_active_users_by_date_channel: Dict[tuple, set] = {}
    daily_counts: Dict[tuple, Dict[str, Any]] = {}
    for offset in range(days):
        curr_date = start_dt + timedelta(days=offset)
        for slug in channel_map:
            daily_active_users_by_date_channel[(curr_date, slug)] = set()
            daily_counts[(curr_date, slug)] = {
                "visitors": 0,
                "signups": 0,
                "activated_users": 0,
                "paid_conversions": 0,
                "referrals": 0,
                "churned_users": 0,
                "spend_inr": 0.0,
                "revenue_inr": 0.0,
                "engagement_sum": 0.0,
                "engagement_count": 0,
            }

    sessions_to_add: List[UserSession] = []
    events_to_add: List[AnalyticsEvent] = []
    user_seq = 1

    for day_idx in range(days):
        curr_date = start_dt + timedelta(days=day_idx)
        weekday_mult = 1.08 if curr_date.weekday() < 5 else (1.02 if curr_date.weekday() == 5 else 0.88)
        progress = day_idx / max(1, days - 1)
        # Subtle recent signup conversion softness on paid & instagram in last 10 days (gives copilot something real to surface)
        recent_softness = 0.88 if (days - day_idx) <= 10 else 1.0

        for slug, ch in channel_map.items():
            prof = CHANNEL_PROFILES[slug]
            trend_mult = 1.0 + prof["growth_factor"] * progress
            noise = rng.uniform(0.90, 1.11)
            visitors = max(12, int(round(prof["base_visitors"] * trend_mult * weekday_mult * noise)))

            spend_noise = rng.uniform(0.92, 1.08)
            spend_inr = round(prof["daily_spend_inr"] * spend_noise, 2) if prof["daily_spend_inr"] > 0 else 0.0

            cvr = prof["signup_prob"] * (recent_softness if slug in ("paid_campaigns", "instagram") else 1.0)
            signups = 0
            for _ in range(visitors):
                if rng.random() < cvr:
                    signups += 1

            # Create a lightweight aggregate anonymous visitor baseline for DAU realism (non-signed-up repeat browsers)
            # Signed-up users drive exact D1/D7/D30 cohort math via AnalyticsEvent rows.
            dc = daily_counts[(curr_date, slug)]
            dc["visitors"] = visitors
            dc["signups"] = signups
            dc["spend_inr"] = spend_inr

            # Simulate 2 representative anonymous non-signup assessment/landing sessions per day per channel
            for sample_i in range(2):
                anon_id = f"visitor-{slug}-{day_idx}-{sample_i}"
                sess_key = f"sess-anon-{slug}-{day_idx}-{sample_i}"
                start_ts = datetime.combine(curr_date, time(rng.randint(7, 22), rng.randint(0, 59)))
                sessions_to_add.append(
                    UserSession(
                        session_key=sess_key,
                        user_pseudo_id=anon_id,
                        channel_id=ch.id,
                        cohort_date=curr_date,
                        started_at=start_ts,
                        utm_source=slug,
                        utm_medium=ch.category,
                        utm_campaign=f"upsc_demo_{slug}",
                        device_type="mobile" if rng.random() < 0.72 else "desktop",
                        signed_up=False,
                        activated=False,
                        converted_paid=False,
                        referral_converted=False,
                        churned=False,
                        subscription_mrr_inr=0.0,
                        session_duration_sec=rng.randint(45, 240),
                        study_sessions_count=0,
                        is_synthetic=True,
                    )
                )

            # Simulate every signed-up learner's lifecycle & timestamped events
            for _ in range(signups):
                user_id = f"syn-aspirant-{user_seq:05d}"
                sess_key = f"sess-user-{user_seq:05d}"
                user_seq += 1

                signup_ts = datetime.combine(curr_date, time(rng.randint(6, 23), rng.randint(0, 59)))
                is_activated = rng.random() < prof["activation_prob"]
                is_paid = is_activated and (rng.random() < prof["paid_prob"] / max(0.2, prof["activation_prob"]))
                # Ensure realistic free-to-paid around ~4.5% - 9% across signups
                if not is_paid and is_activated and rng.random() < (prof["paid_prob"] * 0.45):
                    is_paid = True

                is_referral = is_activated and (rng.random() < prof["referral_prob"])
                mrr_val = prof["arpu_inr"] if is_paid else 0.0

                # Determine churn (higher if not activated, lower if paid/activated)
                churn_prob = 0.06 if is_paid else (0.14 if is_activated else 0.35)
                did_churn = (days - day_idx) >= 14 and (rng.random() < churn_prob)

                eng_min = max(3.0, rng.gauss(prof["avg_eng_min"], 4.5))
                dc["engagement_sum"] += eng_min
                dc["engagement_count"] += 1
                if is_activated:
                    dc["activated_users"] += 1
                if is_paid:
                    dc["paid_conversions"] += 1
                    dc["revenue_inr"] = round(dc["revenue_inr"] + mrr_val, 2)
                if is_referral:
                    dc["referrals"] += 1
                if did_churn:
                    churn_offset = min(days - 1 - day_idx, rng.randint(7, 28))
                    churn_date = curr_date + timedelta(days=churn_offset)
                    daily_counts[(churn_date, slug)]["churned_users"] += 1

                # Activity days for retention curve & cohort heatmap
                # Day 0 active
                daily_active_users_by_date_channel[(curr_date, slug)].add(user_id)
                active_offsets = [0]
                strength = prof["retention_strength"] * (1.22 if is_activated else 0.55) * (1.18 if is_paid else 1.0)
                strength = min(0.85, strength)

                # Simulate days 1..60 activity
                max_horizon = min(60, days - 1 - day_idx)
                study_count = 1
                for d_off in range(1, max_horizon + 1):
                    # Retention decay curve ~ strength * exp(-0.045 * d_off) + baseline habit
                    decay_prob = min(0.85, strength * math.exp(-0.042 * d_off) + (0.08 if is_activated else 0.01))
                    if did_churn and d_off > 18:
                        decay_prob *= 0.12
                    if rng.random() < decay_prob:
                        active_offsets.append(d_off)
                        act_date = curr_date + timedelta(days=d_off)
                        daily_active_users_by_date_channel[(act_date, slug)].add(user_id)
                        study_count += 1

                sess = UserSession(
                    session_key=sess_key,
                    user_pseudo_id=user_id,
                    channel_id=ch.id,
                    cohort_date=curr_date,
                    started_at=signup_ts,
                    utm_source=slug,
                    utm_medium=ch.category,
                    utm_campaign=f"upsc_demo_{slug}",
                    device_type="mobile" if rng.random() < 0.74 else "desktop",
                    signed_up=True,
                    activated=is_activated,
                    converted_paid=is_paid,
                    referral_converted=is_referral,
                    churned=did_churn,
                    subscription_mrr_inr=mrr_val,
                    session_duration_sec=int(eng_min * 60),
                    study_sessions_count=study_count,
                    is_synthetic=True,
                )
                sessions_to_add.append(sess)

                # Core timestamped events for cohort & funnel tracing
                events_to_add.append(
                    AnalyticsEvent(
                        user_pseudo_id=user_id,
                        event_name="signup_completed",
                        event_category="acquisition",
                        channel_slug=slug,
                        occurred_at=signup_ts,
                        properties={"source": slug, "cohort": curr_date.isoformat()},
                        is_synthetic=True,
                    )
                )
                if is_activated:
                    events_to_add.append(
                        AnalyticsEvent(
                            user_pseudo_id=user_id,
                            event_name="onboarding_completed",
                            event_category="activation",
                            channel_slug=slug,
                            occurred_at=signup_ts + timedelta(minutes=8),
                            properties={"first_quiz": True},
                            is_synthetic=True,
                        )
                    )
                if is_paid:
                    paid_offset = min(max_horizon, rng.randint(0, 7))
                    events_to_add.append(
                        AnalyticsEvent(
                            user_pseudo_id=user_id,
                            event_name="subscription_started",
                            event_category="revenue",
                            channel_slug=slug,
                            occurred_at=signup_ts + timedelta(days=paid_offset, minutes=30),
                            properties={"plan_mrr_inr": mrr_val},
                            is_synthetic=True,
                        )
                    )
                if is_referral:
                    ref_offset = min(max_horizon, rng.randint(1, 14))
                    events_to_add.append(
                        AnalyticsEvent(
                            user_pseudo_id=user_id,
                            event_name="referral_converted",
                            event_category="referral",
                            channel_slug=slug,
                            occurred_at=signup_ts + timedelta(days=ref_offset, minutes=45),
                            properties={"channel": slug},
                            is_synthetic=True,
                        )
                    )

                # Add study_session events for active offsets
                for d_off in active_offsets:
                    if d_off == 0 and not is_activated:
                        continue
                    act_ts = datetime.combine(
                        curr_date + timedelta(days=d_off),
                        time(rng.randint(6, 22), rng.randint(0, 59)),
                    )
                    events_to_add.append(
                        AnalyticsEvent(
                            user_pseudo_id=user_id,
                            event_name="study_session",
                            event_category="retention",
                            channel_slug=slug,
                            occurred_at=act_ts,
                            properties={"duration_min": round(eng_min, 1), "day_offset": d_off},
                            is_synthetic=True,
                        )
                    )

    db.bulk_save_objects(sessions_to_add)
    db.bulk_save_objects(events_to_add)
    db.flush()

    # Build DailyMetric rows cleanly from the simulated daily & active sets
    daily_metric_objects: List[DailyMetric] = []
    csv_export_rows: List[Dict[str, Any]] = []
    for day_idx in range(days):
        curr_date = start_dt + timedelta(days=day_idx)
        for slug, ch in channel_map.items():
            dc = daily_counts[(curr_date, slug)]
            dau_count = len(daily_active_users_by_date_channel[(curr_date, slug)])
            avg_eng = (
                round(dc["engagement_sum"] / dc["engagement_count"], 2)
                if dc["engagement_count"] > 0
                else CHANNEL_PROFILES[slug]["avg_eng_min"]
            )
            dm = DailyMetric(
                metric_date=curr_date,
                channel_id=ch.id,
                visitors=dc["visitors"],
                signups=dc["signups"],
                activated_users=dc["activated_users"],
                dau=dau_count,
                paid_conversions=dc["paid_conversions"],
                referrals=dc["referrals"],
                churned_users=dc["churned_users"],
                spend_inr=dc["spend_inr"],
                revenue_inr=dc["revenue_inr"],
                avg_engagement_minutes=avg_eng,
                is_synthetic=True,
            )
            daily_metric_objects.append(dm)
            csv_export_rows.append(
                {
                    "metric_date": curr_date.isoformat(),
                    "channel_slug": slug,
                    "visitors": dc["visitors"],
                    "signups": dc["signups"],
                    "activated_users": dc["activated_users"],
                    "dau": dau_count,
                    "paid_conversions": dc["paid_conversions"],
                    "referrals": dc["referrals"],
                    "churned_users": dc["churned_users"],
                    "spend_inr": dc["spend_inr"],
                    "revenue_inr": dc["revenue_inr"],
                    "avg_engagement_minutes": avg_eng,
                }
            )

    db.bulk_save_objects(daily_metric_objects)

    # Seed baseline synthetic assessment demonstration events so the assessment experiment funnel has baseline activity
    demo_assess_events = [
        ("assessment_viewed", 38),
        ("assessment_started", 24),
        ("assessment_completed", 17),
        ("study_plan_requested", 11),
        ("cta_clicked", 7),
    ]
    assess_events = []
    for ev_name, count in demo_assess_events:
        for idx in range(count):
            assess_events.append(
                AnalyticsEvent(
                    user_pseudo_id=f"demo-assess-{idx:03d}",
                    event_name=ev_name,
                    event_category="assessment_funnel",
                    channel_slug="organic_search" if idx % 2 == 0 else "youtube",
                    occurred_at=datetime.combine(end_dt - timedelta(days=idx % 14), time(14, idx % 50)),
                    properties={"synthetic_seed": True},
                    is_synthetic=True,
                )
            )
    db.bulk_save_objects(assess_events)

    # 3. Quiz Questions (35 balanced questions across 7 UPSC subjects)
    for q_data in UPSC_QUESTIONS:
        db.add(QuizQuestion(**q_data))

    # 4. 15 Proposed Growth Experiments (all initial status = Proposed)
    for exp_data in PROPOSED_EXPERIMENTS:
        ice = exp_data["impact_score"] * exp_data["confidence_score"] * exp_data["ease_score"]
        exp = Experiment(
            **exp_data,
            ice_score=ice,
            is_proposed_only=True,
            results_summary="Not yet executed — proposed growth experiment awaiting prioritization and launch.",
            learnings="Pending test execution.",
            next_steps="Review ICE score, finalize measurement instrumentation, and run pilot cohort test.",
        )
        db.add(exp)

    # 5. Competitor Research & Sources
    for comp_data in COMPETITOR_RESEARCH_SEED:
        sources = comp_data["sources"]
        comp = CompetitorResearch(
            name=comp_data["name"],
            slug=comp_data["slug"],
            target_audience=comp_data["target_audience"],
            product_positioning=comp_data["product_positioning"],
            educational_offerings=comp_data["educational_offerings"],
            ai_features=comp_data["ai_features"],
            personalization_level=comp_data["personalization_level"],
            content_strategy=comp_data["content_strategy"],
            acquisition_channels=comp_data["acquisition_channels"],
            pricing_summary=comp_data["pricing_summary"],
            differentiation_opportunities=comp_data["differentiation_opportunities"],
        )
        db.add(comp)
        db.flush()
        for src in sources:
            db.add(ResearchSource(competitor_id=comp.id, **src))

    # 6. Initial Sample Drafts in Content Studio (clearly marked pending review & template demo)
    sample_contents = [
        GeneratedContent(
            topic="Article 123 & Ordinance-Making Power of the President",
            target_audience="UPSC CSE Prelims Aspirants",
            content_format="SEO blog draft",
            language="English",
            tone="Clear, Mentor-like & Analytical",
            content_length="Medium",
            target_keyword="Article 123 ordinance making power UPSC",
            cta="Test your Polity readiness with our free 5-minute UPSC Readiness Assessment.",
            title="Article 123 Explained for UPSC Prelims: Ordinance Power, Safeguards & PYQ Traps",
            content_body=(
                "## Why Article 123 Appears Repeatedly in UPSC Prelims\n\n"
                "Ordinance-making power under **Article 123** sits at the intersection of Executive urgency and Parliamentary accountability.\n\n"
                "### Key Constitutional Conditions\n"
                "1. **Parliament Not in Session**: Both Houses (or either House) must not be in session.\n"
                "2. **Immediate Action Necessary**: President must be satisfied (on Council of Ministers' aid & advice) that circumstances require immediate action.\n"
                "3. **Six-Week Expiry Rule**: Every ordinance must be laid before both Houses when Parliament reassembles and ceases to operate **6 weeks from reassembly** unless approved.\n\n"
                "### Common Prelims Trap\n"
                "- Do not confuse the maximum gap between sessions (6 months) with the post-reassembly validity window (6 weeks). Together, maximum theoretical duration without approval is 6 months + 6 weeks.\n"
                "- Judicial review applies (Cooper Case, 1970; DC Wadhwa Case, 1986 against mechanical re-promulgation).\n\n"
                "> **Editorial Note**: Verify exact case citations and latest parliamentary rules before publishing."
            ),
            keywords=["Article 123", "UPSC Polity", "Presidential Ordinance", "DC Wadhwa Case"],
            suggested_channel="Organic Search (Blog + Mini-Quiz Embed)",
            source_references=["Constitution of India — Article 123 (Demo Template Reference)"],
            review_status="pending_review",
            generation_mode="template_demo_fallback",
            model_used="deterministic-template",
            scheduled_date=end_dt + timedelta(days=1),
        ),
        GeneratedContent(
            topic="Primary Deficit vs Fiscal Deficit vs Revenue Deficit",
            target_audience="First-time UPSC Economy Learners",
            content_format="Instagram carousel",
            language="English",
            tone="Visual & Crisp",
            content_length="Short",
            target_keyword="fiscal deficit vs primary deficit UPSC",
            cta="Save this carousel & take the Economy section diagnostic!",
            title="Slide-by-Slide Guide: India's 3 Budget Deficits in 60 Seconds",
            content_body=(
                "**Slide 1 (Hook)**: Confused between Fiscal, Revenue & Primary Deficit? Save this 30-second cheatsheet.\n"
                "**Slide 2 (Revenue Deficit)**: Revenue Expenditure − Revenue Receipts. Shows day-to-day dissaving.\n"
                "**Slide 3 (Fiscal Deficit)**: Total Expenditure − Total Non-Debt Receipts = Total Borrowing Requirement.\n"
                "**Slide 4 (Primary Deficit)**: Fiscal Deficit − Interest Payments. Shows current-year borrowing excluding legacy debt burden.\n"
                "**Slide 5 (PYQ Check)**: If interest payments exceed fiscal deficit? Primary deficit becomes negative/zero.\n"
                "**Slide 6 (CTA)**: Bookmark & benchmark your Economy readiness via the Readiness Assessment link."
            ),
            keywords=["Fiscal Deficit", "Primary Deficit", "UPSC Economy", "Union Budget"],
            suggested_channel="Instagram Carousel",
            source_references=["Union Budget & Macroeconomics NCERT (Demo Template Reference)"],
            review_status="approved",
            generation_mode="template_demo_fallback",
            model_used="deterministic-template",
            scheduled_date=end_dt + timedelta(days=2),
        ),
    ]
    db.add_all(sample_contents)

    # 7. Sample Study Plan
    db.add(
        StudyPlan(
            title="7-Day Balanced UPSC Prelims Accelerator (Sample Demo Plan)",
            plan_duration_days=7,
            preparation_level="Intermediate",
            daily_hours=6.0,
            target_exam="UPSC CSE Prelims",
            preferred_subjects=["Indian Polity", "Economy", "Current Affairs"],
            weak_topics=["Environment", "Science and Technology"],
            assessment_score=64.3,
            weekly_objectives=[
                "Reinforce Constitutional Frameworks & Monetary Policy core concepts",
                "Close Environment & Biotech conceptual gaps using active recall",
                "Complete 140+ timed MCQs with structured error-log review",
            ],
            milestones=[
                "Day 2: Finish Polity Article 123-368 revision + 25 MCQs",
                "Day 5: Complete Environment Conventions & Protected Areas sprint",
                "Day 7: Timed 50-question mixed mock + diagnostic reflection",
            ],
            schedule=[
                {
                    "day": 1,
                    "focus": "Indian Polity + Environment Foundation",
                    "blocks": [
                        {"time": "08:00 - 10:00", "task": "Indian Polity: Parliament, Ordinances & Writs", "type": "Deep Study"},
                        {"time": "10:00 - 10:20", "task": "Rest & hydration break", "type": "Break"},
                        {"time": "10:20 - 12:00", "task": "Environment: Ramsar Wetlands & Wildlife Act 2022", "type": "Weak-Area Focus"},
                        {"time": "16:00 - 17:15", "task": "25-question Polity + Environment active recall quiz", "type": "Practice Quiz"},
                        {"time": "17:15 - 18:00", "task": "Error log review & spaced-repetition notes", "type": "Revision"},
                    ],
                },
                {
                    "day": 2,
                    "focus": "Economy + Current Affairs",
                    "blocks": [
                        {"time": "08:00 - 10:00", "task": "Economy: RBI Monetary Policy & Budget Deficits", "type": "Deep Study"},
                        {"time": "10:00 - 10:20", "task": "Short walk / screen break", "type": "Break"},
                        {"time": "10:20 - 12:00", "task": "Current Affairs: DPI (UPI), DPDP Act & Infrastructure Plans", "type": "Current Affairs"},
                        {"time": "16:00 - 17:15", "task": "25-question Economy MCQ sprint", "type": "Practice Quiz"},
                        {"time": "17:15 - 18:00", "task": "Summary flashcards & Day-1 quick recall", "type": "Revision"},
                    ],
                },
            ],
            generation_mode="template_demo_fallback",
        )
    )

    # 8. Initial Automation Log
    db.add(
        AutomationLog(
            workflow_name="Weekly Growth Report Pipeline",
            trigger_type="scheduled",
            status="simulated",
            consent_verified=True,
            payload_summary={"period_days": 7, "source": "synthetic_demo_db"},
            output_summary="Generated baseline synthetic weekly digest ready for Markdown export.",
        )
    )

    # 9. Application Settings
    default_settings = [
        ApplicationSetting(
            key="demo_mode",
            value="true",
            description="Marks all analytics datasets as synthetic demonstration data.",
        ),
        ApplicationSetting(
            key="ollama_model",
            value="qwen2.5:3b",
            description="Default lightweight local Ollama model for AI workflows.",
        ),
        ApplicationSetting(
            key="enable_external_research",
            value="false",
            description="Allows optional rate-limited Wikimedia public API queries.",
        ),
        ApplicationSetting(
            key="fact_review_required",
            value="true",
            description="Requires human review before publishing generated UPSC educational content.",
        ),
    ]
    db.add_all(default_settings)

    db.commit()
    _export_data_snapshots(csv_export_rows)

    return {
        "channels": len(channel_map),
        "daily_metrics": len(daily_metric_objects),
        "sessions": len(sessions_to_add),
        "events": len(events_to_add) + len(assess_events),
        "quiz_questions": len(UPSC_QUESTIONS),
        "experiments": len(PROPOSED_EXPERIMENTS),
        "competitors": len(COMPETITOR_RESEARCH_SEED),
    }


def main():
    parser = argparse.ArgumentParser(description="Seed SuperKalam Growth Lab database.")
    parser.add_argument("--reset", action="store_true", help="Clear existing data before seeding.")
    args = parser.parse_args()

    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        summary = seed_database(db, reset=args.reset)
        print("Database seed summary:", json.dumps(summary, indent=2))
    finally:
        db.close()


if __name__ == "__main__":
    main()
