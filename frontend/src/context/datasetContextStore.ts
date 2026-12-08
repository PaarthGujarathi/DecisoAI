import { createContext } from "react";
import type {
  CleaningActionRequest,
  CleaningApplyResponse,
  DatasetLibraryItem,
  DatasetProfileDetail,
  UploadResponse,
} from "../services/uploadApi";
import type { DashboardAnalyticsResponse } from "../services/analyticsApi";

export interface DatasetContextValue {
  datasets: DatasetLibraryItem[];
  activeDataset: DatasetProfileDetail | null;
  dashboardData: DashboardAnalyticsResponse | null;
  isHydrating: boolean;
  isLoadingDashboard: boolean;
  isSwitchingDataset: boolean;
  dashboardError: string | null;
  uploadAndSetDataset: (file: File) => Promise<UploadResponse>;
  switchActiveDataset: (datasetId: string) => Promise<DatasetProfileDetail>;
  renameDatasetById: (datasetId: string, name: string) => Promise<DatasetProfileDetail>;
  deleteDatasetById: (datasetId: string) => Promise<void>;
  updateDatasetColumnMappings: (
    datasetId: string,
    mappings: Record<string, string>
  ) => Promise<DatasetProfileDetail>;
  applyCleaningToCopy: (
    datasetId: string,
    actions: CleaningActionRequest[],
    newName?: string,
    setActive?: boolean
  ) => Promise<CleaningApplyResponse>;
  removeActiveDataset: () => Promise<void>;
  refreshLibrary: () => Promise<void>;
  refreshDashboard: () => Promise<void>;
}

export const DatasetContext = createContext<DatasetContextValue | undefined>(
  undefined
);
