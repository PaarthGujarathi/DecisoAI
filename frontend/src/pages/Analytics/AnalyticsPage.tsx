import { Link } from "react-router-dom";
import { BarChart3, Database, Upload, ArrowRight, Layers, Globe, Building2, Clock } from "lucide-react";
import { motion } from "framer-motion";
import { useDataset } from "../../hooks/useDataset";
import { GlassCard, GlassBadge } from "../../components/ui/GlassPrimitives";
import { staggerContainer, staggerItem } from "../../config/motion";

function AnalyticsPage() {
  const { activeDataset, dashboardData } = useDataset();

  const coverageCards = [
    {
      label: "Regions Detected",
      value: dashboardData?.charts?.revenue_by_region?.length ?? 0,
      icon: Globe,
      iconColor: "text-[#315CFF] dark:text-[#7896FF]",
    },
    {
      label: "Categories Detected",
      value: dashboardData?.charts?.revenue_by_category?.length ?? 0,
      icon: Layers,
      iconColor: "text-[#87939A]",
    },
    {
      label: "Companies Detected",
      value: dashboardData?.kpis?.num_companies?.value ?? 0,
      icon: Building2,
      iconColor: "text-[#C95C3A] dark:text-[#F28C6B]",
    },
    {
      label: "Time Periods",
      value: dashboardData?.charts?.revenue_trend?.length ?? 0,
      icon: Clock,
      iconColor: "text-[#315CFF] dark:text-[#7896FF]",
    },
  ];

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      className="space-y-8 text-[#172A3A] dark:text-[#FFFFFF]"
    >
      <motion.section variants={staggerItem}>
        <GlassCard glowTop className="p-6 md:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <GlassBadge tone="accent" className="w-fit">
                <BarChart3 size={13} />
                <span>Analytics Explorer</span>
              </GlassBadge>
              <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                Dataset Analytics Summary
              </h1>
              <p className="mt-1.5 text-sm text-[#536471] dark:text-[#B9C3CA]">
                Inspect active dataset dimensions, detected business mappings, and jump to visual dashboards.
              </p>
            </div>

            <Link
              to={activeDataset ? "/app/dashboard" : "/app/upload"}
              className="btn-cobalt inline-flex w-fit items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-semibold"
            >
              <span>{activeDataset ? "View Full Dashboard" : "Upload Dataset"}</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        </GlassCard>
      </motion.section>

      {activeDataset ? (
        <motion.section variants={staggerItem} className="grid gap-6 md:grid-cols-2">
          <GlassCard interactive glowTop className="p-6 space-y-5">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#172A3A] text-[#FFFFFF] dark:bg-[#315CFF]">
                <Database size={18} />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-base font-bold">{activeDataset.filename}</h2>
                <p className="text-xs text-[#536471] dark:text-[#B9C3CA] tabular-nums">
                  {activeDataset.rows.toLocaleString()} rows &bull; {activeDataset.columns} columns &bull;{" "}
                  {activeDataset.quality.completeness.toFixed(1)}% completeness
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#87939A]">
                Detected Business Column Mappings
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {dashboardData?.detected_columns &&
                  Object.entries(dashboardData.detected_columns).map(
                    ([role, mapped]) => (
                      <div
                        key={role}
                        className="glass-inset flex items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-xs"
                      >
                        <span className="font-mono text-[#87939A]">{role}</span>
                        <span
                          className={
                            mapped
                              ? "truncate font-mono font-semibold text-[#315CFF] dark:text-[#7896FF]"
                              : "text-[#87939A]"
                          }
                        >
                          {mapped || "Not found"}
                        </span>
                      </div>
                    )
                  )}
              </div>
            </div>
          </GlassCard>

          <GlassCard interactive glowTop className="p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Regional &amp; Category Coverage</h2>
              <GlassBadge tone="info">Schema Signals</GlassBadge>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {coverageCards.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="glass-inset rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-[#87939A]">{item.label}</p>
                      <Icon size={15} className={item.iconColor} />
                    </div>
                    <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                      {item.value}
                    </p>
                  </div>
                );
              })}
            </div>
          </GlassCard>
        </motion.section>
      ) : (
        <motion.section variants={staggerItem}>
          <GlassCard glowTop className="flex flex-col items-center justify-center p-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#172A3A] text-[#FFFFFF] dark:bg-[#315CFF]">
              <Upload size={24} />
            </div>
            <h2 className="mt-4 text-lg font-bold">No Active Dataset</h2>
            <p className="mt-1.5 max-w-md text-xs text-[#536471] dark:text-[#B9C3CA]">
              Upload a CSV dataset on the Upload page to inspect analytics mappings and business dimension coverage.
            </p>
            <Link
              to="/app/upload"
              className="btn-cobalt mt-5 inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-semibold"
            >
              <span>Go to Dataset Hub</span>
              <ArrowRight size={14} />
            </Link>
          </GlassCard>
        </motion.section>
      )}
    </motion.div>
  );
}

export default AnalyticsPage;
