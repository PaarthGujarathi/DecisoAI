export interface UploadQuality {
  duplicate_rows: number;
  missing_cells: number;
  completeness: number;
}

export interface DatasetLibraryItem {
  dataset_id: string;
  filename: string;
  original_filename: string;
  file_size?: number | null;
  uploaded_at: string;
  updated_at: string;
  rows: number;
  columns: number;
  completeness: number;
  quality_score: number;
  quality_severity: "Good" | "Warning" | "Critical" | string;
  is_active: boolean;
  is_cleaned_copy: boolean;
  parent_dataset_id?: string | null;
}

export interface DatasetLibraryResponse {
  active_dataset_id: string | null;
  datasets: DatasetLibraryItem[];
}

export interface ColumnMappingEntry {
  column: string;
  detected_role: string;
  selected_role: string;
  confidence: number;
  reason: string;
  is_manual: boolean;
}

export interface QualityScoreBreakdownItem {
  criterion: string;
  weight: number;
  earned: number;
  penalty: number;
  detail: string;
}

export interface QualityMetrics {
  missing_value_pct: number;
  duplicate_row_pct: number;
  invalid_value_pct: number;
  type_consistency_pct: number;
  empty_column_count: number;
  constant_column_count: number;
  duplicate_column_names: string[];
}

export interface DataQualityIssue {
  issue_id: string;
  column: string | null;
  issue_type: string;
  affected_count: number;
  affected_pct: number;
  severity: "Good" | "Warning" | "Critical" | string;
  is_confirmed_error: boolean;
  title: string;
  description: string;
  recommended_action: string;
  available_actions: string[];
}

export interface DataQualityReport {
  overall_score: number;
  severity: "Good" | "Warning" | "Critical" | string;
  metrics: QualityMetrics;
  score_breakdown: QualityScoreBreakdownItem[];
  issues: DataQualityIssue[];
}

export interface NumericColumnStats {
  column: string;
  count: number;
  missing: number;
  mean: number | null;
  median: number | null;
  std: number | null;
  min: number | null;
  q25: number | null;
  q75: number | null;
  max: number | null;
  outliers_count: number;
}

export interface CategoryValueCount {
  value: string;
  count: number;
  percentage: number;
}

export interface CategoricalColumnDistribution {
  column: string;
  unique_count: number;
  missing: number;
  top_values: CategoryValueCount[];
}

export interface DateRangeInfo {
  column: string;
  min_date: string | null;
  max_date: string | null;
  valid_count: number;
  invalid_count: number;
}

export interface DatasetProfileDetail {
  dataset_id: string;
  filename: string;
  original_filename: string;
  file_size?: number | null;
  uploaded_at: string;
  updated_at: string;
  is_active: boolean;
  is_cleaned_copy: boolean;
  parent_dataset_id?: string | null;
  rows: number;
  columns: number;
  column_names: string[];
  numeric_columns: string[];
  categorical_columns: string[];
  data_types?: Record<string, string>;
  unique_counts?: Record<string, number>;
  missing_values: Record<string, number>;
  quality: UploadQuality;
  preview: Record<string, unknown>[];
  numeric_stats?: NumericColumnStats[];
  categorical_distributions?: CategoricalColumnDistribution[];
  date_ranges?: DateRangeInfo[];
  quality_report?: DataQualityReport;
  column_mappings?: ColumnMappingEntry[];
  supported_roles?: string[];
}

export type UploadResponse = DatasetProfileDetail;

export interface ActiveDatasetResponse {
  active: boolean;
  dataset: DatasetProfileDetail | null;
}

export interface PaginatedPreviewResponse {
  dataset_id: string;
  column_names: string[];
  rows: Record<string, unknown>[];
  total_rows: number;
  total_matching: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface CleaningActionRequest {
  action: string;
  column?: string | null;
}

export interface CleaningActionSummary {
  action: string;
  column: string | null;
  rows_removed: number;
  columns_removed: number;
  cells_modified: number;
  detail: string;
}

export interface CleaningSampleChange {
  row_index: number;
  column: string;
  before: unknown;
  after: unknown;
  action: string;
}

export interface CleaningPreviewResponse {
  rows_before: number;
  rows_after: number;
  rows_removed: number;
  columns_before: number;
  columns_after: number;
  columns_removed: number;
  cells_modified: number;
  missing_before: number;
  missing_after: number;
  duplicates_before: number;
  duplicates_after: number;
  quality_score_before: number;
  quality_score_after: number;
  action_summaries: CleaningActionSummary[];
  sample_changes: CleaningSampleChange[];
  preview_rows: Record<string, unknown>[];
  preview_columns: string[];
}

export interface CleaningApplyResponse {
  cleaned_dataset: DatasetProfileDetail;
  summary: CleaningPreviewResponse;
}

const API_BASE_URL = "http://localhost:8000";

async function extractErrorMessage(
  response: Response,
  fallback: string
): Promise<string> {
  try {
    const errorData = await response.json();
    if (errorData && typeof errorData.detail === "string") {
      return errorData.detail;
    }
    if (errorData && typeof errorData.message === "string") {
      return errorData.message;
    }
  } catch {
    // ignore JSON parse failure
  }
  return `${fallback} (${response.status})`;
}

export async function uploadDataset(file: File): Promise<DatasetProfileDetail> {
  const formData = new FormData();
  formData.append("file", file);

  try {
    const response = await fetch(`${API_BASE_URL}/upload/dataset`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, "Upload failed"));
    }

    return response.json();
  } catch (error: unknown) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(
      "An unexpected network error occurred while connecting to the backend server.",
      { cause: error }
    );
  }
}

export async function fetchActiveDataset(): Promise<ActiveDatasetResponse> {
  const response = await fetch(`${API_BASE_URL}/upload/active`);
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Failed to fetch active dataset"));
  }
  return response.json();
}

export async function clearActiveDataset(): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/upload/active`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Failed to clear active dataset"));
  }
}

export async function fetchDatasetLibrary(): Promise<DatasetLibraryResponse> {
  const response = await fetch(`${API_BASE_URL}/datasets`);
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Failed to load dataset library"));
  }
  return response.json();
}

export async function fetchDatasetDetail(datasetId: string): Promise<DatasetProfileDetail> {
  const response = await fetch(`${API_BASE_URL}/datasets/${encodeURIComponent(datasetId)}`);
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Failed to load dataset profile"));
  }
  return response.json();
}

export async function activateDataset(datasetId: string): Promise<DatasetProfileDetail> {
  const response = await fetch(
    `${API_BASE_URL}/datasets/${encodeURIComponent(datasetId)}/activate`,
    { method: "POST" }
  );
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Failed to activate dataset"));
  }
  return response.json();
}

export async function renameDataset(
  datasetId: string,
  name: string
): Promise<DatasetProfileDetail> {
  const response = await fetch(
    `${API_BASE_URL}/datasets/${encodeURIComponent(datasetId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    }
  );
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Failed to rename dataset"));
  }
  return response.json();
}

export async function deleteDataset(
  datasetId: string
): Promise<{ deleted_dataset_id: string; active_dataset_id: string | null }> {
  const response = await fetch(
    `${API_BASE_URL}/datasets/${encodeURIComponent(datasetId)}`,
    { method: "DELETE" }
  );
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Failed to delete dataset"));
  }
  return response.json();
}

export async function fetchDatasetPreview(
  datasetId: string,
  params: { page?: number; page_size?: number; search?: string; column?: string }
): Promise<PaginatedPreviewResponse> {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.page_size) searchParams.set("page_size", String(params.page_size));
  if (params.search && params.search.trim()) searchParams.set("search", params.search.trim());
  if (params.column && params.column.trim()) searchParams.set("column", params.column.trim());

  const response = await fetch(
    `${API_BASE_URL}/datasets/${encodeURIComponent(datasetId)}/preview?${searchParams.toString()}`
  );
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Failed to load dataset preview"));
  }
  return response.json();
}

export async function updateDatasetMappings(
  datasetId: string,
  mappings: Record<string, string>
): Promise<DatasetProfileDetail> {
  const response = await fetch(
    `${API_BASE_URL}/datasets/${encodeURIComponent(datasetId)}/mappings`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mappings }),
    }
  );
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Failed to update column mappings"));
  }
  return response.json();
}

export async function previewDatasetCleaning(
  datasetId: string,
  actions: CleaningActionRequest[]
): Promise<CleaningPreviewResponse> {
  const response = await fetch(
    `${API_BASE_URL}/datasets/${encodeURIComponent(datasetId)}/cleaning/preview`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actions }),
    }
  );
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Failed to preview cleaning"));
  }
  return response.json();
}

export async function applyDatasetCleaning(
  datasetId: string,
  actions: CleaningActionRequest[],
  newName?: string,
  setActive: boolean = true
): Promise<CleaningApplyResponse> {
  const response = await fetch(
    `${API_BASE_URL}/datasets/${encodeURIComponent(datasetId)}/cleaning/apply`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actions,
        new_name: newName || null,
        set_active: setActive,
      }),
    }
  );
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, "Failed to apply cleaning"));
  }
  return response.json();
}

export function getDatasetDownloadUrl(datasetId: string): string {
  return `${API_BASE_URL}/datasets/${encodeURIComponent(datasetId)}/download`;
}
