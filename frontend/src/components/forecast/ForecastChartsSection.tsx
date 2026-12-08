import { useState } from "react";
import type { EChartsOption } from "echarts-for-react";
import DarkChartCard from "../charts/DarkChartCard";
import { useTheme } from "../../hooks/useTheme";
import { GlassBadge } from "../ui/GlassPrimitives";
import type { ForecastResultResponse } from "../../services/forecastApi";

interface ForecastChartsSectionProps {
  result: ForecastResultResponse;
}

function formatCompactMetric(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export default function ForecastChartsSection({ result }: ForecastChartsSectionProps) {
  const { isDark } = useTheme();
  const [chartMode, setChartMode] = useState<"confidence" | "scenarios">("confidence");

  const textMuted = "#87939A";
  const actualColor = isDark ? "#F4F2ED" : "#172A3A";
  const gridBorder = isDark ? "rgba(255,255,255,0.08)" : "rgba(23,42,58,0.09)";
  const tooltipBg = isDark ? "#0D1A26" : "#FFFFFF";
  const tooltipText = isDark ? "#FFFFFF" : "#172A3A";

  const histLen = result.historical.length;
  const fcLen = result.forecast.length;
  const labels = [
    ...result.historical.map((h) => h.label),
    ...result.forecast.map((f) => f.label),
  ];

  // Bridge predicted line cleanly from the last actual point
  const actualSeries: (number | null)[] = [
    ...result.historical.map((h) => h.actual),
    ...Array(fcLen).fill(null),
  ];

  const lastActual = histLen > 0 ? result.historical[histLen - 1].actual : null;
  const expectedSeries: (number | null)[] = [
    ...Array(Math.max(0, histLen - 1)).fill(null),
    ...(lastActual !== null ? [lastActual] : []),
    ...result.forecast.map((f) => f.predicted),
  ];

  const base95: (number | null)[] = [
    ...Array(histLen).fill(null),
    ...result.forecast.map((f) => f.lower_95),
  ];
  const band95: (number | null)[] = [
    ...Array(histLen).fill(null),
    ...result.forecast.map((f) => Math.max(0, Number((f.upper_95 - f.lower_95).toFixed(2)))),
  ];
  const base80: (number | null)[] = [
    ...Array(histLen).fill(null),
    ...result.forecast.map((f) => f.lower_80),
  ];
  const band80: (number | null)[] = [
    ...Array(histLen).fill(null),
    ...result.forecast.map((f) => Math.max(0, Number((f.upper_80 - f.lower_80).toFixed(2)))),
  ];

  const bestSeries: (number | null)[] = [
    ...Array(Math.max(0, histLen - 1)).fill(null),
    ...(lastActual !== null ? [lastActual] : []),
    ...result.forecast.map((f) => f.best_case),
  ];
  const worstSeries: (number | null)[] = [
    ...Array(Math.max(0, histLen - 1)).fill(null),
    ...(lastActual !== null ? [lastActual] : []),
    ...result.forecast.map((f) => f.worst_case),
  ];

  const mainOption: EChartsOption = {
    tooltip: {
      trigger: "axis",
      backgroundColor: tooltipBg,
      borderColor: gridBorder,
      textStyle: { color: tooltipText, fontSize: 12 },
      formatter: (params: unknown) => {
        const list = Array.isArray(params) ? params : [];
        if (list.length === 0) return "";
        const idx = Number(list[0].dataIndex ?? 0);
        const title = labels[idx] ?? "";
        if (idx < histLen) {
          const h = result.historical[idx];
          return `
            <div style="font-weight:700;margin-bottom:4px">${title} (Historical)</div>
            <div>Actual: <b>${h.actual.toLocaleString(undefined, { maximumFractionDigits: 2 })}</b></div>
            ${h.is_imputed ? '<div style="color:#F28C6B;font-size:11px">Missing period filled</div>' : ""}
          `;
        }
        const f = result.forecast[idx - histLen];
        if (!f) return "";
        return `
          <div style="font-weight:700;margin-bottom:4px">${f.label} (Forecast)</div>
          <div>Expected: <b style="color:#315CFF">${f.predicted.toLocaleString(undefined, { maximumFractionDigits: 2 })}</b></div>
          <div>Best Case (U80): <b style="color:#F28C6B">${f.best_case.toLocaleString(undefined, { maximumFractionDigits: 2 })}</b></div>
          <div>Worst Case (L80): <b>${f.worst_case.toLocaleString(undefined, { maximumFractionDigits: 2 })}</b></div>
          <div style="color:#87939A;font-size:11px;margin-top:3px">95% CI: ${f.lower_95.toLocaleString()} – ${f.upper_95.toLocaleString()}</div>
        `;
      },
    },
    legend: {
      bottom: 0,
      textStyle: { color: textMuted, fontSize: 11 },
      data:
        chartMode === "confidence"
          ? ["Historical Actual", "Expected Forecast"]
          : ["Historical Actual", "Best Case", "Expected Forecast", "Worst Case"],
    },
    grid: { left: 16, right: 18, top: 24, bottom: 44, containLabel: true },
    xAxis: {
      type: "category",
      data: labels,
      boundaryGap: false,
      axisLine: { lineStyle: { color: gridBorder } },
      axisLabel: { color: textMuted, fontSize: 11 },
    },
    yAxis: {
      type: "value",
      splitLine: { lineStyle: { color: gridBorder } },
      axisLabel: {
        color: textMuted,
        fontSize: 11,
        formatter: (v: number) => formatCompactMetric(v),
      },
    },
    series:
      chartMode === "confidence"
        ? [
            {
              name: "Lower 95",
              type: "line",
              data: base95,
              stack: "ci95",
              lineStyle: { opacity: 0 },
              symbol: "none",
              silent: true,
            },
            {
              name: "95% Confidence Band",
              type: "line",
              data: band95,
              stack: "ci95",
              lineStyle: { opacity: 0 },
              areaStyle: { color: "rgba(49, 92, 255, 0.10)" },
              symbol: "none",
              silent: true,
            },
            {
              name: "Lower 80",
              type: "line",
              data: base80,
              stack: "ci80",
              lineStyle: { opacity: 0 },
              symbol: "none",
              silent: true,
            },
            {
              name: "80% Confidence Band",
              type: "line",
              data: band80,
              stack: "ci80",
              lineStyle: { opacity: 0 },
              areaStyle: { color: "rgba(49, 92, 255, 0.20)" },
              symbol: "none",
              silent: true,
            },
            {
              name: "Historical Actual",
              type: "line",
              data: actualSeries,
              smooth: 0.2,
              symbolSize: 5,
              lineStyle: { width: 2.5, color: actualColor },
              itemStyle: { color: actualColor },
            },
            {
              name: "Expected Forecast",
              type: "line",
              data: expectedSeries,
              smooth: 0.2,
              symbolSize: 6,
              lineStyle: { width: 2.8, type: "dashed", color: "#315CFF" },
              itemStyle: { color: "#315CFF" },
            },
          ]
        : [
            {
              name: "Historical Actual",
              type: "line",
              data: actualSeries,
              smooth: 0.2,
              symbolSize: 5,
              lineStyle: { width: 2.5, color: actualColor },
              itemStyle: { color: actualColor },
            },
            {
              name: "Best Case",
              type: "line",
              data: bestSeries,
              smooth: 0.2,
              symbol: "none",
              lineStyle: { width: 2, type: "dotted", color: "#F28C6B" },
              itemStyle: { color: "#F28C6B" },
            },
            {
              name: "Expected Forecast",
              type: "line",
              data: expectedSeries,
              smooth: 0.2,
              symbolSize: 5,
              lineStyle: { width: 2.8, color: "#315CFF" },
              itemStyle: { color: "#315CFF" },
            },
            {
              name: "Worst Case",
              type: "line",
              data: worstSeries,
              smooth: 0.2,
              symbol: "none",
              lineStyle: { width: 2, type: "dotted", color: "#87939A" },
              itemStyle: { color: "#87939A" },
            },
          ],
  };

  const trainedModels = result.models.filter((m) => m.status === "trained" && m.smape !== null);
  const modelOption: EChartsOption = {
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      backgroundColor: tooltipBg,
      borderColor: gridBorder,
      textStyle: { color: tooltipText, fontSize: 12 },
    },
    grid: { left: 16, right: 20, top: 18, bottom: 28, containLabel: true },
    xAxis: {
      type: "category",
      data: trainedModels.map((m) => m.model_name.replace(" (Trend & Seasonality)", "")),
      axisLine: { lineStyle: { color: gridBorder } },
      axisLabel: { color: textMuted, fontSize: 11 },
    },
    yAxis: {
      type: "value",
      name: "sMAPE %",
      nameTextStyle: { color: textMuted, fontSize: 10 },
      splitLine: { lineStyle: { color: gridBorder } },
      axisLabel: { color: textMuted, fontSize: 11, formatter: "{value}%" },
    },
    series: [
      {
        name: "Validation sMAPE %",
        type: "bar",
        barMaxWidth: 42,
        data: trainedModels.map((m) => ({
          value: m.smape ?? 0,
          itemStyle: {
            color: m.is_champion ? "#315CFF" : isDark ? "#334A5E" : "#CBD3D9",
            borderRadius: [6, 6, 0, 0],
          },
        })),
      },
    ],
  };

  const secondaryOption: EChartsOption =
    result.segment_breakdown.length > 0
      ? {
          tooltip: {
            trigger: "axis",
            axisPointer: { type: "shadow" },
            backgroundColor: tooltipBg,
            borderColor: gridBorder,
            textStyle: { color: tooltipText, fontSize: 12 },
          },
          grid: { left: 16, right: 20, top: 16, bottom: 24, containLabel: true },
          xAxis: {
            type: "value",
            splitLine: { lineStyle: { color: gridBorder } },
            axisLabel: { color: textMuted, fontSize: 11, formatter: (v: number) => formatCompactMetric(v) },
          },
          yAxis: {
            type: "category",
            inverse: true,
            data: result.segment_breakdown.map((s) => s.segment),
            axisLine: { lineStyle: { color: gridBorder } },
            axisLabel: { color: textMuted, fontSize: 11 },
          },
          series: [
            {
              name: result.config.target_column,
              type: "bar",
              barMaxWidth: 22,
              data: result.segment_breakdown.map((s, idx) => ({
                value: s.total_value,
                itemStyle: {
                  color: idx === 0 ? "#F28C6B" : "#315CFF",
                  borderRadius: [0, 6, 6, 0],
                },
              })),
            },
          ],
        }
      : {
          tooltip: {
            trigger: "axis",
            axisPointer: { type: "shadow" },
            backgroundColor: tooltipBg,
            borderColor: gridBorder,
            textStyle: { color: tooltipText, fontSize: 12 },
          },
          legend: { bottom: 0, textStyle: { color: textMuted, fontSize: 11 } },
          grid: { left: 16, right: 20, top: 16, bottom: 38, containLabel: true },
          xAxis: {
            type: "category",
            data: result.yearly_summary.map((y) => String(y.year)),
            axisLine: { lineStyle: { color: gridBorder } },
            axisLabel: { color: textMuted, fontSize: 11 },
          },
          yAxis: {
            type: "value",
            splitLine: { lineStyle: { color: gridBorder } },
            axisLabel: { color: textMuted, fontSize: 11, formatter: (v: number) => formatCompactMetric(v) },
          },
          series: [
            {
              name: "Worst Case",
              type: "bar",
              data: result.yearly_summary.map((y) => y.worst_case_total),
              itemStyle: { color: "#87939A", borderRadius: [4, 4, 0, 0] },
            },
            {
              name: "Expected",
              type: "bar",
              data: result.yearly_summary.map((y) => y.total_predicted),
              itemStyle: { color: "#315CFF", borderRadius: [4, 4, 0, 0] },
            },
            {
              name: "Best Case",
              type: "bar",
              data: result.yearly_summary.map((y) => y.best_case_total),
              itemStyle: { color: "#F28C6B", borderRadius: [4, 4, 0, 0] },
            },
          ],
        };

  return (
    <div className="space-y-6">
      <DarkChartCard
        title="Historical Trajectory & ML Prediction Horizon"
        subtitle={`${result.data_quality.observed_periods} observed ${result.config.frequency} periods (${result.data_quality.date_min} to ${result.data_quality.date_max}) → ${result.steps_ahead}-step ${result.config.horizon.toUpperCase()} forecast by ${result.kpis.best_model_name}`}
        available={result.historical.length > 0 && result.forecast.length > 0}
        emptyMessage="Run a forecast to visualize historical and predicted trajectories."
        option={mainOption}
        height={375}
        headerBadge={
          <div className="inline-flex rounded-lg border border-[#172A3A]/12 bg-[#F4F2ED] p-0.5 dark:border-white/[0.12] dark:bg-[#0D1A26]">
            <button
              type="button"
              onClick={() => setChartMode("confidence")}
              className={`rounded-md px-3 py-1 text-[11px] font-semibold transition-colors ${
                chartMode === "confidence"
                  ? "bg-[#315CFF] text-white"
                  : "text-[#87939A] hover:text-[#172A3A] dark:hover:text-white"
              }`}
            >
              Confidence Corridors
            </button>
            <button
              type="button"
              onClick={() => setChartMode("scenarios")}
              className={`rounded-md px-3 py-1 text-[11px] font-semibold transition-colors ${
                chartMode === "scenarios"
                  ? "bg-[#315CFF] text-white"
                  : "text-[#87939A] hover:text-[#172A3A] dark:hover:text-white"
              }`}
            >
              Scenario Fan
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <DarkChartCard
          title="Model Accuracy Benchmark (Lower sMAPE = Better)"
          subtitle="Chronological holdout & rolling-origin cross-validation"
          available={trainedModels.length > 0}
          emptyMessage="No trained models available for accuracy comparison."
          option={modelOption}
          height={280}
          headerBadge={<GlassBadge tone="accent">Champion: {result.kpis.best_model_name}</GlassBadge>}
        />

        <DarkChartCard
          title={
            result.segment_breakdown.length > 0
              ? `Segment Contribution (${result.config.group_by})`
              : "Yearly Scenario Totals"
          }
          subtitle={
            result.segment_breakdown.length > 0
              ? `Historical breakdown across ${result.segment_breakdown.length} segments`
              : "Worst, expected, and best-case totals grouped by calendar year"
          }
          available={
            result.segment_breakdown.length > 0 || result.yearly_summary.length > 0
          }
          emptyMessage="No breakdown available for the selected slice."
          option={secondaryOption}
          height={280}
        />
      </div>
    </div>
  );
}
