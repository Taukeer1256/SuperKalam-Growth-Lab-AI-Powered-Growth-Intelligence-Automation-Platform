from typing import List, Optional

from pydantic import BaseModel, Field, model_validator


class ABTestRequest(BaseModel):
    experiment_name: str = Field(default="Sample Landing Page CTA Test (Synthetic Demo)", max_length=200)
    control_visitors: int = Field(..., ge=1, le=50_000_000)
    control_conversions: int = Field(..., ge=0, le=50_000_000)
    variant_visitors: int = Field(..., ge=1, le=50_000_000)
    variant_conversions: int = Field(..., ge=0, le=50_000_000)
    baseline_conversion_rate_pct: Optional[float] = Field(default=None, ge=0.01, le=99.99)
    minimum_detectable_effect_pct: float = Field(default=15.0, ge=0.5, le=500.0)
    confidence_level_pct: float = Field(default=95.0, ge=80.0, le=99.9)
    statistical_power_pct: float = Field(default=80.0, ge=50.0, le=99.0)

    @model_validator(mode="after")
    def validate_conversions(self):
        if self.control_conversions > self.control_visitors:
            raise ValueError("Control conversions cannot exceed control visitors.")
        if self.variant_conversions > self.variant_visitors:
            raise ValueError("Variant conversions cannot exceed variant visitors.")
        return self


class ABTestResponse(BaseModel):
    experiment_name: str
    control_visitors: int
    control_conversions: int
    variant_visitors: int
    variant_conversions: int
    control_rate_pct: float
    variant_rate_pct: float
    absolute_improvement_pct: float
    relative_uplift_pct: float
    confidence_interval_pct: List[float]
    p_value: float
    z_score: float
    fisher_exact_p_value: Optional[float]
    is_statistically_significant: bool
    confidence_level_pct: float
    statistical_power_pct: float
    estimated_sample_size_per_variant: int
    total_required_sample_size: int
    sample_adequacy_pct: float
    small_sample_warning: bool
    warnings: List[str]
    statistical_interpretation: str
    business_significance_note: str
