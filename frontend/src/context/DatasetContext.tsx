import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  activateDataset,
  applyDatasetCleaning,
  clearActiveDataset,
  deleteDataset,
  fetchActiveDataset,
  fetchDatasetLibrary,
  renameDataset,
  updateDatasetMappings,
  uploadDataset,
  type CleaningActionRequest,
  type CleaningApplyResponse,
  type DatasetLibraryItem,
  type DatasetProfileDetail,
} from "../services/uploadApi";
import {
  fetchDashboardAnalytics,
  type DashboardAnalyticsResponse,
} from "../services/analyticsApi";
import { DatasetContext } from "./datasetContextStore";

const STORAGE_KEY = "decisioai_active_dataset_v1";

function readStoredDataset(): DatasetProfileDetail | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DatasetProfileDetail;
    if (!parsed || typeof parsed.filename !== "string" || !Array.isArray(parsed.column_names)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredDataset(dataset: DatasetProfileDetail | null): void {
  try {
    if (dataset) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dataset));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or availability errors
  }
}

export function DatasetProvider({ children }: { children: ReactNode }) {
  const [datasets, setDatasets] = useState<DatasetLibraryItem[]>([]);
  const [activeDataset, setActiveDataset] = useState<DatasetProfileDetail | null>(() =>
    readStoredDataset()
  );
  const [dashboardData, setDashboardData] =
    useState<DashboardAnalyticsResponse | null>(null);
  const [isHydrating, setIsHydrating] = useState<boolean>(true);
  const [isLoadingDashboard, setIsLoadingDashboard] = useState<boolean>(false);
  const [isSwitchingDataset, setIsSwitchingDataset] = useState<boolean>(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const refreshLibrary = useCallback(async () => {
    try {
      const lib = await fetchDatasetLibrary();
      setDatasets(lib.datasets);
    } catch {
      // Keep current library snapshot if backend is temporarily unreachable
    }
  }, []);

  const refreshDashboard = useCallback(async () => {
    setIsLoadingDashboard(true);
    setDashboardError(null);
    try {
      const data = await fetchDashboardAnalytics();
      setDashboardData(data);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to load dashboard analytics from the backend.";
      setDashboardError(message);
    } finally {
      setIsLoadingDashboard(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function syncWithBackend() {
      try {
        const [activeRes, libRes] = await Promise.all([
          fetchActiveDataset(),
          fetchDatasetLibrary(),
        ]);
        if (cancelled) return;

        setDatasets(libRes.datasets);

        if (activeRes.active && activeRes.dataset) {
          setActiveDataset(activeRes.dataset);
          writeStoredDataset(activeRes.dataset);
          await refreshDashboard();
        } else {
          setActiveDataset(null);
          setDashboardData(null);
          writeStoredDataset(null);
        }
      } catch {
        if (!cancelled && readStoredDataset()) {
          setDashboardError(
            "Unable to reach the backend server to load live dashboard analytics."
          );
        }
      } finally {
        if (!cancelled) {
          setIsHydrating(false);
        }
      }
    }

    syncWithBackend();

    return () => {
      cancelled = true;
    };
  }, [refreshDashboard]);

  const uploadAndSetDataset = useCallback(
    async (file: File): Promise<DatasetProfileDetail> => {
      const uploaded = await uploadDataset(file);
      setActiveDataset(uploaded);
      writeStoredDataset(uploaded);
      await Promise.all([refreshLibrary(), refreshDashboard()]);
      return uploaded;
    },
    [refreshDashboard, refreshLibrary]
  );

  const switchActiveDataset = useCallback(
    async (datasetId: string): Promise<DatasetProfileDetail> => {
      setIsSwitchingDataset(true);
      try {
        const activated = await activateDataset(datasetId);
        setActiveDataset(activated);
        writeStoredDataset(activated);
        await Promise.all([refreshLibrary(), refreshDashboard()]);
        return activated;
      } finally {
        setIsSwitchingDataset(false);
      }
    },
    [refreshDashboard, refreshLibrary]
  );

  const renameDatasetById = useCallback(
    async (datasetId: string, name: string): Promise<DatasetProfileDetail> => {
      const updated = await renameDataset(datasetId, name);
      if (activeDataset?.dataset_id === datasetId) {
        setActiveDataset(updated);
        writeStoredDataset(updated);
        await refreshDashboard();
      }
      await refreshLibrary();
      return updated;
    },
    [activeDataset?.dataset_id, refreshDashboard, refreshLibrary]
  );

  const deleteDatasetById = useCallback(
    async (datasetId: string): Promise<void> => {
      const res = await deleteDataset(datasetId);
      await refreshLibrary();
      if (res.active_dataset_id) {
        const activeRes = await fetchActiveDataset();
        if (activeRes.active && activeRes.dataset) {
          setActiveDataset(activeRes.dataset);
          writeStoredDataset(activeRes.dataset);
          await refreshDashboard();
          return;
        }
      }
      setActiveDataset(null);
      setDashboardData(null);
      setDashboardError(null);
      writeStoredDataset(null);
    },
    [refreshDashboard, refreshLibrary]
  );

  const updateDatasetColumnMappings = useCallback(
    async (
      datasetId: string,
      mappings: Record<string, string>
    ): Promise<DatasetProfileDetail> => {
      const updated = await updateDatasetMappings(datasetId, mappings);
      if (activeDataset?.dataset_id === datasetId) {
        setActiveDataset(updated);
        writeStoredDataset(updated);
        await refreshDashboard();
      }
      await refreshLibrary();
      return updated;
    },
    [activeDataset?.dataset_id, refreshDashboard, refreshLibrary]
  );

  const applyCleaningToCopy = useCallback(
    async (
      datasetId: string,
      actions: CleaningActionRequest[],
      newName?: string,
      setActive: boolean = true
    ): Promise<CleaningApplyResponse> => {
      const result = await applyDatasetCleaning(datasetId, actions, newName, setActive);
      if (setActive) {
        setActiveDataset(result.cleaned_dataset);
        writeStoredDataset(result.cleaned_dataset);
        await refreshDashboard();
      }
      await refreshLibrary();
      return result;
    },
    [refreshDashboard, refreshLibrary]
  );

  const removeActiveDataset = useCallback(async (): Promise<void> => {
    try {
      await clearActiveDataset();
    } catch {
      // Even if backend clear fails, clear local active state cleanly
    }
    setActiveDataset(null);
    setDashboardData(null);
    setDashboardError(null);
    writeStoredDataset(null);
    await refreshLibrary();
  }, [refreshLibrary]);

  return (
    <DatasetContext.Provider
      value={{
        datasets,
        activeDataset,
        dashboardData,
        isHydrating,
        isLoadingDashboard,
        isSwitchingDataset,
        dashboardError,
        uploadAndSetDataset,
        switchActiveDataset,
        renameDatasetById,
        deleteDatasetById,
        updateDatasetColumnMappings,
        applyCleaningToCopy,
        removeActiveDataset,
        refreshLibrary,
        refreshDashboard,
      }}
    >
      {children}
    </DatasetContext.Provider>
  );
}
