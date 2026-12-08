import { type FormEvent, useState } from "react";
import { Sparkles, AlertCircle, CheckCircle2, ShieldAlert, ThumbsUp, ThumbsDown } from "lucide-react";
import { analyzeDecision } from "../../services/decisionApi";
import type { DecisionResponse } from "../../services/decisionApi";
import { useDataset } from "../../hooks/useDataset";

interface AIAdvisorProps {
  defaultContext?: string;
}

function AIAdvisor({ defaultContext = "" }: AIAdvisorProps) {
  const { activeDataset, dashboardData } = useDataset();
  const [question, setQuestion] = useState("");
  const [context, setContext] = useState(defaultContext);
  const [constraints, setConstraints] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DecisionResponse | null>(null);

  function handleFillDatasetContext() {
    if (!activeDataset) return;
    const parts: string[] = [
      `Dataset: ${activeDataset.filename} (${activeDataset.rows} rows, ${activeDataset.columns} columns, ${activeDataset.quality.completeness}% complete).`,
    ];
    if (dashboardData?.kpis) {
      const k = dashboardData.kpis;
      if (k.total_revenue.available && k.total_revenue.value !== null) {
        parts.push(`Total Revenue: ₹${k.total_revenue.value.toLocaleString("en-IN")}.`);
      }
      if (k.total_cost.available && k.total_cost.value !== null) {
        parts.push(`Total Cost: ₹${k.total_cost.value.toLocaleString("en-IN")}.`);
      }
      if (k.total_profit.available && k.total_profit.value !== null) {
        parts.push(`Total Profit: ₹${k.total_profit.value.toLocaleString("en-IN")}.`);
      }
      if (k.profit_margin.available && k.profit_margin.value !== null) {
        parts.push(`Profit Margin: ${k.profit_margin.value.toFixed(1)}%.`);
      }
    }
    if (dashboardData?.charts?.revenue_by_region?.[0]) {
      parts.push(`Top Region: ${dashboardData.charts.revenue_by_region[0].name}.`);
    }
    if (dashboardData?.charts?.revenue_by_category?.[0]) {
      parts.push(`Top Category: ${dashboardData.charts.revenue_by_category[0].name}.`);
    }
    if (dashboardData?.charts?.top_companies?.[0]) {
      parts.push(`Top Company: ${dashboardData.charts.top_companies[0].name}.`);
    }
    setContext(parts.join(" "));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await analyzeDecision({
        question,
        context,
        constraints: constraints
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean),
      });

      setResult(response);
    } catch (err) {
      console.error(err);
      setError("Failed to analyze decision. Ensure the backend server is running.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8 text-[#172A3A] dark:text-[#FFFFFF]">
      <div className="glass-card relative overflow-hidden rounded-xl p-6 md:p-8">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#315CFF]" />
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#315CFF] dark:text-[#7896FF]">
              <Sparkles size={15} />
              <span>AI Decision Analysis</span>
            </div>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight">
              Strategic AI Advisor
            </h2>
          </div>

          {activeDataset && (
            <button
              type="button"
              onClick={handleFillDatasetContext}
              className="btn-glass-secondary w-fit rounded-lg px-3.5 py-2 text-xs font-semibold"
            >
              Use Active Dataset Context
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#536471] dark:text-[#B9C3CA]">
              Decision Question
            </label>

            <input
              className="glass-input mt-2 w-full rounded-lg px-4 py-3 text-sm placeholder:text-[#87939A]"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. Which region or product category should we prioritize next quarter?"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#536471] dark:text-[#B9C3CA]">
              Context
            </label>

            <textarea
              rows={4}
              className="glass-input mt-2 w-full rounded-lg px-4 py-3 text-sm placeholder:text-[#87939A]"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Describe your business metrics, goals, or situation..."
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#536471] dark:text-[#B9C3CA]">
              Constraints
            </label>

            <input
              className="glass-input mt-2 w-full rounded-lg px-4 py-3 text-sm placeholder:text-[#87939A]"
              value={constraints}
              onChange={(e) => setConstraints(e.target.value)}
              placeholder="Low budget, Q2 deadline, Team of 5"
            />

            <p className="mt-2 text-xs text-[#87939A]">
              Separate constraints using commas.
            </p>
          </div>

          {error && (
            <div className="flex items-center gap-2.5 rounded-lg border border-[#F28C6B]/55 bg-[#FFF8F5] p-3.5 text-xs text-[#9A3F22] dark:border-[#F28C6B]/40 dark:bg-[#2A191B] dark:text-[#F28C6B]">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="btn-cobalt rounded-lg px-6 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Analyzing..." : "Analyze Decision"}
            </button>
          </div>
        </form>
      </div>

      {result && (
        <div className="glass-card space-y-6 rounded-xl p-6 md:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-[#172A3A]/10 dark:border-white/[0.08] pb-5 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#315CFF] dark:text-[#7896FF]">
                <CheckCircle2 size={15} />
                <span>AI Recommendation</span>
              </div>
              <p className="mt-2 text-base leading-relaxed">
                {result.recommendation}
              </p>
            </div>

            <div className="atelier-navy-card shrink-0 rounded-lg px-5 py-3 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#87939A]">
                Confidence
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-[#F28C6B] tabular-nums">
                {result.confidence}%
              </p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <div className="rounded-xl border border-[#315CFF]/25 bg-[#315CFF]/[0.06] p-5 dark:border-[#315CFF]/35 dark:bg-[#315CFF]/15">
              <div className="flex items-center gap-2 text-sm font-bold text-[#315CFF] dark:text-[#A3B8FF]">
                <ThumbsUp size={16} />
                <h3>Pros</h3>
              </div>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-relaxed text-[#172A3A] dark:text-[#F4F2ED]">
                {result.pros.length > 0 ? (
                  result.pros.map((pro, index) => <li key={index}>{pro}</li>)
                ) : (
                  <li className="text-[#87939A]">No pros listed.</li>
                )}
              </ul>
            </div>

            <div className="rounded-xl border border-[#F28C6B]/45 bg-[#F28C6B]/12 p-5 dark:border-[#F28C6B]/35 dark:bg-[#F28C6B]/10">
              <div className="flex items-center gap-2 text-sm font-bold text-[#9A3F22] dark:text-[#F28C6B]">
                <ThumbsDown size={16} />
                <h3>Cons</h3>
              </div>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-relaxed text-[#172A3A] dark:text-[#F4F2ED]">
                {result.cons.length > 0 ? (
                  result.cons.map((con, index) => <li key={index}>{con}</li>)
                ) : (
                  <li className="text-[#87939A]">No cons listed.</li>
                )}
              </ul>
            </div>

            <div className="rounded-xl border border-[#172A3A]/14 bg-[#F4F2ED] p-5 dark:border-white/[0.1] dark:bg-[#172A3A]">
              <div className="flex items-center gap-2 text-sm font-bold text-[#172A3A] dark:text-[#FFFFFF]">
                <ShieldAlert size={16} className="text-[#C95C3A] dark:text-[#F28C6B]" />
                <h3>Risks</h3>
              </div>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-relaxed text-[#172A3A] dark:text-[#F4F2ED]">
                {result.risks.length > 0 ? (
                  result.risks.map((risk, index) => <li key={index}>{risk}</li>)
                ) : (
                  <li className="text-[#87939A]">No risks listed.</li>
                )}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AIAdvisor;