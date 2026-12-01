"""Statistical A/B testing calculations using SciPy and NumPy with edge-case safeguards."""

import math
from typing import List

from scipy.stats import fisher_exact, norm

from app.schemas.ab_test import ABTestRequest, ABTestResponse


class ABTestService:
    """Computes two-proportion hypothesis tests, confidence intervals, and required sample sizes."""

    def evaluate(self, req: ABTestRequest) -> ABTestResponse:
        n_c = req.control_visitors
        x_c = req.control_conversions
        n_v = req.variant_visitors
        x_v = req.variant_conversions

        p_c = x_c / n_c
        p_v = x_v / n_v
        diff = p_v - p_c
        abs_imp_pct = diff * 100.0
        rel_uplift_pct = ((p_v - p_c) / p_c * 100.0) if p_c > 0 else (100.0 if p_v > 0 else 0.0)

        warnings: List[str] = []
        small_sample = False

        if n_c < 30 or n_v < 30:
            small_sample = True
            warnings.append("Sample size below 30 visitors per variation; normal approximation is unreliable.")
        if x_c < 5 or (n_c - x_c) < 5 or x_v < 5 or (n_v - x_v) < 5:
            small_sample = True
            warnings.append(
                "Fewer than 5 successes or failures in at least one cell; Fisher's exact p-value is reported alongside the Z-test."
            )

        # Two-proportion Z-test (pooled variance under null)
        pooled_p = (x_c + x_v) / (n_c + n_v)
        se_pooled = math.sqrt(max(0.0, pooled_p * (1.0 - pooled_p) * (1.0 / n_c + 1.0 / n_v)))
        if se_pooled > 0:
            z_score = diff / se_pooled
            p_value = float(2.0 * (1.0 - norm.cdf(abs(z_score))))
        else:
            z_score = 0.0
            p_value = 1.0
            warnings.append("Zero pooled variance (all conversions are 0% or 100%); cannot reject null hypothesis.")

        # Unpooled standard error for confidence interval of difference
        se_unpooled = math.sqrt((p_c * (1.0 - p_c)) / n_c + (p_v * (1.0 - p_v)) / n_v)
        alpha = 1.0 - (req.confidence_level_pct / 100.0)
        z_alpha = float(norm.ppf(1.0 - alpha / 2.0))
        ci_low = (diff - z_alpha * se_unpooled) * 100.0
        ci_high = (diff + z_alpha * se_unpooled) * 100.0

        # Fisher's exact test for small samples / exact verification
        fisher_p = None
        if n_c + n_v <= 100_000:
            try:
                _, fisher_p_val = fisher_exact([[x_v, n_v - x_v], [x_c, n_c - x_c]], alternative="two-sided")
                fisher_p = float(fisher_p_val)
            except Exception:
                fisher_p = None

        # Use Fisher's exact when small sample warning applies
        effective_p = fisher_p if (small_sample and fisher_p is not None) else p_value
        is_significant = effective_p < alpha and abs(diff) > 0

        # Sample size estimation per variant (two-sided normal approximation)
        baseline_p = (req.baseline_conversion_rate_pct / 100.0) if req.baseline_conversion_rate_pct else (p_c if p_c > 0 else 0.05)
        mde_rel = req.minimum_detectable_effect_pct / 100.0
        target_p = min(0.999, max(0.0001, baseline_p * (1.0 + mde_rel)))
        if abs(target_p - baseline_p) < 1e-6:
            target_p = min(0.999, baseline_p + 0.01)

        z_beta = float(norm.ppf(req.statistical_power_pct / 100.0))
        p_bar = (baseline_p + target_p) / 2.0
        numerator = (
            z_alpha * math.sqrt(2.0 * p_bar * (1.0 - p_bar))
            + z_beta * math.sqrt(baseline_p * (1.0 - baseline_p) + target_p * (1.0 - target_p))
        ) ** 2
        denom = (target_p - baseline_p) ** 2
        req_n_per_variant = max(1, int(math.ceil(numerator / denom)))
        total_req = req_n_per_variant * 2
        adequacy = min(100.0, round(((n_c + n_v) / total_req) * 100.0, 1))

        if (n_c + n_v) < total_req:
            warnings.append(
                f"Underpowered sample: observed {n_c + n_v:,} total visitors vs {total_req:,} needed for {req.statistical_power_pct:.0f}% power at {req.minimum_detectable_effect_pct:.1f}% MDE."
            )

        if is_significant:
            direction = "outperformed" if diff > 0 else "underperformed"
            stat_interp = (
                f"Statistically significant at {req.confidence_level_pct:.1f}% confidence (p = {effective_p:.4f} < α = {alpha:.4f}). "
                f"Variant {direction} Control by {abs_imp_pct:+.2f} percentage points ({rel_uplift_pct:+.1f}% relative)."
            )
            biz_note = (
                "Statistical significance shows the difference is unlikely due to random chance, NOT automatically that the change is worth shipping. "
                "Verify downstream Activation, D7 Retention, and implementation cost—small lifts (<0.3pp) or tiny samples can still fail business ROI thresholds."
            )
        else:
            stat_interp = (
                f"Insufficient statistical evidence at {req.confidence_level_pct:.1f}% confidence (p = {effective_p:.4f} ≥ α = {alpha:.4f}). "
                "Do not declare a winner yet; continue collecting traffic until required sample size is reached or redesign a bolder hypothesis."
            )
            biz_note = (
                "Absence of statistical significance is not proof of zero effect—especially if current sample adequacy is below 100%. "
                "Check the estimated sample size target before concluding the idea failed."
            )

        return ABTestResponse(
            experiment_name=req.experiment_name,
            control_visitors=n_c,
            control_conversions=x_c,
            variant_visitors=n_v,
            variant_conversions=x_v,
            control_rate_pct=round(p_c * 100.0, 3),
            variant_rate_pct=round(p_v * 100.0, 3),
            absolute_improvement_pct=round(abs_imp_pct, 3),
            relative_uplift_pct=round(rel_uplift_pct, 2),
            confidence_interval_pct=[round(ci_low, 3), round(ci_high, 3)],
            p_value=round(p_value, 6),
            z_score=round(z_score, 4),
            fisher_exact_p_value=round(fisher_p, 6) if fisher_p is not None else None,
            is_statistically_significant=is_significant,
            confidence_level_pct=req.confidence_level_pct,
            statistical_power_pct=req.statistical_power_pct,
            estimated_sample_size_per_variant=req_n_per_variant,
            total_required_sample_size=total_req,
            sample_adequacy_pct=adequacy,
            small_sample_warning=small_sample,
            warnings=warnings,
            statistical_interpretation=stat_interp,
            business_significance_note=biz_note,
        )
