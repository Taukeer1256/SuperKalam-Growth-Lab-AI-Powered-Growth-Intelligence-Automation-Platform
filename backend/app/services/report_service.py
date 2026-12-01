"""Growth report generation service (daily, weekly, monthly, and teardown exports)."""

import csv
import io
from typing import List, Optional

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.models import Report
from app.repositories.experiments_repo import ExperimentRepository
from app.schemas.reports import ReportGenerateRequest
from app.services.analytics_service import AnalyticsService


class ReportService:
    """Generates structured Markdown & CSV growth reports derived from current DB metrics."""

    def __init__(self, db: Session):
        self.db = db
        self.analytics = AnalyticsService(db)
        self.exp_repo = ExperimentRepository(db)

    def list_reports(self) -> List[Report]:
        return list(self.db.scalars(select(Report).order_by(desc(Report.created_at))).all())

    def get_report(self, report_id: int) -> Optional[Report]:
        return self.db.scalar(select(Report).where(Report.id == report_id))

    def generate_report(self, req: ReportGenerateRequest) -> Report:
        default_days = {"daily": 1, "weekly": 7, "monthly": 30, "teardown": 90}
        days = req.period_days or default_days.get(req.report_type, 7)

        overview = self.analytics.get_overview(period_days=max(2, days))
        acq = self.analytics.get_acquisition(period_days=max(2, days))
        funnel = self.analytics.get_funnel(period_days=max(2, days))
        ret = self.analytics.get_retention(period_days=max(2, days))
        exps = self.exp_repo.list_experiments(sort_by="ice_score", sort_order="desc")

        k = overview.kpis
        top_ch = max(acq.channels, key=lambda c: c.signups) if acq.channels else None
        best_cvr_ch = max(acq.channels, key=lambda c: c.conversion_rate_pct) if acq.channels else None
        bottleneck = funnel.largest_bottleneck

        title = req.title or f"SuperKalam Growth Lab — {req.report_type.title()} Growth Report ({overview.start_date} to {overview.end_date})"

        recommendations = [
            f"Address the largest funnel drop-off at {bottleneck['stage']} ({bottleneck['drop_off_pct']}% drop-off) by prioritizing {bottleneck['recommended_focus']}.",
            f"Scale {best_cvr_ch.channel_name} ({best_cvr_ch.conversion_rate_pct}% signup rate) and route paid traffic toward the free UPSC Readiness Assessment." if best_cvr_ch else "Audit channel mix.",
            f"Launch top ICE experiment '{exps[0].name}' (ICE {exps[0].ice_score}, currently {exps[0].status}) with clean event tracking." if exps else "Prioritize top ICE experiment.",
        ]

        md = (
            f"# {title}\n\n"
            f"> **Demonstration Disclaimer**: Generated from **SYNTHETIC DEMONSTRATION DATA** (`{overview.start_date}` to `{overview.end_date}`). "
            "Proposed experiments have status `Proposed` and have not been executed on SuperKalam production.\n\n"
            "## 1. Executive KPI Summary\n"
            "| Metric | Value | Previous Period | Change |\n"
            "| --- | ---: | ---: | ---: |\n"
            f"| Total Visitors | {int(k['total_visitors'].value):,} | {int(k['total_visitors'].previous_value):,} | {k['total_visitors'].delta_pct:+.1f}% |\n"
            f"| New Signups | {int(k['new_signups'].value):,} | {int(k['new_signups'].previous_value):,} | {k['new_signups'].delta_pct:+.1f}% |\n"
            f"| Activated Users | {int(k['activated_users'].value):,} | {int(k['activated_users'].previous_value):,} | {k['activated_users'].delta_pct:+.1f}% |\n"
            f"| Signup Conversion Rate | {k['signup_conversion_rate'].value:.2f}% | {k['signup_conversion_rate'].previous_value:.2f}% | {k['signup_conversion_rate'].delta_pct:+.1f}% |\n"
            f"| Activation Rate | {k['activation_rate'].value:.2f}% | {k['activation_rate'].previous_value:.2f}% | {k['activation_rate'].delta_pct:+.1f}% |\n"
            f"| D1 / D7 / D30 Retention | {ret.d1_retention_pct:.1f}% / {ret.d7_retention_pct:.1f}% / {ret.d30_retention_pct:.1f}% | - | - |\n"
            f"| Blended CAC | ₹{k['cac'].value:,.0f} | ₹{k['cac'].previous_value:,.0f} | {k['cac'].delta_pct:+.1f}% |\n"
            f"| Estimated LTV | ₹{k['ltv'].value:,.0f} | ₹{k['ltv'].previous_value:,.0f} | {k['ltv'].delta_pct:+.1f}% |\n"
            f"| MRR (Synthetic) | ₹{k['mrr'].value:,.0f} | ₹{k['mrr'].previous_value:,.0f} | {k['mrr'].delta_pct:+.1f}% |\n\n"
            "## 2. Acquisition Channel Performance\n"
            "| Channel | Visitors | Signups | CVR | Activation | CAC (INR) |\n"
            "| --- | ---: | ---: | ---: | ---: | ---: |\n"
            + "\n".join(
                f"| {c.channel_name} | {c.visitors:,} | {c.signups:,} | {c.conversion_rate_pct:.2f}% | {c.activation_rate_pct:.1f}% | ₹{c.cac_inr:,.0f} |"
                for c in acq.channels
            )
            + "\n\n## 3. AARRR Conversion Funnel & Bottleneck\n"
            + "\n".join(
                f"- **{s.stage}**: {s.users:,} users ({s.stage_conversion_pct:.1f}% stage conversion, {s.drop_off_pct:.1f}% drop-off)"
                for s in funnel.stages
            )
            + f"\n\n**Primary Bottleneck**: `{bottleneck['stage']}` ({bottleneck['drop_off_pct']}% drop-off).\n\n"
            "## 4. Top 5 Proposed Experiments (ICE Prioritized)\n"
            + "\n".join(
                f"- **{e.name}** — ICE `{e.ice_score}` ({e.funnel_stage} | Status: `{e.status}`)"
                for e in exps[:5]
            )
            + "\n\n## 5. Action Recommendations\n"
            + "\n".join(f"1. {r}" for r in recommendations)
        )

        summary = (
            f"{req.report_type.title()} snapshot ({overview.start_date} to {overview.end_date}): "
            f"{int(k['new_signups'].value):,} synthetic signups ({k['signup_conversion_rate'].value:.2f}% CVR), "
            f"{k['activation_rate'].value:.1f}% activation, D7 retention {ret.d7_retention_pct:.1f}%, "
            f"top volume channel: {top_ch.channel_name if top_ch else 'N/A'}."
        )

        snapshot = {
            "visitors": k["total_visitors"].value,
            "signups": k["new_signups"].value,
            "activated_users": k["activated_users"].value,
            "signup_cvr_pct": k["signup_conversion_rate"].value,
            "activation_rate_pct": k["activation_rate"].value,
            "d1_retention_pct": ret.d1_retention_pct,
            "d7_retention_pct": ret.d7_retention_pct,
            "d30_retention_pct": ret.d30_retention_pct,
            "cac_inr": k["cac"].value,
            "ltv_inr": k["ltv"].value,
            "mrr_inr": k["mrr"].value,
        }

        report = Report(
            title=title,
            report_type=req.report_type,
            period_start=overview.start_date,
            period_end=overview.end_date,
            summary=summary,
            markdown_content=md,
            metrics_snapshot=snapshot,
            recommendations=recommendations,
            is_synthetic=True,
        )
        self.db.add(report)
        self.db.commit()
        self.db.refresh(report)
        return report

    def export_report_csv(self, report: Report) -> str:
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["Report Title", report.title])
        writer.writerow(["Report Type", report.report_type])
        writer.writerow(["Period", f"{report.period_start} to {report.period_end}"])
        writer.writerow(["Synthetic Demo Data", str(report.is_synthetic)])
        writer.writerow([])
        writer.writerow(["Metric", "Value"])
        for k, v in report.metrics_snapshot.items():
            writer.writerow([k, v])
        writer.writerow([])
        writer.writerow(["Recommendations"])
        for r in report.recommendations:
            writer.writerow([r])
        return buf.getvalue()
