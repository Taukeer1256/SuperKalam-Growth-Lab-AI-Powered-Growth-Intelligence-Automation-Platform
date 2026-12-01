"""Core growth analytics service computing all KPIs dynamically from SQLite/PostgreSQL datasets."""

from collections import defaultdict
from datetime import date, datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple

import pandas as pd
from sqlalchemy.orm import Session

from app.models.models import AnalyticsEvent, DailyMetric, UserSession
from app.repositories.analytics_repo import AnalyticsRepository
from app.repositories.experiments_repo import ExperimentRepository
from app.schemas.analytics import (
    AcquisitionResponse,
    ChannelBreakdownItem,
    CohortRow,
    DailyTrendPoint,
    FunnelResponse,
    FunnelSimulateRequest,
    FunnelSimulateResponse,
    FunnelStageItem,
    MetricWithDelta,
    OverviewResponse,
    RetentionResponse,
    RevenueResponse,
)

SYNTHETIC_DISCLAIMER = (
    "SYNTHETIC DEMONSTRATION DATA — Simulated 95-day UPSC EdTech learning & growth dataset. "
    "Not proprietary or live SuperKalam company metrics."
)

FUNNEL_IMPROVEMENTS = {
    "Acquisition": [
        "Launch interactive 5-minute UPSC Readiness Assessment above the fold",
        "Scale topic-specific UPSC Prelims SEO landing pages with mini-quizzes",
        "Focus YouTube Shorts & Instagram carousels on high-intent PYQ traps",
    ],
    "Activation": [
        "Defer multi-field onboarding forms until after the first diagnostic quiz",
        "Auto-generate a 7-day realistic study schedule immediately post-signup",
        "Surface a 3-minute 'Day-1 Quick Win' quiz inside the first session",
    ],
    "Retention": [
        "Introduce human-reviewed 5-question daily current affairs quizzes",
        "Send consent-verified opt-in study reminders matched to learner schedule",
        "Deliver non-manipulative weekly subject mastery progress summaries",
    ],
    "Revenue": [
        "Demonstrate contextual AI Mains answer feedback after 3 free sessions",
        "Offer transparent free-to-paid capability comparisons without dark patterns",
        "Bundle adaptive weak-topic revision packs for Prelims/Mains cohorts",
    ],
    "Referral": [
        "Add shareable anonymized Readiness Scorecards for peer study circles",
        "Run weekend community Prelims sprint challenges with study-partner invites",
        "Track referral UTM parameters across WhatsApp/Telegram library groups",
    ],
}


def _pct_delta(curr: float, prev: float) -> float:
    if prev == 0:
        return 100.0 if curr > 0 else 0.0
    return round(((curr - prev) / prev) * 100.0, 2)


class AnalyticsService:
    """Computes executive KPIs, acquisition attribution, AARRR funnels, cohorts, and revenue metrics."""

    def __init__(self, db: Session):
        self.db = db
        self.repo = AnalyticsRepository(db)
        self.exp_repo = ExperimentRepository(db)

    def _resolve_date_bounds(
        self,
        period_days: int,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
    ) -> Tuple[date, date, date, date]:
        latest = self.repo.get_latest_metric_date() or date.today()
        earliest = self.repo.get_earliest_metric_date() or (latest - timedelta(days=94))

        resolved_end = min(end_date, latest) if end_date else latest
        if start_date:
            resolved_start = max(start_date, earliest)
        else:
            resolved_start = max(earliest, resolved_end - timedelta(days=period_days - 1))

        span = max(1, (resolved_end - resolved_start).days + 1)
        prev_end = resolved_start - timedelta(days=1)
        prev_start = prev_end - timedelta(days=span - 1)
        return resolved_start, resolved_end, prev_start, prev_end

    def _compute_retention_from_events(
        self,
        events: List[tuple],
        sessions: List[tuple],
        window_start: date,
        window_end: date,
    ) -> Dict[str, Any]:
        """Compute D1, D7, D30 retention, DAU/WAU/MAU, stickiness, and weekly cohort matrix from events."""
        signups_by_user: Dict[str, date] = {}
        active_dates_by_user: Dict[str, set] = defaultdict(set)
        all_active_by_date: Dict[date, set] = defaultdict(set)

        for user_pseudo_id, event_name, occurred_at in events:
            ev_date = occurred_at.date()
            if event_name == "signup_completed":
                # Keep earliest signup date for user
                if user_pseudo_id not in signups_by_user or ev_date < signups_by_user[user_pseudo_id]:
                    signups_by_user[user_pseudo_id] = ev_date
            if event_name in ("study_session", "onboarding_completed", "quiz_completed", "signup_completed"):
                active_dates_by_user[user_pseudo_id].add(ev_date)
                all_active_by_date[ev_date].add(user_pseudo_id)

        def calc_nday_retention(n_days: int, start_d: date, end_d: date) -> float:
            eligible = 0
            retained = 0
            for uid, cohort_d in signups_by_user.items():
                if start_d <= cohort_d <= end_d and (cohort_d + timedelta(days=n_days)) <= window_end:
                    eligible += 1
                    target_d = cohort_d + timedelta(days=n_days)
                    # Standard day-N (exact or +/-1 day window for D7/D30 realism if sparse, using exact day N here)
                    if n_days == 1:
                        if target_d in active_dates_by_user[uid]:
                            retained += 1
                    else:
                        # Check if active on target day N (exact day retention)
                        if target_d in active_dates_by_user[uid]:
                            retained += 1
            return round((retained / eligible) * 100.0, 2) if eligible > 0 else 0.0

        d1 = calc_nday_retention(1, window_start, window_end)
        d7 = calc_nday_retention(7, window_start, window_end)
        d30 = calc_nday_retention(30, window_start, window_end)

        # Fallback to global seeded window if selected range is shorter than 31 days for D30
        if d30 == 0.0 and signups_by_user:
            min_s = min(signups_by_user.values())
            d30 = calc_nday_retention(30, min_s, window_end)

        # Active user counts on window_end
        dau_latest = len(all_active_by_date.get(window_end, set()))
        wau_users = set()
        for off in range(7):
            wau_users.update(all_active_by_date.get(window_end - timedelta(days=off), set()))
        mau_users = set()
        for off in range(30):
            mau_users.update(all_active_by_date.get(window_end - timedelta(days=off), set()))

        wau_latest = len(wau_users)
        mau_latest = len(mau_users)
        stickiness = round((dau_latest / mau_latest) * 100.0, 2) if mau_latest > 0 else 0.0

        # Active trends (DAU, WAU, MAU rolling over window)
        active_trends = []
        total_span = (window_end - window_start).days + 1
        for i in range(total_span):
            d = window_start + timedelta(days=i)
            dau_d = len(all_active_by_date.get(d, set()))
            w_set = set()
            for off in range(7):
                w_set.update(all_active_by_date.get(d - timedelta(days=off), set()))
            m_set = set()
            for off in range(30):
                m_set.update(all_active_by_date.get(d - timedelta(days=off), set()))
            active_trends.append(
                {
                    "date": d.isoformat(),
                    "dau": dau_d,
                    "wau": len(w_set),
                    "mau": len(m_set),
                }
            )

        # Retention curve (Day 0, 1, 3, 7, 14, 21, 30, 45)
        min_signup_d = min(signups_by_user.values()) if signups_by_user else window_start
        curve_days = [0, 1, 3, 7, 14, 21, 30, 45]
        retention_curve = []
        for cd in curve_days:
            val = 100.0 if cd == 0 else calc_nday_retention(cd, min_signup_d, window_end)
            retention_curve.append({"day": f"D{cd}", "day_num": cd, "retention_pct": val})

        # Weekly cohort heatmap (last 8 cohorts)
        cohort_rows: List[CohortRow] = []
        if signups_by_user:
            cohort_buckets: Dict[date, List[str]] = defaultdict(list)
            for uid, s_date in signups_by_user.items():
                week_start = s_date - timedelta(days=s_date.weekday())
                cohort_buckets[week_start].append(uid)

            sorted_weeks = sorted(cohort_buckets.keys())[-8:]
            for wk in sorted_weeks:
                uids = cohort_buckets[wk]
                c_size = len(uids)
                wk_ret: List[Optional[float]] = []
                for w_off in range(8):
                    w_start = wk + timedelta(days=w_off * 7)
                    w_end = w_start + timedelta(days=6)
                    if w_start > window_end:
                        wk_ret.append(None)
                        continue
                    active_in_wk = 0
                    for uid in uids:
                        if any(w_start <= act_d <= w_end for act_d in active_dates_by_user[uid]):
                            active_in_wk += 1
                    wk_ret.append(round((active_in_wk / c_size) * 100.0, 1) if c_size > 0 else 0.0)
                cohort_rows.append(
                    CohortRow(
                        cohort_week=wk.isoformat(),
                        cohort_size=c_size,
                        retention_by_week=wk_ret,
                    )
                )

        # Churn rate from sessions in period
        # Tuple layout: (cohort_date, signed_up, converted_paid, churned, subscription_mrr_inr, session_duration_sec, study_sessions_count)
        period_signups = [s for s in sessions if s[1] and window_start <= s[0] <= window_end]
        churned_count = sum(1 for s in period_signups if s[3])
        churn_rate_pct = round((churned_count / len(period_signups)) * 100.0, 2) if period_signups else 0.0

        return {
            "d1": d1,
            "d7": d7,
            "d30": d30,
            "dau_latest": dau_latest,
            "wau_latest": wau_latest,
            "mau_latest": mau_latest,
            "stickiness": stickiness,
            "active_trends": active_trends,
            "retention_curve": retention_curve,
            "cohort_heatmap": cohort_rows,
            "churn_rate_pct": churn_rate_pct,
        }

    def _summarize_period_metrics(
        self,
        metrics: List[DailyMetric],
        sessions: List[tuple],
        events: List[tuple],
        start_d: date,
        end_d: date,
    ) -> Dict[str, Any]:
        if not metrics:
            return {
                "visitors": 0,
                "signups": 0,
                "activated_users": 0,
                "dau_avg": 0.0,
                "mau": 0,
                "signup_cvr": 0.0,
                "activation_rate": 0.0,
                "d1_retention": 0.0,
                "d7_retention": 0.0,
                "d30_retention": 0.0,
                "cac": 0.0,
                "ltv": 0.0,
                "free_to_paid": 0.0,
                "mrr": 0.0,
                "churn_rate": 0.0,
                "referral_conversion": 0.0,
                "spend": 0.0,
                "paid_conversions": 0,
                "referrals": 0,
            }

        df = pd.DataFrame(
            [
                {
                    "metric_date": m.metric_date,
                    "channel_id": m.channel_id,
                    "visitors": m.visitors,
                    "signups": m.signups,
                    "activated_users": m.activated_users,
                    "dau": m.dau,
                    "paid_conversions": m.paid_conversions,
                    "referrals": m.referrals,
                    "churned_users": m.churned_users,
                    "spend_inr": m.spend_inr,
                    "revenue_inr": m.revenue_inr,
                }
                for m in metrics
            ]
        )

        visitors = int(df["visitors"].sum())
        signups = int(df["signups"].sum())
        activated = int(df["activated_users"].sum())
        paid_conv = int(df["paid_conversions"].sum())
        referrals = int(df["referrals"].sum())
        spend = float(df["spend_inr"].sum())
        new_mrr_added = float(df["revenue_inr"].sum())

        daily_agg = df.groupby("metric_date", as_index=False).sum(numeric_only=True)
        dau_avg = round(float(daily_agg["dau"].mean()), 1) if not daily_agg.empty else 0.0

        signup_cvr = round((signups / visitors) * 100.0, 2) if visitors > 0 else 0.0
        activation_rate = round((activated / signups) * 100.0, 2) if signups > 0 else 0.0
        free_to_paid = round((paid_conv / signups) * 100.0, 2) if signups > 0 else 0.0
        referral_conv = round((referrals / activated) * 100.0, 2) if activated > 0 else 0.0
        cac = round(spend / signups, 2) if signups > 0 else 0.0

        ret_stats = self._compute_retention_from_events(events, sessions, start_d, end_d)
        churn_rate = ret_stats["churn_rate_pct"]
        # Calculate MRR across active paid subscribers up to end_d
        active_paid_sessions = [
            s for s in sessions if s[2] and not s[3] and s[0] <= end_d
        ]
        mrr = round(sum(s[4] for s in active_paid_sessions), 2)
        if mrr == 0.0:
            mrr = round(new_mrr_added, 2)

        avg_paid_arpu = (new_mrr_added / paid_conv) if paid_conv > 0 else 1149.0
        monthly_churn_dec = max(0.04, churn_rate / 100.0)
        ltv = round(avg_paid_arpu / monthly_churn_dec, 2)

        return {
            "visitors": visitors,
            "signups": signups,
            "activated_users": activated,
            "dau_avg": dau_avg,
            "mau": ret_stats["mau_latest"],
            "signup_cvr": signup_cvr,
            "activation_rate": activation_rate,
            "d1_retention": ret_stats["d1"],
            "d7_retention": ret_stats["d7"],
            "d30_retention": ret_stats["d30"],
            "cac": cac,
            "ltv": ltv,
            "free_to_paid": free_to_paid,
            "mrr": mrr,
            "churn_rate": churn_rate,
            "referral_conversion": referral_conv,
            "spend": round(spend, 2),
            "paid_conversions": paid_conv,
            "referrals": referrals,
            "daily_agg": daily_agg,
        }

    def _build_channel_breakdown(self, metrics: List[DailyMetric]) -> List[ChannelBreakdownItem]:
        channels = {c.id: c for c in self.repo.get_channels()}
        grouped: Dict[int, Dict[str, Any]] = defaultdict(
            lambda: {
                "visitors": 0,
                "signups": 0,
                "activated": 0,
                "paid": 0,
                "referrals": 0,
                "spend": 0.0,
                "revenue": 0.0,
                "eng_list": [],
            }
        )
        for m in metrics:
            g = grouped[m.channel_id]
            g["visitors"] += m.visitors
            g["signups"] += m.signups
            g["activated"] += m.activated_users
            g["paid"] += m.paid_conversions
            g["referrals"] += m.referrals
            g["spend"] += m.spend_inr
            g["revenue"] += m.revenue_inr
            g["eng_list"].append(m.avg_engagement_minutes)

        items: List[ChannelBreakdownItem] = []
        for ch_id, ch in channels.items():
            g = grouped[ch_id]
            v = g["visitors"]
            s = g["signups"]
            act = g["activated"]
            paid = g["paid"]
            spend = g["spend"]
            rev = g["revenue"]
            cvr = round((s / v) * 100.0, 2) if v > 0 else 0.0
            act_rate = round((act / s) * 100.0, 2) if s > 0 else 0.0
            cac = round(spend / s, 2) if s > 0 else 0.0
            avg_arpu = (rev / paid) if paid > 0 else 1100.0
            est_ltv = avg_arpu * 6.0  # Illustrative 6-month retention horizon
            ltv_cac = round(est_ltv / cac, 2) if cac > 0 else 99.0
            avg_eng = round(sum(g["eng_list"]) / len(g["eng_list"]), 1) if g["eng_list"] else 0.0

            items.append(
                ChannelBreakdownItem(
                    channel_slug=ch.slug,
                    channel_name=ch.name,
                    category=ch.category,
                    is_paid=ch.is_paid,
                    visitors=v,
                    signups=s,
                    activated_users=act,
                    paid_conversions=paid,
                    referrals=g["referrals"],
                    conversion_rate_pct=cvr,
                    activation_rate_pct=act_rate,
                    spend_inr=round(spend, 2),
                    cac_inr=cac,
                    revenue_inr=round(rev, 2),
                    ltv_cac_ratio=ltv_cac,
                    avg_engagement_minutes=avg_eng,
                )
            )
        items.sort(key=lambda x: x.signups, reverse=True)
        return items

    def _build_funnel_stages(
        self, curr_sum: Dict[str, Any], prev_sum: Dict[str, Any]
    ) -> List[FunnelStageItem]:
        # 5 AARRR stages: Acquisition (Signups) -> Activation -> Retention (D7 proxy) -> Revenue -> Referral
        acq_curr = curr_sum["signups"]
        act_curr = curr_sum["activated_users"]
        ret_curr = max(curr_sum["paid_conversions"], int(round(act_curr * (curr_sum["d7_retention"] / 100.0))))
        rev_curr = curr_sum["paid_conversions"]
        ref_curr = curr_sum["referrals"]

        acq_prev = prev_sum["signups"]
        act_prev = prev_sum["activated_users"]
        ret_prev = max(prev_sum["paid_conversions"], int(round(act_prev * (prev_sum["d7_retention"] / 100.0))))
        rev_prev = prev_sum["paid_conversions"]
        ref_prev = prev_sum["referrals"]

        raw = [
            ("Acquisition", acq_curr, acq_prev, curr_sum["visitors"] or 1),
            ("Activation", act_curr, act_prev, acq_curr or 1),
            ("Retention", ret_curr, ret_prev, act_curr or 1),
            ("Revenue", rev_curr, rev_prev, ret_curr or 1),
            ("Referral", ref_curr, ref_prev, act_curr or 1),
        ]

        stages: List[FunnelStageItem] = []
        base_top = acq_curr or 1
        for idx, (name, val, prev_val, denom) in enumerate(raw):
            if idx == 0:
                stage_conv = round((val / (curr_sum["visitors"] or 1)) * 100.0, 2)
                drop_off = round(100.0 - stage_conv, 2)
            else:
                stage_conv = min(100.0, round((val / denom) * 100.0, 2))
                drop_off = round(100.0 - stage_conv, 2)

            overall_conv = round((val / base_top) * 100.0, 2) if idx > 0 else 100.0
            stages.append(
                FunnelStageItem(
                    stage=name,
                    users=val,
                    stage_conversion_pct=stage_conv,
                    overall_conversion_pct=overall_conv,
                    drop_off_pct=drop_off,
                    previous_users=prev_val,
                    delta_pct=_pct_delta(val, prev_val),
                    proposed_improvements=FUNNEL_IMPROVEMENTS[name],
                )
            )
        return stages

    def get_overview(
        self,
        period_days: int = 30,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
    ) -> OverviewResponse:
        s_d, e_d, ps_d, pe_d = self._resolve_date_bounds(period_days, start_date, end_date)
        curr_metrics = self.repo.get_daily_metrics(s_d, e_d)
        prev_metrics = self.repo.get_daily_metrics(ps_d, pe_d)
        all_sessions = self.repo.get_session_tuples()
        all_events = self.repo.get_event_activity_tuples()

        curr = self._summarize_period_metrics(curr_metrics, all_sessions, all_events, s_d, e_d)
        prev = self._summarize_period_metrics(prev_metrics, all_sessions, all_events, ps_d, pe_d)

        kpi_specs = [
            ("total_visitors", "Total Visitors", "visitors", "count"),
            ("new_signups", "New Signups", "signups", "count"),
            ("activated_users", "Activated Users", "activated_users", "count"),
            ("dau", "Avg Daily Active Users", "dau_avg", "count"),
            ("mau", "Monthly Active Users", "mau", "count"),
            ("signup_conversion_rate", "Signup Conversion Rate", "signup_cvr", "%"),
            ("activation_rate", "Activation Rate", "activation_rate", "%"),
            ("d1_retention", "D1 Retention", "d1_retention", "%"),
            ("d7_retention", "D7 Retention", "d7_retention", "%"),
            ("d30_retention", "D30 Retention", "d30_retention", "%"),
            ("cac", "Blended CAC", "cac", "INR"),
            ("ltv", "Estimated LTV", "ltv", "INR"),
            ("free_to_paid_conversion", "Free-to-Paid Conversion", "free_to_paid", "%"),
            ("mrr", "Monthly Recurring Revenue", "mrr", "INR"),
            ("churn_rate", "Churn Rate", "churn_rate", "%"),
            ("referral_conversion", "Referral Conversion", "referral_conversion", "%"),
        ]

        kpis: Dict[str, MetricWithDelta] = {}
        for api_key, label, stat_key, unit in kpi_specs:
            c_val = float(curr[stat_key])
            p_val = float(prev[stat_key])
            kpis[api_key] = MetricWithDelta(
                value=round(c_val, 2),
                previous_value=round(p_val, 2),
                delta_pct=_pct_delta(c_val, p_val),
                unit=unit,
                label=label,
            )

        trends: List[DailyTrendPoint] = []
        daily_agg = curr.get("daily_agg")
        if daily_agg is not None and not daily_agg.empty:
            for _, row in daily_agg.iterrows():
                trends.append(
                    DailyTrendPoint(
                        date=row["metric_date"].isoformat(),
                        visitors=int(row["visitors"]),
                        signups=int(row["signups"]),
                        activated_users=int(row["activated_users"]),
                        dau=int(row["dau"]),
                        paid_conversions=int(row["paid_conversions"]),
                        referrals=int(row["referrals"]),
                        spend_inr=round(float(row["spend_inr"]), 2),
                        revenue_inr=round(float(row["revenue_inr"]), 2),
                    )
                )

        channels = self._build_channel_breakdown(curr_metrics)
        funnel_summary = self._build_funnel_stages(curr, prev)

        exps = self.exp_repo.list_experiments(sort_by="ice_score", sort_order="desc")[:5]
        recent_experiments = [
            {
                "id": e.id,
                "name": e.name,
                "funnel_stage": e.funnel_stage,
                "ice_score": e.ice_score,
                "status": e.status,
                "is_proposed_only": e.is_proposed_only,
            }
            for e in exps
        ]

        best_ch = max(channels, key=lambda c: c.conversion_rate_pct) if channels else None
        highest_cac_ch = max(channels, key=lambda c: c.cac_inr) if channels else None
        bottleneck = max(funnel_summary[1:], key=lambda f: f.drop_off_pct) if len(funnel_summary) > 1 else funnel_summary[0]

        ai_insights = [
            {
                "type": "observation",
                "title": "Top Converting Channel (Synthetic)",
                "detail": (
                    f"{best_ch.channel_name} achieved {best_ch.conversion_rate_pct}% signup conversion "
                    f"and {best_ch.activation_rate_pct}% activation in the selected period."
                    if best_ch
                    else "Insufficient channel data."
                ),
            },
            {
                "type": "observation",
                "title": "Largest Post-Signup Bottleneck",
                "detail": (
                    f"Largest stage drop-off occurs entering {bottleneck.stage} "
                    f"({bottleneck.drop_off_pct}% drop-off; {bottleneck.users:,} users retained at stage)."
                ),
            },
            {
                "type": "hypothesis",
                "title": "CAC Efficiency Opportunity",
                "detail": (
                    f"{highest_cac_ch.channel_name} carries the highest synthetic CAC (₹{highest_cac_ch.cac_inr:,.0f}). "
                    "Shifting budget toward free diagnostic assessments and organic SEO topic quizzes is a proposed high-ICE priority."
                    if highest_cac_ch
                    else "Evaluate channel CAC distribution."
                ),
            },
        ]

        return OverviewResponse(
            is_synthetic_data=True,
            data_disclaimer=SYNTHETIC_DISCLAIMER,
            period_days=(e_d - s_d).days + 1,
            start_date=s_d,
            end_date=e_d,
            previous_start_date=ps_d,
            previous_end_date=pe_d,
            kpis=kpis,
            trends=trends,
            channel_breakdown=channels,
            funnel_summary=funnel_summary,
            recent_experiments=recent_experiments,
            ai_insights=ai_insights,
        )

    def get_acquisition(
        self,
        period_days: int = 30,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
    ) -> AcquisitionResponse:
        s_d, e_d, _, _ = self._resolve_date_bounds(period_days, start_date, end_date)
        metrics = self.repo.get_daily_metrics(s_d, e_d)
        channels = self._build_channel_breakdown(metrics)
        ch_id_to_slug = {c.id: c.slug for c in self.repo.get_channels()}

        daily_by_date: Dict[str, Dict[str, Any]] = {}
        for m in metrics:
            d_str = m.metric_date.isoformat()
            if d_str not in daily_by_date:
                daily_by_date[d_str] = {"date": d_str}
            slug = ch_id_to_slug.get(m.channel_id, "other")
            daily_by_date[d_str][slug] = m.signups

        total_visitors = sum(c.visitors for c in channels)
        total_signups = sum(c.signups for c in channels)
        total_spend = sum(c.spend_inr for c in channels)
        total_revenue = sum(c.revenue_inr for c in channels)

        best_cvr = max(channels, key=lambda c: c.conversion_rate_pct) if channels else None
        highest_vol = max(channels, key=lambda c: c.signups) if channels else None
        paid_ch = next((c for c in channels if c.channel_slug == "paid_campaigns"), None)

        recs = []
        if best_cvr:
            recs.append(
                {
                    "priority": "High",
                    "channel": best_cvr.channel_name,
                    "recommendation": f"Double down on {best_cvr.channel_name} ({best_cvr.conversion_rate_pct}% signup rate, ₹{best_cvr.cac_inr:,.0f} CAC) by scaling peer scorecard shares and diagnostic embeds.",
                }
            )
        if highest_vol:
            recs.append(
                {
                    "priority": "High",
                    "channel": highest_vol.channel_name,
                    "recommendation": f"{highest_vol.channel_name} delivers {highest_vol.signups:,} signups (highest volume). Embed 3-question UPSC topic quizzes on top SEO/video landing pages.",
                }
            )
        if paid_ch and paid_ch.cac_inr > 0:
            recs.append(
                {
                    "priority": "Medium",
                    "channel": paid_ch.channel_name,
                    "recommendation": f"Paid campaigns show ₹{paid_ch.cac_inr:,.0f} synthetic CAC with {paid_ch.activation_rate_pct}% activation. Route paid clicks to the free Readiness Assessment instead of a generic signup form.",
                }
            )

        return AcquisitionResponse(
            is_synthetic_data=True,
            data_disclaimer=SYNTHETIC_DISCLAIMER + " Channel revenue attribution is illustrative only.",
            period_days=(e_d - s_d).days + 1,
            start_date=s_d,
            end_date=e_d,
            totals={
                "visitors": total_visitors,
                "signups": total_signups,
                "blended_cvr_pct": round((total_signups / total_visitors) * 100.0, 2) if total_visitors else 0.0,
                "spend_inr": round(total_spend, 2),
                "blended_cac_inr": round(total_spend / total_signups, 2) if total_signups else 0.0,
                "attributed_revenue_inr": round(total_revenue, 2),
            },
            channels=channels,
            daily_channel_series=list(daily_by_date.values()),
            recommendations=recs,
        )

    def get_funnel(
        self,
        period_days: int = 30,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
    ) -> FunnelResponse:
        s_d, e_d, ps_d, pe_d = self._resolve_date_bounds(period_days, start_date, end_date)
        curr_metrics = self.repo.get_daily_metrics(s_d, e_d)
        prev_metrics = self.repo.get_daily_metrics(ps_d, pe_d)
        all_sessions = self.repo.get_session_tuples()
        all_events = self.repo.get_event_activity_tuples()

        curr = self._summarize_period_metrics(curr_metrics, all_sessions, all_events, s_d, e_d)
        prev = self._summarize_period_metrics(prev_metrics, all_sessions, all_events, ps_d, pe_d)
        stages = self._build_funnel_stages(curr, prev)

        post_visit = stages[1:] if len(stages) > 1 else stages
        bottleneck = max(post_visit, key=lambda s: s.drop_off_pct)

        return FunnelResponse(
            is_synthetic_data=True,
            data_disclaimer=SYNTHETIC_DISCLAIMER,
            period_days=(e_d - s_d).days + 1,
            start_date=s_d,
            end_date=e_d,
            stages=stages,
            largest_bottleneck={
                "stage": bottleneck.stage,
                "drop_off_pct": bottleneck.drop_off_pct,
                "stage_conversion_pct": bottleneck.stage_conversion_pct,
                "users_remaining": bottleneck.users,
                "recommended_focus": bottleneck.proposed_improvements[0],
            },
        )

    def simulate_funnel(self, req: FunnelSimulateRequest, period_days: int = 30) -> FunnelSimulateResponse:
        # Compare against actual synthetic baseline over period_days
        s_d, e_d, _, _ = self._resolve_date_bounds(period_days)
        curr_metrics = self.repo.get_daily_metrics(s_d, e_d)
        all_sessions = self.repo.get_session_tuples()
        all_events = self.repo.get_event_activity_tuples()
        base = self._summarize_period_metrics(curr_metrics, all_sessions, all_events, s_d, e_d)

        base_signups = base["signups"]
        base_activated = base["activated_users"]
        base_retained = max(base["paid_conversions"], int(round(base_activated * (base["d7_retention"] / 100.0))))
        base_paid = base["paid_conversions"]
        base_referred = base["referrals"]
        base_mrr = round(base_paid * req.avg_subscription_value_inr, 2)

        proj_signups = int(round(req.traffic * (req.signup_rate_pct / 100.0)))
        proj_activated = int(round(proj_signups * (req.activation_rate_pct / 100.0)))
        proj_retained = int(round(proj_activated * (req.retention_rate_pct / 100.0)))
        proj_paid = int(round(proj_retained * (req.paid_conversion_rate_pct / 100.0)))
        proj_referred = int(round(proj_activated * (req.referral_rate_pct / 100.0)))
        proj_mrr = round(proj_paid * req.avg_subscription_value_inr, 2)

        inc_mrr = round(proj_mrr - base_mrr, 2)
        inc_arr = round(inc_mrr * 12.0, 2)
        inc_paid = proj_paid - base_paid

        return FunnelSimulateResponse(
            is_projection=True,
            baseline_stages={
                "Visitors": base["visitors"],
                "Signups": base_signups,
                "Activated": base_activated,
                "Retained": base_retained,
                "Paid": base_paid,
                "Referrals": base_referred,
            },
            projected_stages={
                "Visitors": req.traffic,
                "Signups": proj_signups,
                "Activated": proj_activated,
                "Retained": proj_retained,
                "Paid": proj_paid,
                "Referrals": proj_referred,
            },
            baseline_mrr_inr=base_mrr,
            projected_mrr_inr=proj_mrr,
            incremental_mrr_inr=inc_mrr,
            incremental_arr_inr=inc_arr,
            incremental_paid_users=inc_paid,
            summary=(
                f"Projected impact vs {period_days}-day synthetic baseline: {inc_paid:+d} paid learners and "
                f"₹{inc_mrr:+,.0f}/month MRR (₹{inc_arr:+,.0f} ARR). Hypothetical simulation only."
            ),
        )

    def get_retention(self, period_days: int = 30) -> RetentionResponse:
        s_d, e_d, _, _ = self._resolve_date_bounds(period_days)
        sessions = self.repo.get_session_tuples()
        events = self.repo.get_event_activity_tuples()
        ret = self._compute_retention_from_events(events, sessions, s_d, e_d)

        # Engagement & session frequency buckets from signed-up sessions
        # Tuple layout: (cohort_date, signed_up, converted_paid, churned, subscription_mrr_inr, session_duration_sec, study_sessions_count)
        signed_sessions = [s for s in sessions if s[1] and s[0] <= e_d]
        buckets = {"0-5 min": 0, "5-15 min": 0, "15-25 min": 0, "25+ min": 0}
        freq_buckets = {"1 session": 0, "2-4 sessions": 0, "5-10 sessions": 0, "11+ sessions": 0}
        for s in signed_sessions:
            mins = s[5] / 60.0
            if mins < 5:
                buckets["0-5 min"] += 1
            elif mins < 15:
                buckets["5-15 min"] += 1
            elif mins < 25:
                buckets["15-25 min"] += 1
            else:
                buckets["25+ min"] += 1

            sc = s[6]
            if sc <= 1:
                freq_buckets["1 session"] += 1
            elif sc <= 4:
                freq_buckets["2-4 sessions"] += 1
            elif sc <= 10:
                freq_buckets["5-10 sessions"] += 1
            else:
                freq_buckets["11+ sessions"] += 1

        interventions = [
            {
                "title": "Personalized 7-Day & 30-Day Study Plans",
                "mechanism": "Reduces syllabus overwhelm by converting assessment weak areas into realistic daily blocks with breaks.",
                "ethics_guardrail": "User sets daily hour limits; plans adapt gracefully when days are missed.",
            },
            {
                "title": "Daily 5-Question Current Affairs Quiz",
                "mechanism": "Lightweight active-recall habit linking daily news to static UPSC GS topics.",
                "ethics_guardrail": "Human editorial verification required before publishing; zero guilt-tripping streak penalties.",
            },
            {
                "title": "Opt-in Study Reminders",
                "mechanism": "Gentle schedule-matched nudges triggered only when explicit user consent is verified.",
                "ethics_guardrail": "1-click mute/unsubscribe and frequency cap enforced in n8n automation workflow.",
            },
            {
                "title": "Next-Best Topic Recommendations",
                "mechanism": "Prioritizes high-weightage syllabus gaps from prior quiz attempts.",
                "ethics_guardrail": "Transparent explanation of why each topic is recommended.",
            },
            {
                "title": "Weekly Progress Reports",
                "mechanism": "Shows tangible accuracy improvement across Polity, Economy, Geography, and GS domains.",
                "ethics_guardrail": "Celebrates personal growth rather than anxiety-inducing public rank shaming.",
            },
        ]

        return RetentionResponse(
            is_synthetic_data=True,
            data_disclaimer=SYNTHETIC_DISCLAIMER,
            period_days=(e_d - s_d).days + 1,
            d1_retention_pct=ret["d1"],
            d7_retention_pct=ret["d7"],
            d30_retention_pct=ret["d30"],
            churn_rate_pct=ret["churn_rate_pct"],
            dau_latest=ret["dau_latest"],
            wau_latest=ret["wau_latest"],
            mau_latest=ret["mau_latest"],
            dau_mau_stickiness_pct=ret["stickiness"],
            active_user_trends=ret["active_trends"],
            retention_curve=ret["retention_curve"],
            cohort_heatmap=ret["cohort_heatmap"],
            engagement_distribution=[{"bucket": k, "users": v} for k, v in buckets.items()],
            session_frequency=[{"frequency": k, "users": v} for k, v in freq_buckets.items()],
            interventions=interventions,
        )

    def get_revenue(self, period_days: int = 30) -> RevenueResponse:
        s_d, e_d, _, _ = self._resolve_date_bounds(period_days)
        metrics = self.repo.get_daily_metrics(s_d, e_d)
        sessions = self.repo.get_session_tuples()
        events = self.repo.get_event_activity_tuples()
        summary = self._summarize_period_metrics(metrics, sessions, events, s_d, e_d)
        channels = self._build_channel_breakdown(metrics)

        daily_agg = summary.get("daily_agg")
        daily_rev = []
        if daily_agg is not None and not daily_agg.empty:
            cum_rev = 0.0
            for _, row in daily_agg.iterrows():
                cum_rev += float(row["revenue_inr"])
                daily_rev.append(
                    {
                        "date": row["metric_date"].isoformat(),
                        "new_revenue_inr": round(float(row["revenue_inr"]), 2),
                        "spend_inr": round(float(row["spend_inr"]), 2),
                        "cumulative_new_revenue_inr": round(cum_rev, 2),
                    }
                )

        paid_cnt = summary["paid_conversions"] or 1
        arpu = round(sum(c.revenue_inr for c in channels) / paid_cnt, 2) if summary["paid_conversions"] else 1149.0
        cac = summary["cac"]
        ltv = summary["ltv"]
        ltv_cac = round(ltv / cac, 2) if cac > 0 else 99.0
        payback = round(cac / arpu, 2) if arpu > 0 else 0.0

        return RevenueResponse(
            is_synthetic_data=True,
            data_disclaimer=SYNTHETIC_DISCLAIMER,
            period_days=(e_d - s_d).days + 1,
            mrr_inr=summary["mrr"],
            arr_inr=round(summary["mrr"] * 12.0, 2),
            arpu_inr=arpu,
            cac_inr=cac,
            ltv_inr=ltv,
            ltv_cac_ratio=ltv_cac,
            payback_months=payback,
            free_to_paid_pct=summary["free_to_paid"],
            churn_rate_pct=summary["churn_rate"],
            daily_revenue=daily_rev,
            channel_unit_economics=[
                {
                    "channel": c.channel_name,
                    "spend_inr": c.spend_inr,
                    "revenue_inr": c.revenue_inr,
                    "cac_inr": c.cac_inr,
                    "ltv_cac_ratio": c.ltv_cac_ratio,
                    "paid_conversions": c.paid_conversions,
                }
                for c in channels
            ],
        )

    def get_assessment_funnel_stats(self) -> Dict[str, Any]:
        """Compute live local demonstration funnel metrics for UPSC Readiness Assessment."""
        events = self.repo.get_event_activity_tuples()
        counts = {
            "assessment_viewed": 0,
            "assessment_started": 0,
            "assessment_completed": 0,
            "study_plan_requested": 0,
            "cta_clicked": 0,
        }
        for _, event_name, _ in events:
            if event_name in counts:
                counts[event_name] += 1

        viewed = counts["assessment_viewed"] or 1
        started = counts["assessment_started"] or 1
        completed = counts["assessment_completed"] or 1

        return {
            "counts": counts,
            "start_rate_pct": round((counts["assessment_started"] / viewed) * 100.0, 1),
            "completion_rate_pct": round((counts["assessment_completed"] / started) * 100.0, 1),
            "study_plan_conversion_pct": round((counts["study_plan_requested"] / completed) * 100.0, 1),
            "cta_click_rate_pct": round((counts["cta_clicked"] / completed) * 100.0, 1),
        }
