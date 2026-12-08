import { useState } from "react";
import {
  Calendar,
  Cpu,
  Filter,
  Layers,
  Play,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import { GlassBadge, GlassCard } from "../ui/GlassPrimitives";
import {
  fetchFilterValues,
  type AggregationType,
  type FilterValueItem,
  type ForecastConfigResponse,
  type ForecastFilter,
  type ForecastRunRequest,
  type FrequencyType,
  type HorizonType,
  type MissingStrategyType,
} from "../../services/forecastApi";

interface FilterRowDraft {
  id: string;
  column: string;
  value: string;
}

interface ForecastBuilderPanelProps {
  config: ForecastConfigResponse;
  isRunning: boolean;
  onRunForecast: (request: ForecastRunRequest) => void;
}

export default function ForecastBuilderPanel({
  config,
  isRunning,
  onRunForecast,
}: ForecastBuilderPanelProps) {
  const [dateColumn, setDateColumn] = useState<string>(
    config.defaults.date_column ?? config.date_columns[0]?.column ?? ""
  );
  const [targetColumn, setTargetColumn] = useState<string>(
    config.defaults.target_column ?? config.target_columns[0]?.column ?? ""
  );
  const [frequency, setFrequency] = useState<FrequencyType>(
    config.defaults.frequency ?? "monthly"
  );
  const [horizon, setHorizon] = useState<HorizonType>(
    config.defaults.horizon ?? "1y"
  );
  const [groupBy, setGroupBy] = useState<string>("");
  const [groupValue, setGroupValue] = useState<string>("");
  const [aggregation, setAggregation] = useState<AggregationType>("auto");
  const [missingStrategy, setMissingStrategy] = useState<MissingStrategyType>("auto");
  const [includeXgboost, setIncludeXgboost] = useState<boolean>(true);
  const [forceRetrain, setForceRetrain] = useState<boolean>(false);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [filterRows, setFilterRows] = useState<FilterRowDraft[]>([]);
  const [valueOptionsByDim, setValueOptionsByDim] = useState<Record<string, FilterValueItem[]>>({});

  const loadValuesForDimension = async (
    dimension: string,
    activeDrafts: FilterRowDraft[]
  ) => {
    if (!dimension) return;
    const otherFilters: ForecastFilter[] = activeDrafts
      .filter((r) => r.column !== dimension && r.column && r.value)
      .map((r) => ({ column: r.column, values: [r.value] }));
    try {
      const res = await fetchFilterValues(dimension, otherFilters, config.dataset_id);
      setValueOptionsByDim((prev) => ({ ...prev, [dimension]: res.values }));
    } catch {
      const fallback = config.dimension_columns.find((d) => d.column === dimension);
      if (fallback) {
        setValueOptionsByDim((prev) => ({
          ...prev,
          [dimension]: fallback.sample_values.map((v) => ({ value: v, count: 0 })),
        }));
      }
    }
  };

  const handleAddFilter = () => {
    const usedCols = new Set(filterRows.map((r) => r.column));
    const nextDim =
      config.dimension_columns.find((d) => !usedCols.has(d.column))?.column ??
      config.dimension_columns[0]?.column ??
      "";
    if (!nextDim) return;
    const newRow: FilterRowDraft = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      column: nextDim,
      value: "",
    };
    const nextRows = [...filterRows, newRow];
    setFilterRows(nextRows);
    void loadValuesForDimension(nextDim, nextRows);
  };

  const handleFilterColumnChange = (id: string, newColumn: string) => {
    const nextRows = filterRows.map((r) =>
      r.id === id ? { ...r, column: newColumn, value: "" } : r
    );
    setFilterRows(nextRows);
    void loadValuesForDimension(newColumn, nextRows);
  };

  const handleFilterValueChange = (id: string, newValue: string) => {
    const nextRows = filterRows.map((r) =>
      r.id === id ? { ...r, value: newValue } : r
    );
    setFilterRows(nextRows);
  };

  const handleRemoveFilter = (id: string) => {
    setFilterRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSubmit = (retrainOverride?: boolean) => {
    if (!targetColumn) return;
    const groupedFilters = new Map<string, string[]>();
    for (const row of filterRows) {
      if (!row.column || !row.value) continue;
      const existing = groupedFilters.get(row.column) ?? [];
      if (!existing.includes(row.value)) existing.push(row.value);
      groupedFilters.set(row.column, existing);
    }
    const filters: ForecastFilter[] = Array.from(groupedFilters.entries()).map(
      ([column, values]) => ({ column, values })
    );

    onRunForecast({
      dataset_id: config.dataset_id,
      date_column: dateColumn || null,
      target_column: targetColumn,
      frequency,
      horizon,
      group_by: groupBy || null,
      group_value: groupBy && groupValue ? groupValue : null,
      filters,
      aggregation,
      missing_strategy: missingStrategy,
      include_xgboost: includeXgboost,
      force_retrain: retrainOverride ?? forceRetrain,
      include_ai_insights: true,
    });
  };

  const inputClass =
    "w-full rounded-lg border border-[#172A3A]/15 bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#172A3A] outline-none transition-colors focus:border-[#315CFF] dark:border-white/[0.12] dark:bg-[#0D1A26] dark:text-[#FFFFFF] dark:focus:border-[#315CFF]";

  return (
    <GlassCard glowTop className="p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#315CFF]/12 text-[#315CFF] dark:bg-[#315CFF]/20 dark:text-[#A3B8FF]">
            <SlidersHorizontal size={18} />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-tight text-[#172A3A] dark:text-[#FFFFFF]">
              Custom Forecast Builder
            </h2>
            <p className="text-xs text-[#87939A]">
              Configure target KPI, granular filters, calendar frequency, and ML training horizon
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <GlassBadge tone="default">
            <Layers size={12} />
            {config.row_count.toLocaleString()} rows
          </GlassBadge>
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="rounded-lg border border-[#172A3A]/12 px-3 py-1.5 text-xs font-semibold text-[#172A3A] transition-colors hover:bg-[#F4F2ED] dark:border-white/[0.12] dark:text-[#FFFFFF] dark:hover:bg-white/[0.06]"
          >
            {showAdvanced ? "Hide Advanced" : "Advanced Settings"}
          </button>
        </div>
      </div>

      {/* Primary Builder Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#87939A]">
            Target Metric
          </label>
          <select
            aria-label="Target Metric"
            value={targetColumn}
            onChange={(e) => setTargetColumn(e.target.value)}
            className={inputClass}
          >
            {config.target_columns.map((t) => (
              <option key={t.column} value={t.column}>
                {t.label} {t.recommended ? "• Recommended" : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#87939A]">
            Date Column
          </label>
          <div className="relative">
            <select
              aria-label="Date Column"
              value={dateColumn}
              onChange={(e) => setDateColumn(e.target.value)}
              className={inputClass}
            >
              {config.date_columns.map((d) => (
                <option key={d.column} value={d.column}>
                  {d.label} ({d.min_date?.slice(0, 7)} → {d.max_date?.slice(0, 7)})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#87939A]">
            Forecast Frequency
          </label>
          <select
            aria-label="Forecast Frequency"
            value={frequency}
            onChange={(e) => setFrequency(e.target.value as FrequencyType)}
            className={inputClass}
          >
            {config.frequencies.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label} ({f.available_periods} periods{f.eligible ? "" : " • low history"})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#87939A]">
            Forecast Horizon
          </label>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {config.horizons.map((h) => {
              const active = horizon === h.value;
              return (
                <button
                  key={h.value}
                  type="button"
                  onClick={() => setHorizon(h.value)}
                  className={`rounded-lg border px-2 py-2 text-xs font-bold uppercase transition-colors ${
                    active
                      ? "border-[#315CFF] bg-[#315CFF] text-white shadow-sm"
                      : "border-[#172A3A]/12 bg-[#FFFFFF] text-[#172A3A] hover:border-[#315CFF]/50 dark:border-white/[0.12] dark:bg-[#0D1A26] dark:text-[#D5DCE0]"
                  }`}
                >
                  {h.value}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Grouping & Multi-Filter Controls */}
      <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#172A3A]/10 pt-5 dark:border-white/[0.08] lg:grid-cols-12">
        <div className="lg:col-span-4">
          <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#87939A]">
            <Calendar size={12} />
            Grouping Dimension (Optional)
          </label>
          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Grouping Dimension"
              value={groupBy}
              onChange={(e) => {
                const nextGroup = e.target.value;
                setGroupBy(nextGroup);
                setGroupValue("");
                if (nextGroup) {
                  void loadValuesForDimension(nextGroup, filterRows);
                }
              }}
              className={inputClass}
            >
              <option value="">All Segments (No Split)</option>
              {config.dimension_columns.map((d) => (
                <option key={d.column} value={d.column}>
                  {d.label} ({d.unique_count})
                </option>
              ))}
            </select>
            <select
              aria-label="Group Focus Value"
              value={groupValue}
              disabled={!groupBy}
              onChange={(e) => setGroupValue(e.target.value)}
              className={`${inputClass} disabled:opacity-50`}
            >
              <option value="">Show Breakdown</option>
              {(valueOptionsByDim[groupBy] ?? []).map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.value} {opt.count > 0 ? `(${opt.count})` : ""}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="lg:col-span-8">
          <div className="mb-1.5 flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#87939A]">
              <Filter size={12} />
              Multi-Dimensional Filters ({filterRows.length})
            </label>
            <button
              type="button"
              onClick={handleAddFilter}
              disabled={config.dimension_columns.length === 0}
              className="inline-flex items-center gap-1 rounded-md border border-[#315CFF]/30 bg-[#315CFF]/10 px-2.5 py-1 text-[11px] font-semibold text-[#315CFF] transition-colors hover:bg-[#315CFF]/18 disabled:opacity-40 dark:text-[#A3B8FF]"
            >
              <Plus size={12} />
              Add Filter
            </button>
          </div>

          {filterRows.length === 0 ? (
            <div className="glass-inset flex items-center justify-between rounded-lg px-3 py-2 text-xs text-[#87939A]">
              <span>
                Forecasting overall business totals. Add stacked filters (e.g., Product + Region) for granular predictions.
              </span>
            </div>
          ) : (
            <div className="space-y-2">
              {filterRows.map((row) => {
                const dimValues = valueOptionsByDim[row.column] ?? [];
                return (
                  <div key={row.id} className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Filter Column"
                      value={row.column}
                      onChange={(e) => handleFilterColumnChange(row.id, e.target.value)}
                      className={`${inputClass} sm:w-48`}
                    >
                      {config.dimension_columns.map((d) => (
                        <option key={d.column} value={d.column}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                    <span className="text-xs font-bold text-[#87939A]">=</span>
                    <select
                      aria-label="Filter Value"
                      value={row.value}
                      onChange={(e) => handleFilterValueChange(row.id, e.target.value)}
                      className={`${inputClass} flex-1 min-w-[160px]`}
                    >
                      <option value="">Select value...</option>
                      {dimValues.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.value} {item.count > 0 ? `(${item.count} rows)` : ""}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleRemoveFilter(row.id)}
                      title="Remove filter"
                      className="rounded-lg border border-[#172A3A]/12 p-2 text-[#87939A] transition-colors hover:border-[#F28C6B] hover:text-[#F28C6B] dark:border-white/[0.12]"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Advanced ML Options */}
      {showAdvanced && (
        <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-[#172A3A]/10 bg-[#F4F2ED]/60 p-4 dark:border-white/[0.08] dark:bg-[#0D1A26]/70 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#87939A]">
              Aggregation Method
            </label>
            <select
              value={aggregation}
              onChange={(e) => setAggregation(e.target.value as AggregationType)}
              className={inputClass}
            >
              <option value="auto">Auto (Sum volumes / Mean rates)</option>
              <option value="sum">Sum per period</option>
              <option value="mean">Mean (Average) per period</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#87939A]">
              Missing Periods Handling
            </label>
            <select
              value={missingStrategy}
              onChange={(e) => setMissingStrategy(e.target.value as MissingStrategyType)}
              className={inputClass}
            >
              <option value="auto">Auto (Zero-fill sums / Interpolate rates)</option>
              <option value="zero">Zero-fill missing periods</option>
              <option value="interpolate">Linear interpolation</option>
            </select>
          </div>
          <div className="flex flex-col justify-center gap-2 pt-1">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#172A3A] dark:text-[#D5DCE0]">
              <input
                type="checkbox"
                checked={includeXgboost}
                onChange={(e) => setIncludeXgboost(e.target.checked)}
                className="h-4 w-4 rounded accent-[#315CFF]"
              />
              Enable XGBoost Gradient Boosting
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#172A3A] dark:text-[#D5DCE0]">
              <input
                type="checkbox"
                checked={forceRetrain}
                onChange={(e) => setForceRetrain(e.target.checked)}
                className="h-4 w-4 rounded accent-[#315CFF]"
              />
              Bypass Cache & Retrain Models
            </label>
          </div>
        </div>
      )}

      {/* Action Footer */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#172A3A]/10 pt-4 dark:border-white/[0.08]">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#87939A]">
          <Cpu size={14} className="text-[#315CFF]" />
          <span>
            Evaluates Naive, ARIMA/SARIMA, Prophet{includeXgboost ? ", and XGBoost" : ""} with rolling-origin validation &amp; Gemini insights
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={isRunning || !targetColumn}
            onClick={() => handleSubmit(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#172A3A]/15 px-3.5 py-2 text-xs font-semibold text-[#172A3A] transition-colors hover:bg-[#F4F2ED] disabled:opacity-50 dark:border-white/[0.12] dark:text-[#FFFFFF] dark:hover:bg-white/[0.06]"
          >
            <RefreshCw size={13} className={isRunning ? "animate-spin" : ""} />
            Retrain
          </button>
          <button
            type="button"
            disabled={isRunning || !targetColumn}
            onClick={() => handleSubmit(false)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#315CFF] px-5 py-2 text-xs font-bold text-white shadow-sm transition-all hover:bg-[#244CE6] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRunning ? (
              <>
                <Sparkles size={14} className="animate-pulse" />
                Training ML Models...
              </>
            ) : (
              <>
                <Play size={14} />
                Run ML Forecast
              </>
            )}
          </button>
        </div>
      </div>
    </GlassCard>
  );
}
