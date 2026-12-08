import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldCheck,
  Wand2,
} from "lucide-react";
import type {
  CleaningActionRequest,
  DataQualityReport,
} from "../../services/uploadApi";

interface DataQualitySectionProps {
  report?: DataQualityReport;
  onQueueFix: (action: CleaningActionRequest) => void;
}

const ACTION_LABELS: Record<string, string> = {
  remove_duplicates: "Remove duplicate rows",
  fill_numeric_mean: "Fill missing (Mean)",
  fill_numeric_median: "Fill missing (Median)",
  fill_categorical_mode: "Fill missing (Mode)",
  remove_missing_rows: "Remove missing rows",
  convert_data_types: "Convert data types",
  standardize_categorical: "Standardize categories",
  remove_empty_columns: "Remove empty columns",
};

export default function DataQualitySection({
  report,
  onQueueFix,
}: DataQualitySectionProps) {
  if (!report) {
    return (
      <div className="glass-card rounded-xl p-8 text-center text-xs text-[#87939A]">
        Data quality report is not available for this dataset.
      </div>
    );
  }

  const scoreColor =
    report.severity === "Good"
      ? "text-[#315CFF] dark:text-[#7896FF]"
      : report.severity === "Critical"
      ? "text-[#9B2C2C] dark:text-[#FFB39E]"
      : "text-[#9A3F22] dark:text-[#F28C6B]";

  const severityBadge = (sev: string) => {
    if (sev === "Good") {
      return "border-[#315CFF]/25 bg-[#315CFF]/10 text-[#315CFF] dark:border-[#315CFF]/40 dark:bg-[#315CFF]/20 dark:text-[#A3B8FF]";
    }
    if (sev === "Critical") {
      return "border-[#B94A48]/35 bg-[#B94A48]/10 text-[#9B2C2C] dark:border-[#F28C6B]/40 dark:bg-[#3B1E1F]/70 dark:text-[#FFB39E]";
    }
    return "border-[#F28C6B]/45 bg-[#F28C6B]/18 text-[#9A3F22] dark:border-[#F28C6B]/35 dark:bg-[#F28C6B]/16 dark:text-[#F28C6B]";
  };

  return (
    <div className="space-y-6 text-[#172A3A] dark:text-[#FFFFFF]">
      {/* Overall Score & Metrics Summary */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="atelier-navy-card rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F28C6B]">
                <ShieldCheck size={16} />
                <span>Overall Quality Score</span>
              </div>
              <span
                className={`rounded-md border px-2.5 py-0.5 text-[11px] font-bold ${
                  report.severity === "Good"
                    ? "border-[#315CFF]/40 bg-[#315CFF]/25 text-[#A3B8FF]"
                    : report.severity === "Critical"
                    ? "border-[#F28C6B]/45 bg-[#3B1E1F] text-[#FFB39E]"
                    : "border-[#F28C6B]/45 bg-[#F28C6B]/20 text-[#F28C6B]"
                }`}
              >
                {report.severity}
              </span>
            </div>

            <div className="mt-5 flex items-baseline gap-2">
              <span
                className={`font-mono text-5xl font-extrabold tabular-nums ${
                  report.severity === "Good"
                    ? "text-[#FFFFFF]"
                    : report.severity === "Critical"
                    ? "text-[#FFB39E]"
                    : "text-[#F28C6B]"
                }`}
              >
                {report.overall_score.toFixed(1)}
              </span>
              <span className="text-sm font-semibold text-[#87939A]">/ 100</span>
            </div>

            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  report.severity === "Good"
                    ? "bg-[#315CFF]"
                    : report.severity === "Critical"
                    ? "bg-[#E05252]"
                    : "bg-[#F28C6B]"
                }`}
                style={{ width: `${Math.min(100, Math.max(0, report.overall_score))}%` }}
              />
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-[#B9C3CA]">
            Score combines weighted completeness (30), uniqueness (20), confirmed validity (25), type consistency (15), and structural health (10).
          </p>
        </div>

        {/* Individual Quality Metrics */}
        <div className="glass-card rounded-xl p-6 lg:col-span-2">
          <h3 className="text-sm font-bold">Individual Quality Metrics</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="glass-inset rounded-lg p-4">
              <p className="text-[11px] text-[#87939A]">Missing Value %</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                {report.metrics.missing_value_pct.toFixed(2)}%
              </p>
            </div>
            <div className="glass-inset rounded-lg p-4">
              <p className="text-[11px] text-[#87939A]">Duplicate Row %</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                {report.metrics.duplicate_row_pct.toFixed(2)}%
              </p>
            </div>
            <div className="glass-inset rounded-lg p-4">
              <p className="text-[11px] text-[#87939A]">Invalid Value %</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                {report.metrics.invalid_value_pct.toFixed(2)}%
              </p>
            </div>
            <div className="glass-inset rounded-lg p-4">
              <p className="text-[11px] text-[#87939A]">Type Consistency</p>
              <p className={`mt-1 font-mono text-xl font-bold tabular-nums ${scoreColor}`}>
                {report.metrics.type_consistency_pct.toFixed(1)}%
              </p>
            </div>
            <div className="glass-inset rounded-lg p-4">
              <p className="text-[11px] text-[#87939A]">Empty Columns</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                {report.metrics.empty_column_count}
              </p>
            </div>
            <div className="glass-inset rounded-lg p-4">
              <p className="text-[11px] text-[#87939A]">Constant Columns</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                {report.metrics.constant_column_count}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Transparent Score Calculation Breakdown */}
      <div className="glass-card rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Info size={17} className="text-[#315CFF] dark:text-[#7896FF]" />
          <span>How the Quality Score Was Calculated</span>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#172A3A]/10 bg-[#FFFFFF] dark:border-white/[0.08] dark:bg-[#0E1B26]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#172A3A]/10 bg-[#F4F2ED] text-[#172A3A] dark:border-white/[0.08] dark:bg-[#172A3A] dark:text-[#FFFFFF]">
              <tr>
                <th className="px-4 py-3 font-semibold">Criterion</th>
                <th className="px-4 py-3 font-semibold">Max Weight</th>
                <th className="px-4 py-3 font-semibold">Earned</th>
                <th className="px-4 py-3 font-semibold">Deduction</th>
                <th className="px-4 py-3 font-semibold">Explanation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#172A3A]/8 dark:divide-white/[0.06] text-[#536471] dark:text-[#B9C3CA]">
              {report.score_breakdown.map((item) => (
                <tr
                  key={item.criterion}
                  className="hover:bg-[#F4F2ED]/70 dark:hover:bg-[#172A3A]/55 transition-colors"
                >
                  <td className="px-4 py-2.5 font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
                    {item.criterion}
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums">{item.weight}</td>
                  <td className="px-4 py-2.5 font-mono font-bold text-[#315CFF] dark:text-[#7896FF] tabular-nums">
                    {item.earned.toFixed(1)}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[#C95C3A] dark:text-[#F28C6B] tabular-nums">
                    {item.penalty > 0 ? `-${item.penalty.toFixed(1)}` : "0.0"}
                  </td>
                  <td className="px-4 py-2.5">{item.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detected Issues List */}
      <div className="glass-card rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">
            Detected Data Quality Issues ({report.issues.length})
          </h3>
          <span className="text-xs text-[#87939A]">
            Potential anomalies are separated from confirmed invalid values
          </span>
        </div>

        {report.issues.length === 0 ? (
          <div className="flex items-center gap-3 rounded-lg border border-[#315CFF]/25 bg-[#315CFF]/10 p-4 text-xs text-[#315CFF] dark:border-[#315CFF]/40 dark:bg-[#315CFF]/20 dark:text-[#A3B8FF]">
            <CheckCircle2 size={18} className="shrink-0" />
            <span>No data quality issues or anomalies detected in this dataset.</span>
          </div>
        ) : (
          <div className="space-y-3">
            {report.issues.map((issue) => (
              <div key={issue.issue_id} className="glass-inset rounded-lg p-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="flex items-start gap-3">
                    {issue.severity === "Critical" ? (
                      <AlertCircle
                        size={18}
                        className="mt-0.5 shrink-0 text-[#9B2C2C] dark:text-[#FFB39E]"
                      />
                    ) : (
                      <AlertTriangle
                        size={18}
                        className="mt-0.5 shrink-0 text-[#C95C3A] dark:text-[#F28C6B]"
                      />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-xs font-bold">{issue.title}</h4>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${severityBadge(
                            issue.severity
                          )}`}
                        >
                          {issue.severity}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                            issue.is_confirmed_error
                              ? "border-[#B94A48]/35 bg-[#B94A48]/10 text-[#9B2C2C] dark:border-[#F28C6B]/40 dark:bg-[#3B1E1F]/70 dark:text-[#FFB39E]"
                              : "border-[#172A3A]/12 bg-[#FFFFFF] text-[#536471] dark:border-white/[0.1] dark:bg-[#172A3A] dark:text-[#B9C3CA]"
                          }`}
                        >
                          {issue.is_confirmed_error
                            ? "Confirmed Issue"
                            : "Potential Issue (Review)"}
                        </span>
                        {issue.column && (
                          <span className="rounded-md border border-[#172A3A]/12 bg-[#FFFFFF] px-2 py-0.5 font-mono text-[10px] text-[#172A3A] dark:border-white/[0.1] dark:bg-[#132331] dark:text-[#FFFFFF]">
                            {issue.column}
                          </span>
                        )}
                      </div>

                      <p className="mt-1.5 text-xs text-[#536471] dark:text-[#B9C3CA]">
                        {issue.description} Affected: {issue.affected_count.toLocaleString()} (
                        {issue.affected_pct}%).
                      </p>
                      <p className="mt-1 text-[11px] text-[#536471] dark:text-[#B9C3CA]">
                        <span className="font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
                          Recommended:{" "}
                        </span>
                        {issue.recommended_action}
                      </p>
                    </div>
                  </div>

                  {issue.available_actions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      {issue.available_actions.map((act) => (
                        <button
                          key={act}
                          type="button"
                          onClick={() =>
                            onQueueFix({
                              action: act,
                              column:
                                act === "remove_duplicates" || act === "remove_empty_columns"
                                  ? null
                                  : issue.column,
                            })
                          }
                          className="btn-cobalt inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
                        >
                          <Wand2 size={11} />
                          <span>{ACTION_LABELS[act] ?? act}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
