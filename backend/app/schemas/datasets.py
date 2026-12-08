from pydantic import BaseModel, Field
from typing import Any


class DatasetLibraryItem(BaseModel):
    dataset_id: str
    filename: str
    original_filename: str
    file_size: int | None = None
    uploaded_at: str
    updated_at: str
    rows: int
    columns: int
    completeness: float
    quality_score: float
    quality_severity: str
    is_active: bool = False
    is_cleaned_copy: bool = False
    parent_dataset_id: str | None = None


class DatasetLibraryResponse(BaseModel):
    active_dataset_id: str | None = None
    datasets: list[DatasetLibraryItem] = []


class ColumnMappingEntry(BaseModel):
    column: str
    detected_role: str
    selected_role: str
    confidence: float
    reason: str
    is_manual: bool = False


class UpdateMappingsRequest(BaseModel):
    mappings: dict[str, str]


class RenameDatasetRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)


class QualityScoreBreakdownItem(BaseModel):
    criterion: str
    weight: float
    earned: float
    penalty: float
    detail: str


class QualityMetrics(BaseModel):
    missing_value_pct: float
    duplicate_row_pct: float
    invalid_value_pct: float
    type_consistency_pct: float
    empty_column_count: int
    constant_column_count: int
    duplicate_column_names: list[str] = []


class DataQualityIssue(BaseModel):
    issue_id: str
    column: str | None = None
    issue_type: str
    affected_count: int
    affected_pct: float
    severity: str
    is_confirmed_error: bool
    title: str
    description: str
    recommended_action: str
    available_actions: list[str] = []


class DataQualityReport(BaseModel):
    overall_score: float
    severity: str
    metrics: QualityMetrics
    score_breakdown: list[QualityScoreBreakdownItem] = []
    issues: list[DataQualityIssue] = []


class NumericColumnStats(BaseModel):
    column: str
    count: int
    missing: int
    mean: float | None = None
    median: float | None = None
    std: float | None = None
    min: float | None = None
    q25: float | None = None
    q75: float | None = None
    max: float | None = None
    outliers_count: int = 0


class CategoryValueCount(BaseModel):
    value: str
    count: int
    percentage: float


class CategoricalColumnDistribution(BaseModel):
    column: str
    unique_count: int
    missing: int
    top_values: list[CategoryValueCount] = []


class DateRangeInfo(BaseModel):
    column: str
    min_date: str | None = None
    max_date: str | None = None
    valid_count: int = 0
    invalid_count: int = 0


class DatasetProfileDetail(BaseModel):
    dataset_id: str
    filename: str
    original_filename: str
    file_size: int | None = None
    uploaded_at: str
    updated_at: str
    is_active: bool = False
    is_cleaned_copy: bool = False
    parent_dataset_id: str | None = None
    rows: int
    columns: int
    column_names: list[str]
    numeric_columns: list[str]
    categorical_columns: list[str]
    data_types: dict[str, str]
    unique_counts: dict[str, int]
    missing_values: dict[str, int]
    quality: dict[str, float | int]
    preview: list[dict[str, Any]]
    numeric_stats: list[NumericColumnStats] = []
    categorical_distributions: list[CategoricalColumnDistribution] = []
    date_ranges: list[DateRangeInfo] = []
    quality_report: DataQualityReport
    column_mappings: list[ColumnMappingEntry] = []
    supported_roles: list[str] = []


class PaginatedPreviewResponse(BaseModel):
    dataset_id: str
    column_names: list[str]
    rows: list[dict[str, Any]]
    total_rows: int
    total_matching: int
    page: int
    page_size: int
    total_pages: int


class CleaningActionRequest(BaseModel):
    action: str
    column: str | None = None


class CleaningPreviewRequest(BaseModel):
    actions: list[CleaningActionRequest]


class CleaningApplyRequest(BaseModel):
    actions: list[CleaningActionRequest]
    new_name: str | None = None
    set_active: bool = True


class CleaningActionSummary(BaseModel):
    action: str
    column: str | None = None
    rows_removed: int = 0
    columns_removed: int = 0
    cells_modified: int = 0
    detail: str


class CleaningSampleChange(BaseModel):
    row_index: int
    column: str
    before: Any = None
    after: Any = None
    action: str


class CleaningPreviewResponse(BaseModel):
    rows_before: int
    rows_after: int
    rows_removed: int
    columns_before: int
    columns_after: int
    columns_removed: int
    cells_modified: int
    missing_before: int
    missing_after: int
    duplicates_before: int
    duplicates_after: int
    quality_score_before: float
    quality_score_after: float
    action_summaries: list[CleaningActionSummary] = []
    sample_changes: list[CleaningSampleChange] = []
    preview_rows: list[dict[str, Any]] = []
    preview_columns: list[str] = []


class CleaningApplyResponse(BaseModel):
    cleaned_dataset: DatasetProfileDetail
    summary: CleaningPreviewResponse
