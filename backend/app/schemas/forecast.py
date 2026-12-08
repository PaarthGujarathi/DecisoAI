"""Pydantic schemas for the Custom Forecast Builder & ML Forecasting Engine."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


FrequencyType = Literal["daily", "weekly", "monthly", "yearly"]
HorizonType = Literal["3m", "6m", "1y", "2y", "3y", "5y"]
AggregationType = Literal["auto", "sum", "mean"]
MissingStrategyType = Literal["auto", "zero", "interpolate"]


class ForecastFilter(BaseModel):
    column: str = Field(..., min_length=1)
    values: list[str] = Field(default_factory=list)


class ForecastDateColumnOption(BaseModel):
    column: str
    label: str
    role: str | None = None
    min_date: str | None = None
    max_date: str | None = None
    valid_count: int = 0
    period_counts: dict[str, int] = Field(default_factory=dict)


class ForecastTargetOption(BaseModel):
    column: str
    label: str
    role: str | None = None
    recommended: bool = False
    default_aggregation: Literal["sum", "mean"] = "sum"
    non_null_count: int = 0


class ForecastDimensionOption(BaseModel):
    column: str
    label: str
    role: str | None = None
    unique_count: int = 0
    sample_values: list[str] = Field(default_factory=list)


class FrequencyOption(BaseModel):
    value: FrequencyType
    label: str
    available_periods: int = 0
    min_required_periods: int
    eligible: bool = False
    reason: str | None = None


class HorizonOption(BaseModel):
    value: HorizonType
    label: str
    months: int


class ForecastConfigResponse(BaseModel):
    dataset_id: str
    filename: str
    dataset_version: str
    row_count: int
    date_columns: list[ForecastDateColumnOption]
    target_columns: list[ForecastTargetOption]
    dimension_columns: list[ForecastDimensionOption]
    frequencies: list[FrequencyOption]
    horizons: list[HorizonOption]
    defaults: dict[str, Any] = Field(default_factory=dict)


class FilterValuesRequest(BaseModel):
    dataset_id: str | None = None
    dimension: str = Field(..., min_length=1)
    filters: list[ForecastFilter] = Field(default_factory=list)


class FilterValueItem(BaseModel):
    value: str
    count: int


class FilterValuesResponse(BaseModel):
    dimension: str
    matching_rows: int
    values: list[FilterValueItem]


class ForecastRunRequest(BaseModel):
    dataset_id: str | None = None
    date_column: str | None = None
    target_column: str = Field(..., min_length=1)
    frequency: FrequencyType = "monthly"
    horizon: HorizonType = "1y"
    group_by: str | None = None
    group_value: str | None = None
    filters: list[ForecastFilter] = Field(default_factory=list)
    aggregation: AggregationType = "auto"
    missing_strategy: MissingStrategyType = "auto"
    include_xgboost: bool = True
    force_retrain: bool = False
    include_ai_insights: bool = True


class TimeSeriesDataQuality(BaseModel):
    total_dataset_rows: int
    filtered_rows: int
    valid_dated_rows: int
    date_min: str
    date_max: str
    observed_periods: int
    total_periods: int
    missing_periods: int
    missing_ratio: float
    missing_sample_dates: list[str] = Field(default_factory=list)
    aggregation_used: Literal["sum", "mean"]
    missing_strategy_used: Literal["zero", "interpolate"]
    warnings: list[str] = Field(default_factory=list)


class HistoricalPoint(BaseModel):
    period: str
    label: str
    actual: float
    is_imputed: bool = False


class ForecastPoint(BaseModel):
    period: str
    label: str
    predicted: float
    lower_80: float
    upper_80: float
    lower_95: float
    upper_95: float
    best_case: float
    expected_case: float
    worst_case: float


class ModelEvaluationMetric(BaseModel):
    model_key: str
    model_name: str
    status: Literal["trained", "skipped", "failed"]
    reason: str | None = None
    mae: float | None = None
    rmse: float | None = None
    mape: float | None = None
    smape: float | None = None
    holdout_points: int = 0
    rolling_folds: int = 0
    is_champion: bool = False
    training_time_ms: int = 0


class MonthlySummaryRow(BaseModel):
    month: str
    predicted: float
    lower_95: float
    upper_95: float
    best_case: float
    worst_case: float
    change_vs_prev_pct: float | None = None


class YearlySummaryRow(BaseModel):
    year: int
    periods_count: int
    total_predicted: float
    avg_period_predicted: float
    best_case_total: float
    worst_case_total: float
    yoy_growth_pct: float | None = None


class SegmentShareItem(BaseModel):
    segment: str
    rows: int
    total_value: float
    share_pct: float


class ForecastKPIs(BaseModel):
    historical_total: float
    historical_avg: float
    last_actual_value: float
    last_actual_period: str
    projected_total: float
    projected_avg: float
    projected_end_value: float
    projected_growth_pct: float
    best_case_total: float
    worst_case_total: float
    best_model_name: str
    best_model_rmse: float | None = None
    best_model_smape: float | None = None


class ForecastAIInsights(BaseModel):
    executive_summary: str
    trend_analysis: str
    seasonal_patterns: str
    opportunities: list[str] = Field(default_factory=list)
    risks: list[str] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)
    confidence_note: str
    generated_by: Literal["gemini", "analytical_fallback"] = "analytical_fallback"


class ForecastResultResponse(BaseModel):
    forecast_id: str
    dataset_id: str
    dataset_name: str
    dataset_version: str
    created_at: str
    cached: bool = False
    config: ForecastRunRequest
    steps_ahead: int
    data_quality: TimeSeriesDataQuality
    kpis: ForecastKPIs
    historical: list[HistoricalPoint]
    forecast: list[ForecastPoint]
    models: list[ModelEvaluationMetric]
    monthly_summary: list[MonthlySummaryRow]
    yearly_summary: list[YearlySummaryRow]
    segment_breakdown: list[SegmentShareItem] = Field(default_factory=list)
    ai_insights: ForecastAIInsights | None = None


class ForecastHistoryItem(BaseModel):
    forecast_id: str
    dataset_id: str
    dataset_name: str
    dataset_version: str
    created_at: str
    target_column: str
    frequency: FrequencyType
    horizon: HorizonType
    filters: list[ForecastFilter] = Field(default_factory=list)
    group_by: str | None = None
    group_value: str | None = None
    best_model_name: str
    projected_total: float
    projected_growth_pct: float
    best_model_smape: float | None = None
