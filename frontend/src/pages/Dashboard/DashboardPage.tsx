import { Link } from "react-router-dom";
import type { EChartsOption } from "echarts-for-react";
import { motion } from "framer-motion";
import {
  IndianRupee,
  Wallet,
  TrendingUp,
  TrendingDown,
  Package,
  Star,
  Building2,
  MapPin,
  Layers,
  Upload,
  Database,
  RefreshCw,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  ArrowUpRight,
  ShieldCheck,
} from "lucide-react";
import { useDataset } from "../../hooks/useDataset";
import { useTheme } from "../../hooks/useTheme";
import DarkChartCard from "../../components/charts/DarkChartCard";
import { GlassBadge, GlassCard, GlassSkeleton } from "../../components/ui/GlassPrimitives";
import { AnimatedNumber, MiniSparkline } from "../../components/ui/AtelierMetrics";
import { staggerContainer, staggerItem, smoothEase } from "../../config/motion";

function formatINR(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1e7) {
    return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
  }
  if (abs >= 1e5) {
    return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
  }
  return `${sign}₹${abs.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function formatAxisNumber(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1e7) return `${sign}${(abs / 1e7).toFixed(1)}Cr`;
  if (abs >= 1e5) return `${sign}${(abs / 1e5).toFixed(1)}L`;
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(1)}K`;
  return `${value}`;
}

function computePeriodChange(series: number[]): number | null {
  if (series.length < 2) return null;
  const prev = series[series.length - 2];
  const curr = series[series.length - 1];
  if (!Number.isFinite(prev) || !Number.isFinite(curr) || prev === 0) return null;
  return ((curr - prev) / Math.abs(prev)) * 100;
}

interface ActionableInsight {
  id: string;
  tag: string;
  tone: "cobalt" | "tangerine" | "neutral";
  title: string;
  summary: string;
  actionLabel: string;
  actionTo: string;
}

function DashboardPage() {
  const {
    activeDataset,
    dashboardData,
    isHydrating,
    isLoadingDashboard,
    dashboardError,
    refreshDashboard,
  } = useDataset();
  const { isDark } = useTheme();

  const chartPalette = isDark
    ? ["#315CFF", "#F28C6B", "#6B8CFF", "#87939A", "#F4F2ED", "#4D73FF", "#F5A68C", "#A4B0B7"]
    : ["#315CFF", "#172A3A", "#F28C6B", "#6B8CFF", "#87939A", "#2C4D69", "#E67956", "#B6C0C5"];

  const axisLineColor = isDark ? "rgba(255, 255, 255, 0.14)" : "rgba(23, 42, 58, 0.14)";
  const splitLineColor = isDark ? "rgba(255, 255, 255, 0.07)" : "rgba(23, 42, 58, 0.07)";
  const axisLabelColor = isDark ? "#B9C3CA" : "#536471";
  const legendTextColor = isDark ? "#F4F2ED" : "#172A3A";

  const chartTooltip = {
    backgroundColor: isDark ? "#172A3A" : "#FFFFFF",
    borderColor: isDark ? "rgba(255, 255, 255, 0.14)" : "rgba(23, 42, 58, 0.12)",
    borderWidth: 1,
    textStyle: { color: isDark ? "#FFFFFF" : "#172A3A", fontSize: 12 },
    extraCssText:
      "border-radius: 10px; box-shadow: 0 10px 26px rgba(23, 42, 58, 0.14);",
  };

  if (isHydrating || (activeDataset && isLoadingDashboard && !dashboardData)) {
    return (
      <div className="space-y-6">
        <GlassSkeleton className="h-12 w-full" />
        <div className="grid gap-5 lg:grid-cols-12">
          <GlassSkeleton className="h-44 lg:col-span-5" />
          <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7">
            <GlassSkeleton className="h-44" />
            <GlassSkeleton className="h-44" />
            <GlassSkeleton className="h-44" />
          </div>
        </div>
        <GlassSkeleton className="h-20 w-full" />
        <div className="grid gap-6 lg:grid-cols-12">
          <GlassSkeleton className="h-96 lg:col-span-7" />
          <GlassSkeleton className="h-96 lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (!activeDataset && (!dashboardData || !dashboardData.has_dataset)) {
    return (
      <GlassCard glowTop className="flex min-h-[440px] flex-col items-center justify-center p-10 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#172A3A] text-[#FFFFFF] dark:bg-[#315CFF]">
          <Upload size={24} />
        </div>
        <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-[#172A3A] dark:text-[#FFFFFF]">
          No Dataset Uploaded Yet
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[#536471] dark:text-[#B9C3CA]">
          Upload a CSV business dataset on the Upload page to unlock dynamic financial KPIs,
          sparkline trends, regional breakdowns, and actionable AI recommendations.
        </p>
        <Link
          to="/app/upload"
          className="btn-cobalt mt-6 inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold"
        >
          <Upload size={16} />
          <span>Go to Upload Page</span>
          <ArrowRight size={16} />
        </Link>
      </GlassCard>
    );
  }

  if (dashboardError) {
    return (
      <GlassCard className="border-[#F28C6B]/60 bg-[#FFF8F5] p-8 text-[#172A3A] dark:border-[#F28C6B]/40 dark:bg-[#2A191B] dark:text-[#FFFFFF]">
        <div className="flex items-start gap-3">
          <AlertTriangle size={22} className="mt-0.5 shrink-0 text-[#C95C3A] dark:text-[#F28C6B]" />
          <div className="flex-1">
            <h2 className="text-lg font-bold">Unable to Load Dashboard Analytics</h2>
            <p className="mt-1 text-sm text-[#536471] dark:text-[#B9C3CA]">{dashboardError}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                onClick={refreshDashboard}
                className="btn-cobalt inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold"
              >
                <RefreshCw size={14} />
                <span>Retry</span>
              </button>
              <Link
                to="/app/upload"
                className="btn-glass-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold"
              >
                <span>View Uploaded Dataset</span>
              </Link>
            </div>
          </div>
        </div>
      </GlassCard>
    );
  }

  const kpis = dashboardData?.kpis;
  const charts = dashboardData?.charts;

  // Real trend series extracted directly from revenue_trend
  const revenueSeries = charts?.revenue_trend_available
    ? charts.revenue_trend.map((t) => t.revenue)
    : [];
  const costSeries = charts?.revenue_trend_available
    ? charts.revenue_trend
        .map((t) => t.cost)
        .filter((v): v is number => v !== null && Number.isFinite(v))
    : [];
  const profitSeries = charts?.revenue_trend_available
    ? charts.revenue_trend
        .map((t) => t.profit)
        .filter((v): v is number => v !== null && Number.isFinite(v))
    : [];

  const revenueDeltaPct = computePeriodChange(revenueSeries);
  const costDeltaPct = computePeriodChange(costSeries);
  const profitDeltaPct = computePeriodChange(profitSeries);

  const totalRevVal =
    kpis?.total_revenue.available && kpis.total_revenue.value !== null
      ? kpis.total_revenue.value
      : null;
  const totalCostVal =
    kpis?.total_cost.available && kpis.total_cost.value !== null
      ? kpis.total_cost.value
      : null;
  const totalProfitVal =
    kpis?.total_profit.available && kpis.total_profit.value !== null
      ? kpis.total_profit.value
      : null;
  const totalUnitsVal =
    kpis?.total_units_sold.available && kpis.total_units_sold.value !== null
      ? kpis.total_units_sold.value
      : null;
  const profitMarginVal =
    kpis?.profit_margin.available && kpis.profit_margin.value !== null
      ? kpis.profit_margin.value
      : null;

  const secondaryStripItems = [
    {
      key: "avg_customer_rating",
      label: "Avg Customer Rating",
      value:
        kpis?.avg_customer_rating.available && kpis.avg_customer_rating.value !== null
          ? `${kpis.avg_customer_rating.value.toFixed(2)} / 5`
          : "Unavailable",
      meta: kpis?.avg_customer_rating.available
        ? `${kpis.avg_customer_rating.valid_rows.toLocaleString()} rated rows`
        : "Requires customer_rating",
      available: Boolean(kpis?.avg_customer_rating.available && kpis.avg_customer_rating.value !== null),
      icon: Star,
      highlight: true,
    },
    {
      key: "num_companies",
      label: "Companies",
      value:
        kpis?.num_companies.available && kpis.num_companies.value !== null
          ? kpis.num_companies.value.toLocaleString()
          : "Unavailable",
      meta: kpis?.num_companies.source_column
        ? `Column: ${kpis.num_companies.source_column}`
        : "Requires company",
      available: Boolean(kpis?.num_companies.available && kpis.num_companies.value !== null),
      icon: Building2,
      highlight: false,
    },
    {
      key: "num_regions",
      label: "Regions",
      value:
        kpis?.num_regions.available && kpis.num_regions.value !== null
          ? kpis.num_regions.value.toLocaleString()
          : "Unavailable",
      meta: kpis?.num_regions.source_column
        ? `Column: ${kpis.num_regions.source_column}`
        : "Requires region",
      available: Boolean(kpis?.num_regions.available && kpis.num_regions.value !== null),
      icon: MapPin,
      highlight: false,
    },
    {
      key: "num_product_categories",
      label: "Product Categories",
      value:
        kpis?.num_product_categories.available &&
        kpis.num_product_categories.value !== null
          ? kpis.num_product_categories.value.toLocaleString()
          : "Unavailable",
      meta: kpis?.num_product_categories.source_column
        ? `Column: ${kpis.num_product_categories.source_column}`
        : "Requires product_category",
      available: Boolean(
        kpis?.num_product_categories.available &&
          kpis.num_product_categories.value !== null
      ),
      icon: Layers,
      highlight: false,
    },
  ];

  // Dynamic AI Business Insights derived from real dataset analytics
  const actionableInsights: ActionableInsight[] = [];

  if (revenueDeltaPct !== null) {
    const isUp = revenueDeltaPct >= 0;
    const latestPeriod = charts?.revenue_trend[charts.revenue_trend.length - 1]?.period;
    const prevPeriod = charts?.revenue_trend[charts.revenue_trend.length - 2]?.period;
    actionableInsights.push({
      id: "rev-momentum",
      tag: isUp ? "Growth Signal" : "Attention Needed",
      tone: isUp ? "cobalt" : "tangerine",
      title: `Revenue ${isUp ? "rose" : "declined"} ${Math.abs(revenueDeltaPct).toFixed(1)}% in latest period`,
      summary: `Comparing ${latestPeriod} against ${prevPeriod}. Test price or volume adjustments in the What-If Simulator to model next-period upside.`,
      actionLabel: "Simulate Scenario",
      actionTo: "/app/decision/what-if",
    });
  }

  if (profitMarginVal !== null && totalProfitVal !== null) {
    const healthy = profitMarginVal >= 20;
    actionableInsights.push({
      id: "margin-health",
      tag: healthy ? "Margin Strength" : "Margin Optimization",
      tone: healthy ? "cobalt" : "tangerine",
      title: `Operating Profit Margin at ${profitMarginVal.toFixed(1)}%`,
      summary: healthy
        ? `Net profit stands at ${formatINR(totalProfitVal)}. Evaluate reinvestment scenarios or pricing sensitivity with AI guidance.`
        : `Net profit is ${formatINR(totalProfitVal)}. Inspect high-cost segments and run cost/price trade-off simulations.`,
      actionLabel: "Open AI Insights",
      actionTo: "/app/ai-insights",
    });
  }

  if (charts?.revenue_by_region?.[0] && totalRevVal && totalRevVal > 0) {
    const topRegion = charts.revenue_by_region[0];
    const sharePct = (topRegion.revenue / totalRevVal) * 100;
    actionableInsights.push({
      id: "region-concentration",
      tag: "Segment Leader",
      tone: "neutral",
      title: `${topRegion.name} drives ${sharePct.toFixed(1)}% of total revenue`,
      summary: `${topRegion.name} leads regional revenue at ${formatINR(topRegion.revenue)}. Compare secondary regions in Analytics or optimize regional pricing.`,
      actionLabel: "Explore Analytics",
      actionTo: "/app/analytics",
    });
  } else if (charts?.revenue_by_category?.[0] && totalRevVal && totalRevVal > 0) {
    const topCat = charts.revenue_by_category[0];
    const sharePct = (topCat.revenue / totalRevVal) * 100;
    actionableInsights.push({
      id: "category-concentration",
      tag: "Category Leader",
      tone: "neutral",
      title: `${topCat.name} accounts for ${sharePct.toFixed(1)}% of revenue`,
      summary: `${topCat.name} generates ${formatINR(topCat.revenue)}. Ask Strategic AI Advisor how to expand complementary lines.`,
      actionLabel: "Ask AI Advisor",
      actionTo: "/app/ai-insights",
    });
  }

  if (activeDataset?.quality_report) {
    const qr = activeDataset.quality_report;
    const issueCount = qr.issues.length;
    actionableInsights.push({
      id: "quality-readiness",
      tag: qr.severity === "Good" ? "Data Verified" : "Data Hygiene",
      tone: qr.severity === "Good" ? "cobalt" : "tangerine",
      title: `Dataset Quality Score: ${qr.overall_score.toFixed(0)}/100 (${qr.severity})`,
      summary:
        issueCount > 0
          ? `${issueCount} quality check${issueCount === 1 ? "" : "s"} flagged in ${activeDataset.filename}. Preview non-destructive cleaning fixes before executive reporting.`
          : `All ${activeDataset.rows.toLocaleString()} rows passed structural checks with ${activeDataset.quality.completeness.toFixed(1)}% completeness.`,
      actionLabel: issueCount > 0 ? "Review Cleaning" : "Inspect Schema",
      actionTo: "/app/upload",
    });
  }

  // Chart 1: Revenue Trends Over Time
  const revenueTrendOption: EChartsOption | undefined =
    charts?.revenue_trend_available
      ? {
          backgroundColor: "transparent",
          tooltip: {
            trigger: "axis",
            ...chartTooltip,
          },
          grid: { left: 56, right: 20, top: 24, bottom: 32 },
          xAxis: {
            type: "category",
            data: charts.revenue_trend.map((d) => d.period),
            axisLine: { lineStyle: { color: axisLineColor } },
            axisLabel: { color: axisLabelColor, fontSize: 11 },
          },
          yAxis: {
            type: "value",
            splitLine: { lineStyle: { color: splitLineColor, type: "dashed" } },
            axisLabel: {
              color: axisLabelColor,
              fontSize: 11,
              formatter: (val: number) => `₹${formatAxisNumber(val)}`,
            },
          },
          series: [
            {
              name: "Revenue",
              type: "line",
              smooth: 0.32,
              symbol: "circle",
              symbolSize: 6,
              data: charts.revenue_trend.map((d) => d.revenue),
              itemStyle: { color: "#315CFF" },
              lineStyle: { width: 3, color: "#315CFF" },
              areaStyle: {
                color: {
                  type: "linear",
                  x: 0,
                  y: 0,
                  x2: 0,
                  y2: 1,
                  colorStops: [
                    { offset: 0, color: isDark ? "rgba(49, 92, 255, 0.28)" : "rgba(49, 92, 255, 0.16)" },
                    { offset: 1, color: "rgba(49, 92, 255, 0.0)" },
                  ],
                },
              },
            },
          ],
        }
      : undefined;

  // Chart 2: Cost vs Revenue
  const costVsRev = charts?.cost_vs_revenue;
  const costVsRevenueOption: EChartsOption | undefined =
    costVsRev?.available && costVsRev.items.length > 0
      ? {
          backgroundColor: "transparent",
          tooltip: {
            trigger: "axis",
            axisPointer: { type: "shadow" },
            ...chartTooltip,
          },
          legend: {
            top: 0,
            right: 0,
            textStyle: { color: legendTextColor, fontSize: 11 },
          },
          grid: { left: 56, right: 16, top: 38, bottom: 40 },
          xAxis: {
            type: "category",
            data: costVsRev.items.map((item) => item.label),
            axisLine: { lineStyle: { color: axisLineColor } },
            axisLabel: {
              color: axisLabelColor,
              fontSize: 11,
              rotate: costVsRev.items.length > 6 ? 25 : 0,
            },
          },
          yAxis: {
            type: "value",
            splitLine: { lineStyle: { color: splitLineColor, type: "dashed" } },
            axisLabel: {
              color: axisLabelColor,
              fontSize: 11,
              formatter: (val: number) => `₹${formatAxisNumber(val)}`,
            },
          },
          series: [
            {
              name: "Revenue",
              type: "bar",
              barMaxWidth: 22,
              data: costVsRev.items.map((item) => item.revenue),
              itemStyle: { color: "#315CFF", borderRadius: [4, 4, 0, 0] },
            },
            {
              name: "Cost",
              type: "bar",
              barMaxWidth: 22,
              data: costVsRev.items.map((item) => item.cost),
              itemStyle: { color: "#F28C6B", borderRadius: [4, 4, 0, 0] },
            },
          ],
        }
      : undefined;

  // Chart 3: Revenue by Region
  const revenueByRegionOption: EChartsOption | undefined =
    charts?.revenue_by_region_available
      ? {
          backgroundColor: "transparent",
          tooltip: {
            trigger: "axis",
            axisPointer: { type: "shadow" },
            ...chartTooltip,
          },
          grid: { left: 56, right: 20, top: 24, bottom: 38 },
          xAxis: {
            type: "category",
            data: charts.revenue_by_region.map((r) => r.name),
            axisLine: { lineStyle: { color: axisLineColor } },
            axisLabel: {
              color: axisLabelColor,
              fontSize: 11,
              rotate: charts.revenue_by_region.length > 6 ? 20 : 0,
            },
          },
          yAxis: {
            type: "value",
            splitLine: { lineStyle: { color: splitLineColor, type: "dashed" } },
            axisLabel: {
              color: axisLabelColor,
              fontSize: 11,
              formatter: (val: number) => `₹${formatAxisNumber(val)}`,
            },
          },
          series: [
            {
              name: "Revenue",
              type: "bar",
              barMaxWidth: 42,
              data: charts.revenue_by_region.map((r, idx) => ({
                value: r.revenue,
                itemStyle: {
                  color: chartPalette[idx % chartPalette.length],
                  borderRadius: [4, 4, 0, 0],
                },
              })),
            },
          ],
        }
      : undefined;

  // Chart 4: Revenue by Product Category
  const revenueByCategoryOption: EChartsOption | undefined =
    charts?.revenue_by_category_available
      ? {
          backgroundColor: "transparent",
          tooltip: {
            trigger: "item",
            ...chartTooltip,
            formatter: "{b}: ₹{c} ({d}%)",
          },
          legend: {
            bottom: 0,
            textStyle: { color: legendTextColor, fontSize: 11 },
          },
          series: [
            {
              name: "Revenue by Category",
              type: "pie",
              radius: ["48%", "74%"],
              center: ["50%", "43%"],
              itemStyle: {
                borderRadius: 4,
                borderColor: isDark ? "#132331" : "#FFFFFF",
                borderWidth: 2,
              },
              label: {
                color: legendTextColor,
                fontSize: 11,
              },
              data: charts.revenue_by_category.map((cat, idx) => ({
                name: cat.name,
                value: cat.revenue,
                itemStyle: { color: chartPalette[idx % chartPalette.length] },
              })),
            },
          ],
        }
      : undefined;

  // Chart 5: Top-Performing Companies
  const topCompaniesSorted = charts?.top_companies
    ? [...charts.top_companies].reverse()
    : [];
  const topCompaniesOption: EChartsOption | undefined =
    charts?.top_companies_available
      ? {
          backgroundColor: "transparent",
          tooltip: {
            trigger: "axis",
            axisPointer: { type: "shadow" },
            ...chartTooltip,
          },
          grid: { left: 130, right: 24, top: 16, bottom: 28 },
          xAxis: {
            type: "value",
            splitLine: { lineStyle: { color: splitLineColor, type: "dashed" } },
            axisLabel: {
              color: axisLabelColor,
              fontSize: 11,
              formatter: (val: number) => `₹${formatAxisNumber(val)}`,
            },
          },
          yAxis: {
            type: "category",
            data: topCompaniesSorted.map((c) => c.name),
            axisLine: { lineStyle: { color: axisLineColor } },
            axisLabel: { color: legendTextColor, fontSize: 11 },
          },
          series: [
            {
              name: "Revenue",
              type: "bar",
              barMaxWidth: 24,
              data: topCompaniesSorted.map((c) => c.revenue),
              itemStyle: {
                color: "#315CFF",
                borderRadius: [0, 4, 4, 0],
              },
            },
          ],
        }
      : undefined;

  return (
    <div className="space-y-6 text-[#172A3A] dark:text-[#FFFFFF]">
      {/* 1. Compact Active Dataset Strip */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: smoothEase }}
        className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-2.5"
      >
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
            <span className="h-2 w-2 rounded-full bg-[#315CFF]" />
            <Database size={14} className="text-[#315CFF] dark:text-[#7896FF]" />
            <span className="truncate max-w-[240px]">
              {dashboardData?.filename || activeDataset?.filename}
            </span>
          </span>
          <span className="hidden h-3.5 w-px bg-[#172A3A]/12 dark:bg-white/15 sm:inline-block" />
          <span className="text-[11px] font-medium text-[#536471] dark:text-[#B9C3CA] tabular-nums">
            {(dashboardData?.rows ?? activeDataset?.rows ?? 0).toLocaleString()} rows &bull;{" "}
            {dashboardData?.columns ?? activeDataset?.columns ?? 0} cols &bull;{" "}
            {(dashboardData?.completeness ?? activeDataset?.quality.completeness ?? 0).toFixed(1)}% complete
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={refreshDashboard}
            disabled={isLoadingDashboard}
            className="btn-glass-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold disabled:opacity-50"
          >
            <RefreshCw
              size={12}
              className={isLoadingDashboard ? "animate-spin text-[#315CFF]" : ""}
            />
            <span>Refresh</span>
          </button>

          <Link
            to="/app/upload"
            className="btn-cobalt inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold"
          >
            <Upload size={12} />
            <span>Manage Dataset</span>
          </Link>
        </div>
      </motion.div>

      {/* Unavailable Columns / Non-business Schema Empty State */}
      {dashboardData && !dashboardData.has_any_business_metrics ? (
        <GlassCard className="border-[#F28C6B]/60 bg-[#FFF8F5] p-6 dark:border-[#F28C6B]/40 dark:bg-[#2A191B]">
          <div className="flex items-start gap-3">
            <AlertTriangle size={20} className="mt-0.5 shrink-0 text-[#C95C3A] dark:text-[#F28C6B]" />
            <div>
              <h3 className="text-base font-bold">
                No Compatible Business Metric Columns Detected
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#536471] dark:text-[#B9C3CA]">
                Your dataset was uploaded successfully, but none of the expected business
                columns (such as{" "}
                <span className="font-mono font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
                  revenue_inr, cost_inr, units_sold, customer_rating, company, region, product_category, date
                </span>
                ) were matched. Adjust column roles in the Upload &rarr; Column Mapping tab if needed.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#87939A]">
                  Detected columns:
                </span>
                {dashboardData.available_columns.map((col) => (
                  <span
                    key={col}
                    className="glass-inset rounded-md px-2.5 py-1 font-mono text-[11px]"
                  >
                    {col}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </GlassCard>
      ) : null}

      {/* 2. Hero Financial Band (Asymmetric Editorial Hierarchy) */}
      <motion.section
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        key={dashboardData?.dataset_id ?? "hero-band"}
        className="grid gap-5 lg:grid-cols-12"
      >
        {/* Featured Signature Midnight Navy Card: Total Revenue */}
        <motion.div
          variants={staggerItem}
          whileHover={{ y: -2 }}
          className="atelier-navy-card relative flex flex-col justify-between rounded-xl p-6 lg:col-span-5"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#87939A]">
                  Total Revenue
                </span>
                {revenueDeltaPct !== null && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                      revenueDeltaPct >= 0
                        ? "bg-[#315CFF]/25 text-[#A3B8FF]"
                        : "bg-[#F28C6B]/20 text-[#F28C6B]"
                    }`}
                  >
                    {revenueDeltaPct >= 0 ? (
                      <TrendingUp size={11} />
                    ) : (
                      <TrendingDown size={11} />
                    )}
                    {revenueDeltaPct >= 0 ? "+" : ""}
                    {revenueDeltaPct.toFixed(1)}%
                  </span>
                )}
              </div>

              <div className="mt-3 text-3xl font-extrabold tracking-tight text-[#FFFFFF] sm:text-4xl">
                {totalRevVal !== null ? (
                  <AnimatedNumber value={totalRevVal} formatter={formatINR} />
                ) : (
                  <span className="text-[#87939A]">Unavailable</span>
                )}
              </div>

              <p className="mt-2 font-mono text-[11px] text-[#87939A] tabular-nums">
                {totalRevVal !== null
                  ? `Exact: ₹${totalRevVal.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`
                  : "Requires revenue_inr column"}
              </p>
            </div>

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#315CFF] text-[#FFFFFF]">
              <IndianRupee size={18} />
            </div>
          </div>

          <div className="mt-6 flex items-end justify-between gap-4 border-t border-white/10 pt-4">
            <div className="text-[11px] text-[#B9C3CA]">
              {charts?.revenue_trend_granularity
                ? `Period change (${charts.revenue_trend_granularity})`
                : kpis?.total_revenue.source_column
                  ? `Source: ${kpis.total_revenue.source_column}`
                  : "Revenue stream"}
            </div>
            <MiniSparkline
              data={revenueSeries}
              strokeColor="#F28C6B"
              fillColor="rgba(242, 140, 107, 0.2)"
              width={132}
              height={38}
            />
          </div>
        </motion.div>

        {/* Right Trio: Profit, Cost, Units Sold */}
        <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7">
          {/* Total Profit */}
          <motion.div
            variants={staggerItem}
            whileHover={{ y: -2 }}
            className="glass-card-interactive flex flex-col justify-between rounded-xl p-5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#536471] dark:text-[#87939A]">
                  Total Profit
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F28C6B]/18 text-[#9A3F22] dark:text-[#F28C6B]">
                  <TrendingUp size={15} />
                </div>
              </div>

              <div className="mt-3 text-2xl font-extrabold tracking-tight text-[#172A3A] dark:text-[#FFFFFF]">
                {totalProfitVal !== null ? (
                  <AnimatedNumber value={totalProfitVal} formatter={formatINR} />
                ) : (
                  <span className="text-[#87939A]">Unavailable</span>
                )}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {profitMarginVal !== null && (
                  <GlassBadge tone="tangerine">
                    Margin {profitMarginVal.toFixed(1)}%
                  </GlassBadge>
                )}
                {profitDeltaPct !== null && (
                  <span
                    className={`text-[11px] font-semibold tabular-nums ${
                      profitDeltaPct >= 0
                        ? "text-[#315CFF] dark:text-[#7896FF]"
                        : "text-[#C95C3A] dark:text-[#F28C6B]"
                    }`}
                  >
                    {profitDeltaPct >= 0 ? "+" : ""}
                    {profitDeltaPct.toFixed(1)}%
                  </span>
                )}
              </div>
            </div>

            {profitSeries.length >= 2 && (
              <div className="mt-4 pt-3 border-t border-[#172A3A]/8 dark:border-white/[0.08]">
                <MiniSparkline
                  data={profitSeries}
                  strokeColor="#315CFF"
                  fillColor="rgba(49, 92, 255, 0.12)"
                  width={120}
                  height={30}
                />
              </div>
            )}
          </motion.div>

          {/* Total Cost */}
          <motion.div
            variants={staggerItem}
            whileHover={{ y: -2 }}
            className="glass-card-interactive flex flex-col justify-between rounded-xl p-5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#536471] dark:text-[#87939A]">
                  Total Cost
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F4F2ED] text-[#172A3A] dark:bg-[#172A3A] dark:text-[#F4F2ED]">
                  <Wallet size={15} />
                </div>
              </div>

              <div className="mt-3 text-2xl font-extrabold tracking-tight text-[#172A3A] dark:text-[#FFFFFF]">
                {totalCostVal !== null ? (
                  <AnimatedNumber value={totalCostVal} formatter={formatINR} />
                ) : (
                  <span className="text-[#87939A]">Unavailable</span>
                )}
              </div>

              <div className="mt-2 flex items-center gap-2 text-[11px] text-[#87939A] tabular-nums">
                {costDeltaPct !== null ? (
                  <span
                    className={`font-semibold ${
                      costDeltaPct <= 0
                        ? "text-[#315CFF] dark:text-[#7896FF]"
                        : "text-[#C95C3A] dark:text-[#F28C6B]"
                    }`}
                  >
                    {costDeltaPct >= 0 ? "+" : ""}
                    {costDeltaPct.toFixed(1)}% vs prev
                  </span>
                ) : (
                  <span>
                    {kpis?.total_cost.source_column
                      ? `Col: ${kpis.total_cost.source_column}`
                      : "Requires cost_inr"}
                  </span>
                )}
              </div>
            </div>

            {costSeries.length >= 2 && (
              <div className="mt-4 pt-3 border-t border-[#172A3A]/8 dark:border-white/[0.08]">
                <MiniSparkline
                  data={costSeries}
                  strokeColor="#F28C6B"
                  fillColor="rgba(242, 140, 107, 0.14)"
                  width={120}
                  height={30}
                />
              </div>
            )}
          </motion.div>

          {/* Total Units Sold */}
          <motion.div
            variants={staggerItem}
            whileHover={{ y: -2 }}
            className="glass-card-interactive flex flex-col justify-between rounded-xl p-5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#536471] dark:text-[#87939A]">
                  Units Sold
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#315CFF]/10 text-[#315CFF] dark:bg-[#315CFF]/20 dark:text-[#7896FF]">
                  <Package size={15} />
                </div>
              </div>

              <div className="mt-3 text-2xl font-extrabold tracking-tight text-[#172A3A] dark:text-[#FFFFFF]">
                {totalUnitsVal !== null ? (
                  <AnimatedNumber
                    value={totalUnitsVal}
                    formatter={(v) => Math.round(v).toLocaleString("en-IN")}
                  />
                ) : (
                  <span className="text-[#87939A]">Unavailable</span>
                )}
              </div>

              <p className="mt-2 truncate text-[11px] text-[#87939A]">
                {kpis?.total_units_sold.source_column
                  ? `Column: ${kpis.total_units_sold.source_column}`
                  : "Requires units_sold"}
              </p>
            </div>

            <div className="mt-4 border-t border-[#172A3A]/8 pt-3 text-[11px] font-medium text-[#536471] dark:border-white/[0.08] dark:text-[#B9C3CA] tabular-nums">
              {kpis?.total_units_sold.available
                ? `${kpis.total_units_sold.valid_rows.toLocaleString()} order records`
                : "No volume column"}
            </div>
          </motion.div>
        </div>
      </motion.section>

      {/* 3. Operational Footprint Strip (Distinct Ledger Format) */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, delay: 0.08, ease: smoothEase }}
        className="glass-card overflow-hidden rounded-xl"
      >
        <div className="grid divide-y divide-[#172A3A]/8 dark:divide-white/[0.08] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {secondaryStripItems.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 px-5 py-4"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#87939A]">
                    {item.label}
                  </p>
                  <p
                    className={`mt-1 truncate text-xl font-extrabold tabular-nums ${
                      item.available
                        ? "text-[#172A3A] dark:text-[#FFFFFF]"
                        : "text-[#87939A]"
                    }`}
                  >
                    {item.value}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[#87939A]">
                    {item.meta}
                  </p>
                </div>

                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    item.highlight
                      ? "bg-[#F28C6B]/18 text-[#9A3F22] dark:text-[#F28C6B]"
                      : "bg-[#F4F2ED] text-[#172A3A] dark:bg-[#172A3A] dark:text-[#87939A]"
                  }`}
                >
                  <Icon size={16} />
                </div>
              </div>
            );
          })}
        </div>
      </motion.section>

      {/* 4. Primary Charts Band (Asymmetric 7/5 Split, Larger Canvas) */}
      <section className="grid gap-6 lg:grid-cols-12">
        <DarkChartCard
          className="lg:col-span-7"
          title="Revenue Trends Over Time"
          subtitle={
            charts?.revenue_trend_granularity
              ? `Chronological performance (${charts.revenue_trend_granularity})`
              : "Chronological revenue trajectory"
          }
          headerBadge={
            revenueDeltaPct !== null ? (
              <GlassBadge tone={revenueDeltaPct >= 0 ? "accent" : "tangerine"}>
                {revenueDeltaPct >= 0 ? "+" : ""}
                {revenueDeltaPct.toFixed(1)}% latest period
              </GlassBadge>
            ) : undefined
          }
          available={Boolean(charts?.revenue_trend_available)}
          emptyMessage="Requires a valid date/month column and revenue column (e.g. date and revenue_inr)."
          option={revenueTrendOption}
          height={380}
        />

        <DarkChartCard
          className="lg:col-span-5"
          title="Cost vs Revenue"
          subtitle={
            costVsRev?.mode
              ? `Grouped by ${costVsRev.mode}`
              : "Revenue against operating cost"
          }
          available={Boolean(costVsRev?.available)}
          emptyMessage="Requires both revenue and cost columns (e.g. revenue_inr and cost_inr)."
          option={costVsRevenueOption}
          height={380}
        />
      </section>

      {/* 5. Regional & Category Breakdown Band */}
      <section className="grid gap-6 lg:grid-cols-2">
        <DarkChartCard
          title="Revenue by Region"
          subtitle="Geographic revenue distribution"
          available={Boolean(charts?.revenue_by_region_available)}
          emptyMessage="Requires region and revenue columns (e.g. region and revenue_inr)."
          option={revenueByRegionOption}
          height={360}
        />

        <DarkChartCard
          title="Revenue by Product Category"
          subtitle="Category contribution mix"
          available={Boolean(charts?.revenue_by_category_available)}
          emptyMessage="Requires product_category (or category) and revenue columns."
          option={revenueByCategoryOption}
          height={360}
        />
      </section>

      {/* 6. Top Companies + Prominent AI Business Insights & Actionable Recommendations */}
      <section className="grid gap-6 lg:grid-cols-12">
        <DarkChartCard
          className="lg:col-span-7"
          title="Top-Performing Companies"
          subtitle="Ranked by total revenue (top 10)"
          available={Boolean(charts?.top_companies_available)}
          emptyMessage="Requires company and revenue columns (e.g. company and revenue_inr)."
          option={topCompaniesOption}
          height={400}
        />

        <GlassCard glowTop className="flex flex-col justify-between p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-[#172A3A]/8 pb-4 dark:border-white/[0.08]">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#315CFF] dark:text-[#7896FF]">
                  <Sparkles size={13} />
                  <span>AI Business Insights</span>
                </div>
                <h2 className="mt-1 text-base font-bold tracking-tight text-[#172A3A] dark:text-[#FFFFFF]">
                  Actionable Recommendations
                </h2>
              </div>

              <Link
                to="/app/ai-insights"
                className="text-xs font-semibold text-[#315CFF] hover:underline dark:text-[#7896FF]"
              >
                Full Advisor &rarr;
              </Link>
            </div>

            {actionableInsights.length > 0 ? (
              <div className="mt-4 space-y-3">
                {actionableInsights.map((insight) => (
                  <div
                    key={insight.id}
                    className="glass-inset rounded-lg p-3.5 transition-colors hover:border-[#315CFF]/35"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          insight.tone === "tangerine"
                            ? "bg-[#F28C6B]/22 text-[#9A3F22] dark:text-[#F28C6B]"
                            : insight.tone === "cobalt"
                              ? "bg-[#315CFF]/12 text-[#315CFF] dark:bg-[#315CFF]/22 dark:text-[#A3B8FF]"
                              : "bg-[#172A3A]/8 text-[#172A3A] dark:bg-white/10 dark:text-[#FFFFFF]"
                        }`}
                      >
                        {insight.tag}
                      </span>

                      <Link
                        to={insight.actionTo}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#315CFF] hover:underline dark:text-[#7896FF]"
                      >
                        <span>{insight.actionLabel}</span>
                        <ArrowUpRight size={12} />
                      </Link>
                    </div>

                    <h3 className="mt-2 text-xs font-bold text-[#172A3A] dark:text-[#FFFFFF]">
                      {insight.title}
                    </h3>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#536471] dark:text-[#B9C3CA]">
                      {insight.summary}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="glass-inset mt-5 flex flex-col items-center justify-center rounded-lg border-dashed p-8 text-center">
                <ShieldCheck size={22} className="mb-2 text-[#87939A]" />
                <p className="text-xs font-semibold">
                  Upload business metric columns to unlock AI recommendations
                </p>
                <Link
                  to="/app/upload"
                  className="btn-cobalt mt-4 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
                >
                  <span>Inspect Column Mapping</span>
                </Link>
              </div>
            )}
          </div>

          <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#172A3A]/8 pt-4 dark:border-white/[0.08]">
            <span className="text-[11px] text-[#87939A]">
              Derived strictly from active dataset metrics
            </span>
            <Link
              to="/app/decision/what-if"
              className="btn-tangerine inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold"
            >
              <span>Run What-If Model</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </GlassCard>
      </section>
    </div>
  );
}

export default DashboardPage;
