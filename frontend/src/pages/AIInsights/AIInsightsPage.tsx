import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  BrainCircuit,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Upload,
  MapPin,
  Building2,
  Layers,
} from "lucide-react";
import { useDataset } from "../../hooks/useDataset";
import AIAdvisor from "../../components/decision-intelligence/AIAdvisor";
import { GlassBadge, GlassCard } from "../../components/ui/GlassPrimitives";
import { staggerContainer, staggerItem } from "../../config/motion";

interface InsightCard {
  id: string;
  title: string;
  description: string;
  badge: string;
  tone: "positive" | "warning" | "info";
  icon: typeof TrendingUp;
}

function AIInsightsPage() {
  const { activeDataset, dashboardData } = useDataset();

  const insights: InsightCard[] = [];

  if (activeDataset) {
    const completeness = activeDataset.quality.completeness;
    insights.push({
      id: "data-quality",
      title:
        completeness >= 95
          ? "High Dataset Readiness"
          : "Missing Values Detected in Dataset",
      description:
        completeness >= 95
          ? `${activeDataset.filename} has ${completeness.toFixed(1)}% completeness across ${activeDataset.rows.toLocaleString()} rows and ${activeDataset.quality.duplicate_rows} duplicate rows.`
          : `${activeDataset.filename} has ${activeDataset.quality.missing_cells.toLocaleString()} missing cells (${completeness.toFixed(1)}% completeness). Missing values are safely excluded from aggregations.`,
      badge: "Data Health",
      tone: completeness >= 95 ? "positive" : "warning",
      icon: completeness >= 95 ? CheckCircle2 : AlertTriangle,
    });
  }

  if (dashboardData?.kpis) {
    const k = dashboardData.kpis;
    if (k.profit_margin.available && k.profit_margin.value !== null) {
      const margin = k.profit_margin.value;
      insights.push({
        id: "profit-margin",
        title: `Overall Profit Margin: ${margin.toFixed(1)}%`,
        description:
          k.total_profit.value !== null && k.total_revenue.value !== null
            ? `Total profit is ₹${k.total_profit.value.toLocaleString("en-IN")} on ₹${k.total_revenue.value.toLocaleString("en-IN")} total revenue.`
            : "Calculated from active revenue and cost columns.",
        badge: "Profitability",
        tone: margin >= 20 ? "positive" : margin >= 0 ? "info" : "warning",
        icon: TrendingUp,
      });
    }
  }

  if (dashboardData?.charts?.revenue_by_region?.[0]) {
    const topRegion = dashboardData.charts.revenue_by_region[0];
    insights.push({
      id: "top-region",
      title: `Leading Region: ${topRegion.name}`,
      description: `${topRegion.name} generates the highest regional revenue at ₹${topRegion.revenue.toLocaleString("en-IN")}.`,
      badge: "Regional Leader",
      tone: "info",
      icon: MapPin,
    });
  }

  if (dashboardData?.charts?.revenue_by_category?.[0]) {
    const topCategory = dashboardData.charts.revenue_by_category[0];
    insights.push({
      id: "top-category",
      title: `Top Category: ${topCategory.name}`,
      description: `${topCategory.name} leads category revenue with ₹${topCategory.revenue.toLocaleString("en-IN")}.`,
      badge: "Category Focus",
      tone: "info",
      icon: Layers,
    });
  }

  if (dashboardData?.charts?.top_companies?.[0]) {
    const topCompany = dashboardData.charts.top_companies[0];
    insights.push({
      id: "top-company",
      title: `Top Performing Company: ${topCompany.name}`,
      description: `${topCompany.name} ranks #1 in revenue at ₹${topCompany.revenue.toLocaleString("en-IN")}.`,
      badge: "Top Performer",
      tone: "positive",
      icon: Building2,
    });
  }

  const toneStyles: Record<InsightCard["tone"], string> = {
    positive:
      "border-[#315CFF]/25 bg-[#315CFF]/10 text-[#315CFF] dark:border-[#315CFF]/40 dark:bg-[#315CFF]/20 dark:text-[#A3B8FF]",
    warning:
      "border-[#F28C6B]/45 bg-[#F28C6B]/18 text-[#9A3F22] dark:border-[#F28C6B]/35 dark:bg-[#F28C6B]/16 dark:text-[#F28C6B]",
    info:
      "border-[#172A3A]/12 bg-[#F4F2ED] text-[#172A3A] dark:border-white/[0.1] dark:bg-[#172A3A] dark:text-[#FFFFFF]",
  };

  return (
    <div className="space-y-8 text-[#172A3A] dark:text-[#FFFFFF]">
      {/* Atelier Page Banner */}
      <GlassCard glowTop className="p-6 md:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#315CFF] dark:text-[#7896FF]">
              <BrainCircuit size={16} />
              <span>DecisioAI Intelligence</span>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              AI Insights &amp; Strategic Recommendations
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#536471] dark:text-[#B9C3CA]">
              Automated observations derived directly from your uploaded dataset, paired with AI-powered decision analysis.
            </p>
          </div>

          {!activeDataset && (
            <Link
              to="/app/upload"
              className="btn-cobalt inline-flex w-fit items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-semibold"
            >
              <Upload size={15} />
              <span>Upload Dataset</span>
            </Link>
          )}
        </div>
      </GlassCard>

      {/* Automated Dataset Insights */}
      {activeDataset ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">
              Key Observations from {activeDataset.filename}
            </h2>
            <GlassBadge tone="accent">{insights.length} data-backed insights</GlassBadge>
          </div>

          {insights.length > 0 ? (
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              animate="visible"
              key={activeDataset.dataset_id}
              className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
            >
              {insights.map((item) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.id}
                    variants={staggerItem}
                    whileHover={{ y: -2 }}
                    className="glass-card-interactive rounded-xl p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-lg border ${toneStyles[item.tone]}`}
                      >
                        <Icon size={17} />
                      </div>
                      <GlassBadge>{item.badge}</GlassBadge>
                    </div>

                    <h3 className="mt-4 text-sm font-bold">{item.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#536471] dark:text-[#B9C3CA]">
                      {item.description}
                    </p>
                  </motion.div>
                );
              })}
            </motion.div>
          ) : (
            <GlassCard className="p-6 text-xs text-[#87939A]">
              Dataset is active, but no compatible business metrics were found for automated insights.
            </GlassCard>
          )}
        </section>
      ) : (
        <GlassCard className="border-dashed p-6 text-center">
          <p className="text-sm font-semibold">
            No dataset active for automated insights
          </p>
          <p className="mt-1 text-xs text-[#87939A]">
            Upload a CSV dataset to generate automated KPI &amp; segment observations, or use the AI Advisor below.
          </p>
        </GlassCard>
      )}

      {/* Interactive AI Advisor */}
      <AIAdvisor />
    </div>
  );
}

export default AIInsightsPage;