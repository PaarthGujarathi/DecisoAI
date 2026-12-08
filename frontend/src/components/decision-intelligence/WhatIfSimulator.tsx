import { type FormEvent, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  Database,
  Play,
  TrendingUp,
} from "lucide-react";
import {
  simulateWhatIf,
  type WhatIfResponse,
} from "../../services/mlApi";
import type { SimulatorContext } from "../../services/analyticsApi";
import { useDataset } from "../../hooks/useDataset";

function buildInitialForm(simContext?: SimulatorContext | null) {
  if (!simContext?.available) {
    return {
      product: "Laptop",
      category: "Electronics",
      current_cost: 520,
      current_price: 850,
      proposed_cost: 520,
      proposed_price: 900,
      region: "West",
      month: "2025-12",
    };
  }
  const nextCost =
    simContext.avg_cost !== null && simContext.avg_cost > 0
      ? Math.round(simContext.avg_cost)
      : 520;
  const nextPrice =
    simContext.avg_price !== null && simContext.avg_price > 0
      ? Math.round(simContext.avg_price)
      : 850;
  return {
    product: simContext.products[0] ?? "Laptop",
    category: simContext.categories[0] ?? "Electronics",
    region: simContext.regions[0] ?? "West",
    month: simContext.latest_month ?? "2025-12",
    current_cost: nextCost,
    proposed_cost: nextCost,
    current_price: nextPrice,
    proposed_price: Math.round(nextPrice * 1.05),
  };
}

function WhatIfSimulator() {
  const { activeDataset, dashboardData } = useDataset();
  const simContext = dashboardData?.simulator_context;
  const contextKey = `${activeDataset?.dataset_id ?? "none"}-${Boolean(simContext?.available)}`;

  return (
    <WhatIfSimulatorInner
      key={contextKey}
      activeFilename={activeDataset?.filename ?? null}
      simContext={simContext}
    />
  );
}

function WhatIfSimulatorInner({
  activeFilename,
  simContext,
}: {
  activeFilename: string | null;
  simContext?: SimulatorContext | null;
}) {
  const [form, setForm] = useState(() => buildInitialForm(simContext));
  const [result, setResult] = useState<WhatIfResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function applyDatasetDefaults() {
    if (!simContext?.available) return;
    setForm(buildInitialForm(simContext));
    setResult(null);
  }

  function updateField(
    field: keyof typeof form,
    value: string | number
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await simulateWhatIf(form);
      setResult(response);
    } catch (err) {
      console.error(err);
      setError(
        "Unable to run the simulation. Make sure the backend is running."
      );
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "glass-input mt-2 w-full rounded-lg px-4 py-3 text-sm font-medium placeholder:text-[#87939A]";

  const labelClass =
    "text-xs font-bold uppercase tracking-wide text-[#536471] dark:text-[#B9C3CA]";

  return (
    <div className="space-y-6 text-[#172A3A] dark:text-[#FFFFFF]">
      <datalist id="sim-products">
        {(simContext?.products ?? []).map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
      <datalist id="sim-categories">
        {(simContext?.categories ?? []).map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <datalist id="sim-regions">
        {(simContext?.regions ?? []).map((r) => (
          <option key={r} value={r} />
        ))}
      </datalist>

      {/* Simulator Form */}
      <div className="glass-card relative overflow-hidden rounded-xl">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#315CFF]" />

        {/* Header */}
        <div className="border-b border-[#172A3A]/8 bg-[#F4F2ED]/60 px-6 py-6 dark:border-white/[0.08] dark:bg-white/[0.02] md:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#172A3A] text-[#FFFFFF] dark:bg-[#315CFF]">
                <TrendingUp size={20} />
              </div>

              <div>
                <h2 className="text-2xl font-bold tracking-tight">
                  What-If Simulator
                </h2>

                <p className="mt-1 max-w-2xl text-sm leading-6 text-[#536471] dark:text-[#B9C3CA]">
                  Compare your current business decision against a proposed
                  scenario using the demand prediction model.
                </p>
              </div>
            </div>

            {activeFilename && simContext?.available && (
              <button
                type="button"
                onClick={applyDatasetDefaults}
                className="btn-glass-secondary inline-flex w-fit items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold"
              >
                <Database size={14} className="text-[#315CFF] dark:text-[#7896FF]" />
                <span>Sync from {activeFilename}</span>
              </button>
            )}
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 md:p-8">
          <div className="mb-6">
            <h3 className="text-sm font-bold">Decision Inputs</h3>

            <p className="mt-1 text-xs text-[#87939A]">
              Enter the current situation and the scenario you want to test.
              {activeFilename && simContext?.available
                ? ` Inputs pre-synced from active dataset "${activeFilename}".`
                : ""}
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {/* Product */}
            <div>
              <label className={labelClass}>Product</label>

              <input
                list="sim-products"
                value={form.product}
                onChange={(e) => updateField("product", e.target.value)}
                className={inputClass}
                placeholder="e.g. Laptop"
              />
            </div>

            {/* Category */}
            <div>
              <label className={labelClass}>Category</label>

              <input
                list="sim-categories"
                value={form.category}
                onChange={(e) => updateField("category", e.target.value)}
                className={inputClass}
                placeholder="e.g. Electronics"
              />
            </div>

            {/* Current Cost */}
            <div>
              <label className={labelClass}>Current Cost</label>

              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#87939A]">
                  ₹
                </span>

                <input
                  type="number"
                  value={form.current_cost}
                  onChange={(e) =>
                    updateField("current_cost", Number(e.target.value))
                  }
                  className={`${inputClass} pl-9`}
                />
              </div>
            </div>

            {/* Current Price */}
            <div>
              <label className={labelClass}>Current Price</label>

              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#87939A]">
                  ₹
                </span>

                <input
                  type="number"
                  value={form.current_price}
                  onChange={(e) =>
                    updateField("current_price", Number(e.target.value))
                  }
                  className={`${inputClass} pl-9`}
                />
              </div>
            </div>

            {/* Divider */}
            <div className="md:col-span-2">
              <div className="my-2 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#172A3A]/10 dark:bg-white/[0.1]" />

                <span className="text-xs font-bold uppercase tracking-wider text-[#315CFF] dark:text-[#F28C6B]">
                  Proposed Scenario
                </span>

                <div className="h-px flex-1 bg-[#172A3A]/10 dark:bg-white/[0.1]" />
              </div>
            </div>

            {/* Proposed Cost */}
            <div>
              <label className={labelClass}>Proposed Cost</label>

              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#87939A]">
                  ₹
                </span>

                <input
                  type="number"
                  value={form.proposed_cost}
                  onChange={(e) =>
                    updateField("proposed_cost", Number(e.target.value))
                  }
                  className={`${inputClass} pl-9`}
                />
              </div>
            </div>

            {/* Proposed Price */}
            <div>
              <label className={labelClass}>Proposed Price</label>

              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#87939A]">
                  ₹
                </span>

                <input
                  type="number"
                  value={form.proposed_price}
                  onChange={(e) =>
                    updateField("proposed_price", Number(e.target.value))
                  }
                  className={`${inputClass} pl-9`}
                />
              </div>
            </div>

            {/* Region */}
            <div>
              <label className={labelClass}>Region</label>

              <input
                list="sim-regions"
                value={form.region}
                onChange={(e) => updateField("region", e.target.value)}
                className={inputClass}
                placeholder="e.g. West"
              />
            </div>

            {/* Month */}
            <div>
              <label className={labelClass}>Month</label>

              <input
                type="month"
                value={form.month}
                onChange={(e) => updateField("month", e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="mt-6 flex items-start gap-3 rounded-lg border border-[#F28C6B]/55 bg-[#FFF8F5] p-4 text-[#9A3F22] dark:border-[#F28C6B]/40 dark:bg-[#2A191B] dark:text-[#F28C6B]">
              <CircleAlert size={18} className="mt-0.5 shrink-0" />

              <div>
                <p className="text-sm font-semibold">Simulation failed</p>
                <p className="mt-1 text-xs">{error}</p>
              </div>
            </div>
          )}

          {/* Button */}
          <div className="mt-8 flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="btn-cobalt inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Play size={16} />

              {loading ? "Running Simulation..." : "Run What-If Simulation"}

              {!loading && <ArrowRight size={16} />}
            </button>
          </div>
        </form>
      </div>

      {/* Results */}
      {result && (
        <div className="glass-card relative overflow-hidden rounded-xl">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#315CFF]" />

          {/* Result Header */}
          <div className="border-b border-[#172A3A]/10 dark:border-white/[0.08] px-6 py-6 md:px-8">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#87939A]">
                  Simulation Result
                </p>

                <h2 className="mt-1 text-2xl font-bold">{result.product}</h2>

                <p className="mt-1 text-sm text-[#536471] dark:text-[#B9C3CA]">
                  AI-powered scenario comparison
                </p>
              </div>

              <RecommendationBadge recommendation={result.recommendation} />
            </div>
          </div>

          {/* Main Metrics */}
          <div className="grid gap-4 p-6 md:grid-cols-2 md:p-8 lg:grid-cols-4">
            <Metric
              label="Current Profit"
              value={`₹${result.current_profit.toLocaleString()}`}
            />

            <Metric
              label="Proposed Profit"
              value={`₹${result.proposed_profit.toLocaleString()}`}
              highlighted
            />

            <Metric
              label="Profit Change"
              value={`₹${result.profit_change.toLocaleString()}`}
              positive={result.profit_change > 0}
              negative={result.profit_change < 0}
            />

            <Metric
              label="Profit Change %"
              value={`${result.profit_change_percent}%`}
              positive={result.profit_change_percent > 0}
              negative={result.profit_change_percent < 0}
            />
          </div>

          {/* Recommendation */}
          <div className="px-6 pb-6 md:px-8">
            <div className="rounded-xl border border-[#315CFF]/25 bg-[#315CFF]/[0.06] p-5 dark:border-[#315CFF]/35 dark:bg-[#315CFF]/15">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  size={20}
                  className="mt-0.5 shrink-0 text-[#315CFF] dark:text-[#7896FF]"
                />

                <div>
                  <p className="text-sm font-bold">Recommendation Reason</p>

                  <p className="mt-1 text-sm leading-6 text-[#536471] dark:text-[#F4F2ED]">
                    {result.reason}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Additional Metrics */}
          <div className="border-t border-[#172A3A]/8 bg-[#F4F2ED]/65 p-6 dark:border-white/[0.08] dark:bg-white/[0.02] md:p-8">
            <div className="mb-5">
              <h3 className="text-sm font-bold">Demand &amp; Revenue Impact</h3>

              <p className="mt-1 text-xs text-[#87939A]">
                Estimated effect of the proposed decision.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Metric label="Current Demand" value={`${result.current_quantity}`} />

              <Metric label="Proposed Demand" value={`${result.proposed_quantity}`} />

              <Metric
                label="Revenue Change"
                value={`₹${result.revenue_change.toLocaleString()}`}
                positive={result.revenue_change > 0}
                negative={result.revenue_change < 0}
              />

              <Metric
                label="Proposed Revenue"
                value={`₹${result.proposed_revenue.toLocaleString()}`}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RecommendationBadge({ recommendation }: { recommendation: string }) {
  const isRecommended = recommendation === "RECOMMENDED";
  const isNotRecommended = recommendation === "NOT RECOMMENDED";

  return (
    <div
      className={`inline-flex w-fit items-center gap-2 rounded-lg border px-4 py-2 text-xs font-bold ${
        isRecommended
          ? "border-[#315CFF]/25 bg-[#315CFF]/10 text-[#315CFF] dark:border-[#315CFF]/40 dark:bg-[#315CFF]/20 dark:text-[#A3B8FF]"
          : isNotRecommended
          ? "border-[#F28C6B]/55 bg-[#F28C6B]/18 text-[#9A3F22] dark:border-[#F28C6B]/40 dark:bg-[#F28C6B]/16 dark:text-[#F28C6B]"
          : "border-[#172A3A]/12 bg-[#F4F2ED] text-[#172A3A] dark:border-white/[0.12] dark:bg-[#172A3A] dark:text-[#FFFFFF]"
      }`}
    >
      {isRecommended && <CheckCircle2 size={15} />}
      {isNotRecommended && <CircleAlert size={15} />}
      {recommendation}
    </div>
  );
}

function Metric({
  label,
  value,
  positive,
  negative,
  highlighted,
}: {
  label: string;
  value: string;
  positive?: boolean;
  negative?: boolean;
  highlighted?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-5 ${
        highlighted
          ? "atelier-navy-card"
          : "glass-inset"
      }`}
    >
      <p className="text-[11px] font-bold uppercase tracking-wider text-[#87939A]">
        {label}
      </p>

      <p
        className={`mt-2 font-mono text-xl font-bold tabular-nums ${
          highlighted
            ? "text-[#F28C6B]"
            : positive
              ? "text-[#315CFF] dark:text-[#7896FF]"
              : negative
                ? "text-[#C95C3A] dark:text-[#F28C6B]"
                : "text-[#172A3A] dark:text-[#FFFFFF]"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

export default WhatIfSimulator;