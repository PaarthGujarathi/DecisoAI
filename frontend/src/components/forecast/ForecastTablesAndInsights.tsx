import { useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Lightbulb,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { AnimatedNumber } from "../ui/AtelierMetrics";
import { GlassBadge, GlassCard } from "../ui/GlassPrimitives";
import {
  getForecastExportUrl,
  type ForecastHistoryItem,
  type ForecastResultResponse,
} from "../../services/forecastApi";

interface ForecastTablesAndInsightsProps {
  result: ForecastResultResponse;
  history: ForecastHistoryItem[];
  isRefreshingInsights: boolean;
  onRefreshInsights: () => void;
  onLoadHistoryItem: (forecastId: string) => void;
  onDeleteHistoryItem: (forecastId: string) => void;
}

function formatNumber(val: number): string {
  return val.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export default function ForecastTablesAndInsights({
  result,
  history,
  isRefreshingInsights,
  onRefreshInsights,
  onLoadHistoryItem,
  onDeleteHistoryItem,
}: ForecastTablesAndInsightsProps) {
  const [tableTab, setTableTab] = useState<"monthly" | "yearly" | "steps">(
    result.monthly_summary.length > 0 ? "monthly" : "yearly"
  );

  const { kpis, data_quality: dq, ai_insights: insights } = result;
  const positiveGrowth = kpis.projected_growth_pct >= 0;

  return (
    <div className="space-y-6">
      {/* KPI Overview Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassCard glowTop interactive className="p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#87939A]">
              Projected Cumulative ({result.config.horizon.toUpperCase()})
            </span>
            <GlassBadge tone={positiveGrowth ? "accent" : "tangerine"}>
              {positiveGrowth ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              {kpis.projected_growth_pct >= 0 ? "+" : ""}
              {kpis.projected_growth_pct.toFixed(1)}%
            </GlassBadge>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-[#172A3A] dark:text-[#FFFFFF]">
            <AnimatedNumber value={kpis.projected_total} formatter={formatNumber} />
          </div>
          <p className="mt-1.5 text-xs text-[#87939A]">
            Across {result.steps_ahead} {result.config.frequency} steps ({result.config.target_column})
          </p>
        </GlassCard>

        <GlassCard interactive className="p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#87939A]">
              Expected Period Avg
            </span>
            <GlassBadge tone="default">Hist Avg: {formatNumber(kpis.historical_avg)}</GlassBadge>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-[#172A3A] dark:text-[#FFFFFF]">
            <AnimatedNumber value={kpis.projected_avg} formatter={formatNumber} />
          </div>
          <p className="mt-1.5 text-xs text-[#87939A]">
            Last observed ({kpis.last_actual_period}): {formatNumber(kpis.last_actual_value)}
          </p>
        </GlassCard>

        <GlassCard interactive className="p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#87939A]">
              Scenario Spread (80% Band)
            </span>
            <GlassBadge tone="tangerine">Best / Worst</GlassBadge>
          </div>
          <div className="mt-2 text-lg font-bold tracking-tight text-[#172A3A] dark:text-[#FFFFFF]">
            <AnimatedNumber value={kpis.best_case_total} formatter={formatNumber} />
          </div>
          <p className="mt-1.5 text-xs text-[#87939A]">
            Worst-case floor: <span className="font-semibold text-[#172A3A] dark:text-[#D5DCE0]">{formatNumber(kpis.worst_case_total)}</span>
          </p>
        </GlassCard>

        <GlassCard interactive className="p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#87939A]">
              Champion ML Model
            </span>
            <GlassBadge tone={result.cached ? "info" : "success"}>
              {result.cached ? "Cached" : "Fresh Fit"}
            </GlassBadge>
          </div>
          <div className="mt-2 flex items-center gap-2 text-base font-bold text-[#172A3A] dark:text-[#FFFFFF]">
            <Award size={18} className="shrink-0 text-[#315CFF]" />
            <span className="truncate">{kpis.best_model_name}</span>
          </div>
          <p className="mt-1.5 text-xs text-[#87939A]">
            sMAPE: {kpis.best_model_smape !== null && kpis.best_model_smape !== undefined ? `${kpis.best_model_smape.toFixed(2)}%` : "—"} • RMSE:{" "}
            {kpis.best_model_rmse !== null && kpis.best_model_rmse !== undefined ? formatNumber(kpis.best_model_rmse) : "—"}
          </p>
        </GlassCard>
      </div>

      {/* Data Quality Warnings & Export Actions Bar */}
      <GlassCard className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#87939A]">
          <span className="font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
            Slice Audit:
          </span>
          <span>
            {dq.filtered_rows.toLocaleString()} / {dq.total_dataset_rows.toLocaleString()} rows •{" "}
            {dq.observed_periods} observed periods ({dq.missing_periods} missing handled via {dq.missing_strategy_used}) •{" "}
            {dq.aggregation_used.toUpperCase()} aggregation
          </span>
          {dq.warnings.map((w, idx) => (
            <GlassBadge key={idx} tone="warning">
              <AlertTriangle size={11} />
              {w}
            </GlassBadge>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <a
            href={getForecastExportUrl(result.forecast_id, "csv")}
            download
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#172A3A]/15 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#172A3A] transition-colors hover:bg-[#F4F2ED] dark:border-white/[0.12] dark:bg-[#0D1A26] dark:text-[#FFFFFF] dark:hover:bg-white/[0.06]"
          >
            <FileSpreadsheet size={13} className="text-[#315CFF]" />
            Export CSV
          </a>
          <a
            href={getForecastExportUrl(result.forecast_id, "pdf")}
            download
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#172A3A] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E364B] dark:bg-[#315CFF] dark:hover:bg-[#244CE6]"
          >
            <FileText size={13} />
            <Download size={12} />
            Export PDF
          </a>
        </div>
      </GlassCard>

      {/* AI Forecast Intelligence Section */}
      <GlassCard className="p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F28C6B]/18 text-[#9A3F22] dark:text-[#F28C6B]">
              <Sparkles size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#172A3A] dark:text-[#FFFFFF]">
                AI Forecast Intelligence
              </h3>
              <p className="text-xs text-[#87939A]">
                Executive interpretation strictly grounded in validated ML outputs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {insights && (
              <GlassBadge tone={insights.generated_by === "gemini" ? "accent" : "info"}>
                {insights.generated_by === "gemini" ? "Gemini AI" : "Statistical Summary"}
              </GlassBadge>
            )}
            <button
              type="button"
              disabled={isRefreshingInsights}
              onClick={onRefreshInsights}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#172A3A]/15 px-3 py-1.5 text-xs font-semibold text-[#172A3A] transition-colors hover:bg-[#F4F2ED] disabled:opacity-50 dark:border-white/[0.12] dark:text-[#FFFFFF] dark:hover:bg-white/[0.06]"
            >
              <RefreshCw size={12} className={isRefreshingInsights ? "animate-spin" : ""} />
              Regenerate Insights
            </button>
          </div>
        </div>

        {insights ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="glass-inset rounded-xl p-4 lg:col-span-2">
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#315CFF] dark:text-[#A3B8FF]">
                  Executive Summary &amp; Trajectory
                </div>
                <p className="text-sm leading-relaxed text-[#172A3A] dark:text-[#FFFFFF]">
                  {insights.executive_summary}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[#87939A]">
                  {insights.trend_analysis}
                </p>
              </div>
              <div className="glass-inset rounded-xl p-4">
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F28C6B]">
                  Seasonality &amp; Confidence
                </div>
                <p className="text-xs leading-relaxed text-[#172A3A] dark:text-[#D5DCE0]">
                  {insights.seasonal_patterns}
                </p>
                <p className="mt-2 border-t border-[#172A3A]/10 pt-2 text-[11px] text-[#87939A] dark:border-white/[0.08]">
                  {insights.confidence_note}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="glass-inset rounded-xl p-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#315CFF] dark:text-[#A3B8FF]">
                  <Lightbulb size={14} />
                  Growth Opportunities
                </div>
                <ul className="space-y-2 text-xs text-[#172A3A] dark:text-[#D5DCE0]">
                  {insights.opportunities.map((item, i) => (
                    <li key={i} className="leading-relaxed">
                      • {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="glass-inset rounded-xl p-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#F28C6B]">
                  <ShieldAlert size={14} />
                  Forecast Risks
                </div>
                <ul className="space-y-2 text-xs text-[#172A3A] dark:text-[#D5DCE0]">
                  {insights.risks.map((item, i) => (
                    <li key={i} className="leading-relaxed">
                      • {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="glass-inset rounded-xl p-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#172A3A] dark:text-[#FFFFFF]">
                  <CheckCircle2 size={14} className="text-[#315CFF]" />
                  Actionable Recommendations
                </div>
                <ul className="space-y-2 text-xs text-[#172A3A] dark:text-[#D5DCE0]">
                  {insights.recommendations.map((item, i) => (
                    <li key={i} className="leading-relaxed">
                      • {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#87939A]">
            No AI summary generated yet. Click Regenerate Insights to analyze the ML outputs.
          </p>
        )}
      </GlassCard>

      {/* Model Comparison & Prediction Schedule */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <GlassCard className="p-5 xl:col-span-5">
          <h3 className="mb-1 text-base font-bold text-[#172A3A] dark:text-[#FFFFFF]">
            Automated Model Benchmark
          </h3>
          <p className="mb-4 text-xs text-[#87939A]">
            Rolling-origin cross-validation accuracy across trained candidates
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#172A3A]/10 text-[11px] uppercase tracking-wider text-[#87939A] dark:border-white/[0.08]">
                  <th className="pb-2.5 pr-3">Model</th>
                  <th className="pb-2.5 px-2 text-right">RMSE</th>
                  <th className="pb-2.5 px-2 text-right">MAE</th>
                  <th className="pb-2.5 px-2 text-right">sMAPE</th>
                  <th className="pb-2.5 pl-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#172A3A]/8 dark:divide-white/[0.06]">
                {result.models.map((m) => (
                  <tr key={m.model_key} className="align-middle">
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2 font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
                        <span>{m.model_name}</span>
                        {m.is_champion && <GlassBadge tone="accent">Best</GlassBadge>}
                      </div>
                      {m.reason && (
                        <div className="mt-0.5 text-[11px] text-[#87939A]">{m.reason}</div>
                      )}
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-[#172A3A] dark:text-[#D5DCE0]">
                      {m.rmse !== null && m.rmse !== undefined ? formatNumber(m.rmse) : "—"}
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-[#87939A]">
                      {m.mae !== null && m.mae !== undefined ? formatNumber(m.mae) : "—"}
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums font-medium text-[#172A3A] dark:text-[#D5DCE0]">
                      {m.smape !== null && m.smape !== undefined ? `${m.smape.toFixed(2)}%` : "—"}
                    </td>
                    <td className="pl-2 py-2.5 text-right">
                      <GlassBadge
                        tone={
                          m.status === "trained"
                            ? "success"
                            : m.status === "skipped"
                            ? "info"
                            : "danger"
                        }
                      >
                        {m.status}
                      </GlassBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>

        <GlassCard className="p-5 xl:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#172A3A] dark:text-[#FFFFFF]">
                Forecast Schedule &amp; Scenarios
              </h3>
              <p className="text-xs text-[#87939A]">
                Month-wise, year-wise, and period-level expected &amp; confidence bounds
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#172A3A]/12 bg-[#F4F2ED] p-0.5 dark:border-white/[0.12] dark:bg-[#0D1A26]">
              {result.monthly_summary.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTableTab("monthly")}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    tableTab === "monthly"
                      ? "bg-[#315CFF] text-white"
                      : "text-[#87939A] hover:text-[#172A3A] dark:hover:text-white"
                  }`}
                >
                  Monthly ({result.monthly_summary.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setTableTab("yearly")}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  tableTab === "yearly"
                    ? "bg-[#315CFF] text-white"
                    : "text-[#87939A] hover:text-[#172A3A] dark:hover:text-white"
                }`}
              >
                Yearly ({result.yearly_summary.length})
              </button>
              <button
                type="button"
                onClick={() => setTableTab("steps")}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  tableTab === "steps"
                    ? "bg-[#315CFF] text-white"
                    : "text-[#87939A] hover:text-[#172A3A] dark:hover:text-white"
                }`}
              >
                Steps ({result.forecast.length})
              </button>
            </div>
          </div>

          <div className="max-h-[320px] overflow-auto">
            {tableTab === "monthly" && result.monthly_summary.length > 0 && (
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#FFFFFF] dark:bg-[#132331]">
                  <tr className="border-b border-[#172A3A]/10 text-[11px] uppercase tracking-wider text-[#87939A] dark:border-white/[0.08]">
                    <th className="pb-2 pr-3">Month</th>
                    <th className="px-2 pb-2 text-right">Predicted</th>
                    <th className="px-2 pb-2 text-right">Worst (L80)</th>
                    <th className="px-2 pb-2 text-right">Best (U80)</th>
                    <th className="pl-2 pb-2 text-right">MoM %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#172A3A]/8 dark:divide-white/[0.06]">
                  {result.monthly_summary.map((row) => (
                    <tr key={row.month}>
                      <td className="py-2 pr-3 font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
                        {row.month}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold tabular-nums text-[#315CFF] dark:text-[#A3B8FF]">
                        {formatNumber(row.predicted)}
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums text-[#87939A]">
                        {formatNumber(row.worst_case)}
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums text-[#F28C6B]">
                        {formatNumber(row.best_case)}
                      </td>
                      <td className="pl-2 py-2 text-right tabular-nums text-[#87939A]">
                        {row.change_vs_prev_pct !== null && row.change_vs_prev_pct !== undefined
                          ? `${row.change_vs_prev_pct >= 0 ? "+" : ""}${row.change_vs_prev_pct.toFixed(1)}%`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tableTab === "yearly" && (
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#FFFFFF] dark:bg-[#132331]">
                  <tr className="border-b border-[#172A3A]/10 text-[11px] uppercase tracking-wider text-[#87939A] dark:border-white/[0.08]">
                    <th className="pb-2 pr-3">Year</th>
                    <th className="px-2 pb-2 text-right">Periods</th>
                    <th className="px-2 pb-2 text-right">Projected Total</th>
                    <th className="px-2 pb-2 text-right">Worst Total</th>
                    <th className="px-2 pb-2 text-right">Best Total</th>
                    <th className="pl-2 pb-2 text-right">YoY %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#172A3A]/8 dark:divide-white/[0.06]">
                  {result.yearly_summary.map((row) => (
                    <tr key={row.year}>
                      <td className="py-2.5 pr-3 font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
                        {row.year}
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums text-[#87939A]">
                        {row.periods_count}
                      </td>
                      <td className="px-2 py-2.5 text-right font-semibold tabular-nums text-[#315CFF] dark:text-[#A3B8FF]">
                        {formatNumber(row.total_predicted)}
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums text-[#87939A]">
                        {formatNumber(row.worst_case_total)}
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums text-[#F28C6B]">
                        {formatNumber(row.best_case_total)}
                      </td>
                      <td className="pl-2 py-2.5 text-right tabular-nums text-[#87939A]">
                        {row.yoy_growth_pct !== null && row.yoy_growth_pct !== undefined
                          ? `${row.yoy_growth_pct >= 0 ? "+" : ""}${row.yoy_growth_pct.toFixed(1)}%`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tableTab === "steps" && (
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#FFFFFF] dark:bg-[#132331]">
                  <tr className="border-b border-[#172A3A]/10 text-[11px] uppercase tracking-wider text-[#87939A] dark:border-white/[0.08]">
                    <th className="pb-2 pr-3">Period</th>
                    <th className="px-2 pb-2 text-right">Expected</th>
                    <th className="px-2 pb-2 text-right">80% Band</th>
                    <th className="pl-2 pb-2 text-right">95% Band</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#172A3A]/8 dark:divide-white/[0.06]">
                  {result.forecast.map((pt) => (
                    <tr key={pt.period}>
                      <td className="py-2 pr-3 font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
                        {pt.label}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold tabular-nums text-[#315CFF] dark:text-[#A3B8FF]">
                        {formatNumber(pt.predicted)}
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums text-[#87939A]">
                        {formatNumber(pt.lower_80)} – {formatNumber(pt.upper_80)}
                      </td>
                      <td className="pl-2 py-2 text-right tabular-nums text-[#87939A]">
                        {formatNumber(pt.lower_95)} – {formatNumber(pt.upper_95)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </GlassCard>
      </div>

      {/* Saved Forecast History */}
      {history.length > 0 && (
        <GlassCard className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History size={16} className="text-[#315CFF]" />
              <h3 className="text-sm font-bold text-[#172A3A] dark:text-[#FFFFFF]">
                Saved Forecast Runs ({history.length})
              </h3>
            </div>
            <span className="text-xs text-[#87939A]">
              Click any saved run to restore charts, benchmarks, and AI insights
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
            {history.map((item) => {
              const isCurrent = item.forecast_id === result.forecast_id;
              const filterSummary =
                item.filters
                  .filter((f) => f.values.length > 0)
                  .map((f) => `${f.column}=${f.values.join(",")}`)
                  .join(" • ") || "Overall Dataset";

              return (
                <div
                  key={item.forecast_id}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition-colors ${
                    isCurrent
                      ? "border-[#315CFF] bg-[#315CFF]/8 dark:bg-[#315CFF]/15"
                      : "border-[#172A3A]/10 bg-[#F4F2ED]/50 hover:border-[#315CFF]/40 dark:border-white/[0.08] dark:bg-[#0D1A26]/70"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onLoadHistoryItem(item.forecast_id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#172A3A] dark:text-[#FFFFFF]">
                      <span className="truncate">{item.target_column}</span>
                      <GlassBadge tone="default">
                        {item.frequency} / {item.horizon}
                      </GlassBadge>
                    </div>
                    <div className="mt-1 truncate text-[11px] text-[#87939A]">
                      {filterSummary} • {item.best_model_name}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteHistoryItem(item.forecast_id)}
                    title="Delete saved forecast"
                    className="rounded-lg p-1.5 text-[#87939A] transition-colors hover:text-[#F28C6B]"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        </GlassCard>
      )}
    </div>
  );
}
