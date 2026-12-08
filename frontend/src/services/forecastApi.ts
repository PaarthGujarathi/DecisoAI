const API_URL = "http://127.0.0.1:8000";

export type FrequencyType = "daily" | "weekly" | "monthly" | "yearly";
export type HorizonType = "3m" | "6m" | "1y" | "2y" | "3y" | "5y";
export type AggregationType = "auto" | "sum" | "mean";
export type MissingStrategyType = "auto" | "zero" | "interpolate";

export interface ForecastFilter {
  column: string;
  values: string[];
}

export interface ForecastDateColumnOption {
  column: string;
  label: string;
  role?: string | null;
  min_date?: string | null;
  max_date?: string | null;
  valid_count: number;
  period_counts: Record<string, number>;
}

export interface ForecastTargetOption {
  column: string;
  label: string;
  role?: string | null;
  recommended: boolean;
  default_aggregation: "sum" | "mean";
  non_null_count: number;
}

export interface ForecastDimensionOption {
  column: string;
  label: string;
  role?: string | null;
  unique_count: number;
  sample_values: string[];
}

export interface FrequencyOption {
  value: FrequencyType;
  label: string;
  available_periods: number;
  min_required_periods: number;
  eligible: boolean;
  reason?: string | null;
}

export interface HorizonOption {
  value: HorizonType;
  label: string;
  months: number;
}

export interface ForecastConfigResponse {
  dataset_id: string;
  filename: string;
  dataset_version: string;
  row_count: number;
  date_columns: ForecastDateColumnOption[];
  target_columns: ForecastTargetOption[];
  dimension_columns: ForecastDimensionOption[];
  frequencies: FrequencyOption[];
  horizons: HorizonOption[];
  defaults: {
    date_column?: string | null;
    target_column?: string;
    frequency?: FrequencyType;
    horizon?: HorizonType;
  };
}

export interface FilterValueItem {
  value: string;
  count: number;
}

export interface FilterValuesResponse {
  dimension: string;
  matching_rows: number;
  values: FilterValueItem[];
}

export interface ForecastRunRequest {
  dataset_id?: string | null;
  date_column?: string | null;
  target_column: string;
  frequency: FrequencyType;
  horizon: HorizonType;
  group_by?: string | null;
  group_value?: string | null;
  filters: ForecastFilter[];
  aggregation: AggregationType;
  missing_strategy: MissingStrategyType;
  include_xgboost: boolean;
  force_retrain: boolean;
  include_ai_insights: boolean;
}

export interface TimeSeriesDataQuality {
  total_dataset_rows: number;
  filtered_rows: number;
  valid_dated_rows: number;
  date_min: string;
  date_max: string;
  observed_periods: number;
  total_periods: number;
  missing_periods: number;
  missing_ratio: number;
  missing_sample_dates: string[];
  aggregation_used: "sum" | "mean";
  missing_strategy_used: "zero" | "interpolate";
  warnings: string[];
}

export interface HistoricalPoint {
  period: string;
  label: string;
  actual: number;
  is_imputed: boolean;
}

export interface ForecastPoint {
  period: string;
  label: string;
  predicted: number;
  lower_80: number;
  upper_80: number;
  lower_95: number;
  upper_95: number;
  best_case: number;
  expected_case: number;
  worst_case: number;
}

export interface ModelEvaluationMetric {
  model_key: string;
  model_name: string;
  status: "trained" | "skipped" | "failed";
  reason?: string | null;
  mae?: number | null;
  rmse?: number | null;
  mape?: number | null;
  smape?: number | null;
  holdout_points: number;
  rolling_folds: number;
  is_champion: boolean;
  training_time_ms: number;
}

export interface MonthlySummaryRow {
  month: string;
  predicted: number;
  lower_95: number;
  upper_95: number;
  best_case: number;
  worst_case: number;
  change_vs_prev_pct?: number | null;
}

export interface YearlySummaryRow {
  year: number;
  periods_count: number;
  total_predicted: number;
  avg_period_predicted: number;
  best_case_total: number;
  worst_case_total: number;
  yoy_growth_pct?: number | null;
}

export interface SegmentShareItem {
  segment: string;
  rows: number;
  total_value: number;
  share_pct: number;
}

export interface ForecastKPIs {
  historical_total: number;
  historical_avg: number;
  last_actual_value: number;
  last_actual_period: string;
  projected_total: number;
  projected_avg: number;
  projected_end_value: number;
  projected_growth_pct: number;
  best_case_total: number;
  worst_case_total: number;
  best_model_name: string;
  best_model_rmse?: number | null;
  best_model_smape?: number | null;
}

export interface ForecastAIInsights {
  executive_summary: string;
  trend_analysis: string;
  seasonal_patterns: string;
  opportunities: string[];
  risks: string[];
  recommendations: string[];
  confidence_note: string;
  generated_by: "gemini" | "analytical_fallback";
}

export interface ForecastResultResponse {
  forecast_id: string;
  dataset_id: string;
  dataset_name: string;
  dataset_version: string;
  created_at: string;
  cached: boolean;
  config: ForecastRunRequest;
  steps_ahead: number;
  data_quality: TimeSeriesDataQuality;
  kpis: ForecastKPIs;
  historical: HistoricalPoint[];
  forecast: ForecastPoint[];
  models: ModelEvaluationMetric[];
  monthly_summary: MonthlySummaryRow[];
  yearly_summary: YearlySummaryRow[];
  segment_breakdown: SegmentShareItem[];
  ai_insights?: ForecastAIInsights | null;
}

export interface ForecastHistoryItem {
  forecast_id: string;
  dataset_id: string;
  dataset_name: string;
  dataset_version: string;
  created_at: string;
  target_column: string;
  frequency: FrequencyType;
  horizon: HorizonType;
  filters: ForecastFilter[];
  group_by?: string | null;
  group_value?: string | null;
  best_model_name: string;
  projected_total: number;
  projected_growth_pct: number;
  best_model_smape?: number | null;
}

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const err = await response.json();
    if (err?.detail?.message) return String(err.detail.message);
    if (typeof err?.detail === "string") return err.detail;
  } catch {
    // ignore parse failure
  }
  return fallback;
}

export async function fetchForecastConfig(datasetId?: string): Promise<ForecastConfigResponse> {
  const qs = datasetId ? `?dataset_id=${encodeURIComponent(datasetId)}` : "";
  const response = await fetch(`${API_URL}/forecast/config${qs}`);
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, "Unable to inspect dataset columns for forecasting."));
  }
  return response.json();
}

export async function fetchFilterValues(
  dimension: string,
  filters: ForecastFilter[],
  datasetId?: string | null
): Promise<FilterValuesResponse> {
  const response = await fetch(`${API_URL}/forecast/filter-values`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      dataset_id: datasetId ?? null,
      dimension,
      filters,
    }),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, "Unable to fetch filter values."));
  }
  return response.json();
}

export async function runCustomForecast(payload: ForecastRunRequest): Promise<ForecastResultResponse> {
  const response = await fetch(`${API_URL}/forecast/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, "Forecast generation failed."));
  }
  return response.json();
}

export async function fetchForecastHistory(datasetId?: string | null): Promise<ForecastHistoryItem[]> {
  const qs = datasetId ? `?dataset_id=${encodeURIComponent(datasetId)}` : "";
  const response = await fetch(`${API_URL}/forecast/history${qs}`);
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, "Unable to load forecast history."));
  }
  return response.json();
}

export async function fetchForecastById(forecastId: string): Promise<ForecastResultResponse> {
  const response = await fetch(`${API_URL}/forecast/${encodeURIComponent(forecastId)}`);
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, "Saved forecast not found."));
  }
  return response.json();
}

export async function deleteForecastById(forecastId: string): Promise<void> {
  const response = await fetch(`${API_URL}/forecast/${encodeURIComponent(forecastId)}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, "Unable to delete saved forecast."));
  }
}

export async function refreshForecastInsights(forecastId: string): Promise<ForecastResultResponse> {
  const response = await fetch(`${API_URL}/forecast/${encodeURIComponent(forecastId)}/insights`, {
    method: "POST",
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, "Unable to refresh AI insights."));
  }
  return response.json();
}

export function getForecastExportUrl(forecastId: string, format: "csv" | "pdf"): string {
  return `${API_URL}/forecast/${encodeURIComponent(forecastId)}/export?format=${format}`;
}
