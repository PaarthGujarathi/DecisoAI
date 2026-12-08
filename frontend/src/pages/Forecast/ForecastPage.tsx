import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  Database,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { staggerContainer, staggerItem } from "../../config/motion";
import { GlassBadge, GlassCard, GlassSkeleton } from "../../components/ui/GlassPrimitives";
import ForecastBuilderPanel from "../../components/forecast/ForecastBuilderPanel";
import ForecastChartsSection from "../../components/forecast/ForecastChartsSection";
import ForecastTablesAndInsights from "../../components/forecast/ForecastTablesAndInsights";
import { useDataset } from "../../hooks/useDataset";
import { useToast } from "../../hooks/useToast";
import {
  deleteForecastById,
  fetchForecastById,
  fetchForecastConfig,
  fetchForecastHistory,
  refreshForecastInsights,
  runCustomForecast,
  type ForecastConfigResponse,
  type ForecastHistoryItem,
  type ForecastResultResponse,
  type ForecastRunRequest,
} from "../../services/forecastApi";

export default function ForecastPage() {
  const { activeDataset, isHydrating } = useDataset();
  const { showToast } = useToast();

  const [config, setConfig] = useState<ForecastConfigResponse | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [resolvedDatasetKey, setResolvedDatasetKey] = useState<string | null>(null);

  const [result, setResult] = useState<ForecastResultResponse | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [isRunningForecast, setIsRunningForecast] = useState<boolean>(false);

  const [history, setHistory] = useState<ForecastHistoryItem[]>([]);
  const [isRefreshingInsights, setIsRefreshingInsights] = useState<boolean>(false);

  const datasetKey = activeDataset ? `${activeDataset.dataset_id}:${activeDataset.updated_at}` : null;
  const isLoadingConfig = Boolean(datasetKey) && resolvedDatasetKey !== datasetKey;

  const activeConfig =
    activeDataset && config && config.dataset_id === activeDataset.dataset_id && config.dataset_version === activeDataset.updated_at
      ? config
      : null;

  const activeResult =
    activeDataset && result && result.dataset_id === activeDataset.dataset_id && result.dataset_version === activeDataset.updated_at
      ? result
      : null;

  const activeHistory = activeDataset
    ? history.filter((item) => item.dataset_id === activeDataset.dataset_id)
    : [];

  const loadHistory = useCallback(async (datasetId: string) => {
    try {
      const items = await fetchForecastHistory(datasetId);
      setHistory(items);
    } catch {
      setHistory([]);
    }
  }, []);

  // Re-fetch config whenever active dataset or version changes (async callbacks only; no sync setState)
  useEffect(() => {
    if (!activeDataset || !datasetKey) return;
    let cancelled = false;

    const loadDatasetForecastSetup = async () => {
      try {
        const [cfg, hist] = await Promise.all([
          fetchForecastConfig(activeDataset.dataset_id),
          fetchForecastHistory(activeDataset.dataset_id).catch(() => []),
        ]);
        if (cancelled) return;
        setConfig(cfg);
        setHistory(hist);
        setConfigError(null);
        setRunError(null);
        setResolvedDatasetKey(datasetKey);
      } catch (err) {
        if (cancelled) return;
        setConfig(null);
        setConfigError(
          err instanceof Error ? err.message : "Unable to inspect dataset columns for forecasting."
        );
        setResolvedDatasetKey(datasetKey);
      }
    };

    void loadDatasetForecastSetup();
    return () => {
      cancelled = true;
    };
  }, [datasetKey, activeDataset]);

  const handleRunForecast = async (request: ForecastRunRequest) => {
    setIsRunningForecast(true);
    setRunError(null);
    try {
      const res = await runCustomForecast(request);
      setResult(res);
      await loadHistory(res.dataset_id);
      showToast({
        tone: "success",
        title: res.cached
          ? `Loaded matching cached forecast (${res.kpis.best_model_name}).`
          : `ML forecast complete — champion: ${res.kpis.best_model_name}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Forecast generation failed.";
      setRunError(msg);
      showToast({
        tone: "error",
        title: "Forecast guardrail triggered",
        description: msg,
      });
    } finally {
      setIsRunningForecast(false);
    }
  };

  const handleRefreshInsights = async () => {
    if (!activeResult) return;
    setIsRefreshingInsights(true);
    try {
      const updated = await refreshForecastInsights(activeResult.forecast_id);
      setResult(updated);
      showToast({ tone: "success", title: "AI forecast insights refreshed." });
    } catch (err) {
      showToast({
        tone: "error",
        title: "Failed to refresh AI insights.",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setIsRefreshingInsights(false);
    }
  };

  const handleLoadHistoryItem = async (forecastId: string) => {
    try {
      const loaded = await fetchForecastById(forecastId);
      setResult(loaded);
      setRunError(null);
    } catch (err) {
      showToast({
        tone: "error",
        title: "Unable to load forecast run.",
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleDeleteHistoryItem = async (forecastId: string) => {
    try {
      await deleteForecastById(forecastId);
      setHistory((prev) => prev.filter((item) => item.forecast_id !== forecastId));
      if (result?.forecast_id === forecastId) {
        setResult(null);
      }
      showToast({ tone: "info", title: "Deleted saved forecast run." });
    } catch (err) {
      showToast({
        tone: "error",
        title: "Unable to delete forecast.",
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      className="space-y-6 pb-8"
    >
      {/* Header Banner */}
      <motion.div variants={staggerItem}>
        <GlassCard className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#315CFF]/12 text-[#315CFF] dark:bg-[#315CFF]/20 dark:text-[#A3B8FF]">
                <TrendingUp size={22} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold tracking-tight text-[#172A3A] dark:text-[#FFFFFF]">
                    Granular ML Forecasting Studio
                  </h1>
                  <GlassBadge tone="accent">
                    <Sparkles size={11} />
                    AutoML + Gemini
                  </GlassBadge>
                </div>
                <p className="mt-1 text-xs text-[#87939A]">
                  Build filtered time-series predictions with Naive, SARIMA, Prophet, and XGBoost,
                  validated via chronological rolling-origin splits.
                </p>
              </div>
            </div>

            {activeDataset && (
              <div className="flex items-center gap-2 rounded-lg border border-[#172A3A]/12 bg-[#F4F2ED]/80 px-3 py-1.5 text-xs dark:border-white/[0.1] dark:bg-[#0D1A26]">
                <Database size={14} className="text-[#315CFF]" />
                <span className="font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
                  {activeDataset.filename}
                </span>
                <span className="text-[#87939A]">
                  ({activeDataset.rows.toLocaleString()} rows)
                </span>
              </div>
            )}
          </div>
        </GlassCard>
      </motion.div>

      {/* Hydration / Missing Dataset / Config States */}
      {(isHydrating || isLoadingConfig) && (
        <motion.div variants={staggerItem} className="space-y-4">
          <GlassSkeleton className="h-44 w-full" />
          <GlassSkeleton className="h-72 w-full" />
        </motion.div>
      )}

      {!isHydrating && !activeDataset && (
        <motion.div variants={staggerItem}>
          <GlassCard className="p-8 text-center">
            <Database size={28} className="mx-auto mb-3 text-[#315CFF]" />
            <h2 className="text-base font-bold text-[#172A3A] dark:text-[#FFFFFF]">
              No Active Dataset Selected
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs text-[#87939A]">
              Upload or activate a CSV dataset from Upload / Dataset Library first. Once active,
              DecisioAI automatically detects date columns, KPI targets, and filter dimensions.
            </p>
          </GlassCard>
        </motion.div>
      )}

      {!isLoadingConfig && activeDataset && configError && (
        <motion.div variants={staggerItem}>
          <GlassCard className="border-[#F28C6B]/40 p-5">
            <div className="flex items-start gap-3">
              <AlertCircle size={18} className="mt-0.5 shrink-0 text-[#F28C6B]" />
              <div>
                <h3 className="text-sm font-bold text-[#172A3A] dark:text-[#FFFFFF]">
                  Dataset Configuration Issue
                </h3>
                <p className="mt-1 text-xs text-[#87939A]">{configError}</p>
              </div>
            </div>
          </GlassCard>
        </motion.div>
      )}

      {/* Custom Forecast Builder */}
      {!isLoadingConfig &&
        activeConfig &&
        activeConfig.date_columns.length > 0 &&
        activeConfig.target_columns.length > 0 && (
          <motion.div variants={staggerItem}>
            <ForecastBuilderPanel
              key={`${activeConfig.dataset_id}:${activeConfig.dataset_version}`}
              config={activeConfig}
              isRunning={isRunningForecast}
              onRunForecast={handleRunForecast}
            />
          </motion.div>
        )}

      {!isLoadingConfig &&
        activeConfig &&
        (activeConfig.date_columns.length === 0 || activeConfig.target_columns.length === 0) && (
          <motion.div variants={staggerItem}>
            <GlassCard className="p-6">
              <div className="flex items-start gap-3">
                <AlertCircle size={18} className="mt-0.5 shrink-0 text-[#F28C6B]" />
                <div>
                  <h3 className="text-sm font-bold text-[#172A3A] dark:text-[#FFFFFF]">
                    Dataset Missing Time-Series Columns
                  </h3>
                  <p className="mt-1 text-xs text-[#87939A]">
                    Forecasting requires at least one valid date/time column and one numerical target
                    column. Check your column mappings on the Upload page or select another dataset.
                  </p>
                </div>
              </div>
            </GlassCard>
          </motion.div>
        )}

      {/* Insufficient Data / Validation Error Banner */}
      {runError && (
        <motion.div variants={staggerItem}>
          <GlassCard className="border-[#F28C6B]/50 bg-[#F28C6B]/10 p-5">
            <div className="flex items-start gap-3">
              <AlertCircle size={18} className="mt-0.5 shrink-0 text-[#F28C6B]" />
              <div>
                <h3 className="text-sm font-bold text-[#172A3A] dark:text-[#FFFFFF]">
                  Forecast Guardrail Triggered
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#172A3A] dark:text-[#D5DCE0]">
                  {runError}
                </p>
              </div>
            </div>
          </GlassCard>
        </motion.div>
      )}

      {/* Training Skeleton */}
      {isRunningForecast && (
        <motion.div variants={staggerItem} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <GlassSkeleton className="h-28" />
            <GlassSkeleton className="h-28" />
            <GlassSkeleton className="h-28" />
            <GlassSkeleton className="h-28" />
          </div>
          <GlassSkeleton className="h-96" />
        </motion.div>
      )}

      {/* Forecast Results */}
      {!isRunningForecast && activeResult && (
        <>
          <motion.div variants={staggerItem}>
            <ForecastChartsSection result={activeResult} />
          </motion.div>

          <motion.div variants={staggerItem}>
            <ForecastTablesAndInsights
              result={activeResult}
              history={activeHistory}
              isRefreshingInsights={isRefreshingInsights}
              onRefreshInsights={handleRefreshInsights}
              onLoadHistoryItem={handleLoadHistoryItem}
              onDeleteHistoryItem={handleDeleteHistoryItem}
            />
          </motion.div>
        </>
      )}

      {/* Pre-Run History Quick Access */}
      {!isRunningForecast && !activeResult && activeHistory.length > 0 && (
        <motion.div variants={staggerItem}>
          <GlassCard className="p-5">
            <h3 className="mb-2 text-sm font-bold text-[#172A3A] dark:text-[#FFFFFF]">
              Previous Forecasts for This Dataset ({activeHistory.length})
            </h3>
            <p className="mb-3 text-xs text-[#87939A]">
              Configure and run a new forecast above, or open a saved run:
            </p>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
              {activeHistory.map((item) => (
                <button
                  key={item.forecast_id}
                  type="button"
                  onClick={() => handleLoadHistoryItem(item.forecast_id)}
                  className="glass-inset rounded-xl p-3 text-left transition-colors hover:border-[#315CFF]"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#172A3A] dark:text-[#FFFFFF]">
                    <span className="truncate">{item.target_column}</span>
                    <GlassBadge tone="default">
                      {item.frequency} / {item.horizon}
                    </GlassBadge>
                  </div>
                  <div className="mt-1 truncate text-[11px] text-[#87939A]">
                    Champion: {item.best_model_name} • Growth:{" "}
                    {item.projected_growth_pct >= 0 ? "+" : ""}
                    {item.projected_growth_pct.toFixed(1)}%
                  </div>
                </button>
              ))}
            </div>
          </GlassCard>
        </motion.div>
      )}
    </motion.div>
  );
}
