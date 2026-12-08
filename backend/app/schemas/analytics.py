from pydantic import BaseModel


class AnalyticsResponse(BaseModel):
    total_revenue: float
    total_cost: float
    total_profit: float
    profit_margin: float
    top_product: str | None
    top_region: str | None


class KpiMetric(BaseModel):
    available: bool
    value: float | int | None = None
    source_column: str | None = None
    valid_rows: int = 0


class DashboardKpis(BaseModel):
    total_revenue: KpiMetric
    total_cost: KpiMetric
    total_profit: KpiMetric
    profit_margin: KpiMetric
    total_units_sold: KpiMetric
    avg_customer_rating: KpiMetric
    num_companies: KpiMetric
    num_regions: KpiMetric
    num_product_categories: KpiMetric


class TrendPoint(BaseModel):
    period: str
    revenue: float
    cost: float | None = None
    profit: float | None = None


class CategoryBreakdownItem(BaseModel):
    name: str
    revenue: float
    cost: float | None = None
    profit: float | None = None


class CostVsRevenueItem(BaseModel):
    label: str
    revenue: float
    cost: float
    profit: float


class CostVsRevenueChart(BaseModel):
    available: bool
    mode: str | None = None
    items: list[CostVsRevenueItem] = []


class CompanyPerformanceItem(BaseModel):
    name: str
    revenue: float
    cost: float | None = None
    profit: float | None = None
    units_sold: float | None = None


class DashboardCharts(BaseModel):
    revenue_trend: list[TrendPoint] = []
    revenue_trend_available: bool = False
    revenue_trend_granularity: str | None = None
    revenue_by_region: list[CategoryBreakdownItem] = []
    revenue_by_region_available: bool = False
    revenue_by_category: list[CategoryBreakdownItem] = []
    revenue_by_category_available: bool = False
    cost_vs_revenue: CostVsRevenueChart
    top_companies: list[CompanyPerformanceItem] = []
    top_companies_available: bool = False


class SimulatorContext(BaseModel):
    available: bool = False
    products: list[str] = []
    categories: list[str] = []
    regions: list[str] = []
    avg_cost: float | None = None
    avg_price: float | None = None
    latest_month: str | None = None


class DashboardAnalyticsResponse(BaseModel):
    has_dataset: bool
    dataset_id: str | None = None
    filename: str | None = None
    rows: int = 0
    columns: int = 0
    completeness: float = 0.0
    has_any_business_metrics: bool = False
    available_columns: list[str] = []
    detected_columns: dict[str, str | None] = {}
    missing_expected_columns: list[str] = []
    kpis: DashboardKpis | None = None
    charts: DashboardCharts | None = None
    simulator_context: SimulatorContext | None = None