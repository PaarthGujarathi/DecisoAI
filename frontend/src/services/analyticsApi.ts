export interface KpiMetric {
  available: boolean;
  value: number | null;
  source_column: string | null;
  valid_rows: number;
}

export interface DashboardKpis {
  total_revenue: KpiMetric;
  total_cost: KpiMetric;
  total_profit: KpiMetric;
  profit_margin: KpiMetric;
  total_units_sold: KpiMetric;
  avg_customer_rating: KpiMetric;
  num_companies: KpiMetric;
  num_regions: KpiMetric;
  num_product_categories: KpiMetric;
}

export interface TrendPoint {
  period: string;
  revenue: number;
  cost: number | null;
  profit: number | null;
}

export interface CategoryBreakdownItem {
  name: string;
  revenue: number;
  cost: number | null;
  profit: number | null;
}

export interface CostVsRevenueItem {
  label: string;
  revenue: number;
  cost: number;
  profit: number;
}

export interface CostVsRevenueChart {
  available: boolean;
  mode: string | null;
  items: CostVsRevenueItem[];
}

export interface CompanyPerformanceItem {
  name: string;
  revenue: number;
  cost: number | null;
  profit: number | null;
  units_sold: number | null;
}

export interface DashboardCharts {
  revenue_trend: TrendPoint[];
  revenue_trend_available: boolean;
  revenue_trend_granularity: string | null;
  revenue_by_region: CategoryBreakdownItem[];
  revenue_by_region_available: boolean;
  revenue_by_category: CategoryBreakdownItem[];
  revenue_by_category_available: boolean;
  cost_vs_revenue: CostVsRevenueChart;
  top_companies: CompanyPerformanceItem[];
  top_companies_available: boolean;
}

export interface SimulatorContext {
  available: boolean;
  products: string[];
  categories: string[];
  regions: string[];
  avg_cost: number | null;
  avg_price: number | null;
  latest_month: string | null;
}

export interface DashboardAnalyticsResponse {
  has_dataset: boolean;
  dataset_id: string | null;
  filename: string | null;
  rows: number;
  columns: number;
  completeness: number;
  has_any_business_metrics: boolean;
  available_columns: string[];
  detected_columns: Record<string, string | null>;
  missing_expected_columns: string[];
  kpis: DashboardKpis | null;
  charts: DashboardCharts | null;
  simulator_context?: SimulatorContext | null;
}

const API_BASE_URL = "http://localhost:8000";

export async function fetchDashboardAnalytics(): Promise<DashboardAnalyticsResponse> {
  const response = await fetch(`${API_BASE_URL}/analytics/dashboard`);
  if (!response.ok) {
    let errorMessage = `Failed to load dashboard analytics (${response.status})`;
    try {
      const errorData = await response.json();
      if (errorData && typeof errorData.detail === "string") {
        errorMessage = errorData.detail;
      }
    } catch {
      // ignore parse failure
    }
    throw new Error(errorMessage);
  }
  return response.json();
}
