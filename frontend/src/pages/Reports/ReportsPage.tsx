import { Link } from "react-router-dom";
import { FileBarChart2, Database, Sparkles, ArrowRight, ShieldCheck } from "lucide-react";
import { motion } from "framer-motion";
import { useDataset } from "../../hooks/useDataset";
import { GlassCard, GlassBadge } from "../../components/ui/GlassPrimitives";
import { staggerContainer, staggerItem } from "../../config/motion";

function ReportsPage() {
  const { activeDataset, datasets } = useDataset();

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
                <FileBarChart2 size={13} />
                <span>Executive Reporting</span>
              </GlassBadge>
              <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                Reports &amp; Briefings
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm text-[#536471] dark:text-[#B9C3CA]">
                Review active dataset readiness, quality audits, and AI strategic summaries across your workspace.
              </p>
            </div>

            <Link
              to="/app/ai-insights"
              className="btn-cobalt inline-flex w-fit items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-semibold"
            >
              <Sparkles size={15} />
              <span>Open AI Insights</span>
            </Link>
          </div>
        </GlassCard>
      </motion.section>

      <motion.section variants={staggerItem} className="grid gap-6 md:grid-cols-3">
        <GlassCard interactive glowTop className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#87939A]">
              Active Report Source
            </span>
            <Database size={16} className="text-[#315CFF] dark:text-[#7896FF]" />
          </div>
          <p className="mt-3 truncate text-base font-bold">
            {activeDataset ? activeDataset.filename : "No Active Dataset"}
          </p>
          <p className="mt-1 text-xs text-[#536471] dark:text-[#B9C3CA]">
            {datasets.length} dataset{datasets.length === 1 ? "" : "s"} currently stored in library
          </p>
        </GlassCard>

        <GlassCard interactive glowTop className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#87939A]">
              Data Quality Score
            </span>
            <ShieldCheck size={16} className="text-[#C95C3A] dark:text-[#F28C6B]" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold tabular-nums">
            {activeDataset?.quality_report
              ? `${activeDataset.quality_report.overall_score}/100`
              : activeDataset
                ? `${activeDataset.quality.completeness.toFixed(1)}%`
                : "—"}
          </p>
          <p className="mt-1 text-xs text-[#536471] dark:text-[#B9C3CA]">
            {activeDataset?.quality_report
              ? `${activeDataset.quality_report.severity} (${activeDataset.quality.completeness.toFixed(1)}% completeness)`
              : activeDataset
                ? `${activeDataset.quality.completeness.toFixed(1)}% completeness`
                : "Upload a dataset to compute health metrics"}
          </p>
        </GlassCard>

        <GlassCard interactive glowTop className="p-6 flex flex-col justify-between">
          <div>
            <span className="text-xs font-medium text-[#87939A]">Quick Navigation</span>
            <p className="mt-3 text-base font-bold">Inspect Quality &amp; KPIs</p>
            <p className="mt-1 text-xs text-[#536471] dark:text-[#B9C3CA]">
              View full KPI breakdowns on the Dashboard or manage datasets on the Upload Hub.
            </p>
          </div>

          <div className="mt-4 flex flex-wrap gap-4">
            <Link
              to="/app/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#315CFF] transition hover:underline dark:text-[#7896FF]"
            >
              <span>Dashboard</span>
              <ArrowRight size={13} />
            </Link>
            <Link
              to="/app/upload"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#536471] transition hover:text-[#172A3A] dark:text-[#B9C3CA] dark:hover:text-[#FFFFFF]"
            >
              <span>Dataset Hub</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </GlassCard>
      </motion.section>
    </motion.div>
  );
}

export default ReportsPage;
