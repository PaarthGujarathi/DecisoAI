import { useState } from "react";
import {
  CheckCircle2,
  Download,
  Eye,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import {
  getDatasetDownloadUrl,
  previewDatasetCleaning,
  type CleaningActionRequest,
  type CleaningPreviewResponse,
  type DatasetProfileDetail,
} from "../../services/uploadApi";
import { useDataset } from "../../hooks/useDataset";
import { useToast } from "../../hooks/useToast";

interface DataCleaningSectionProps {
  dataset: DatasetProfileDetail;
  actions: CleaningActionRequest[];
  onActionsChange: (
    updater:
      | CleaningActionRequest[]
      | ((prev: CleaningActionRequest[]) => CleaningActionRequest[])
  ) => void;
}

const CLEANING_ACTION_OPTIONS = [
  { value: "remove_duplicates", label: "Remove duplicate rows", needsColumn: false },
  { value: "fill_numeric_mean", label: "Fill missing numeric values (Mean)", needsColumn: true },
  { value: "fill_numeric_median", label: "Fill missing numeric values (Median)", needsColumn: true },
  { value: "fill_categorical_mode", label: "Fill missing categorical values (Mode)", needsColumn: true },
  { value: "remove_missing_rows", label: "Remove rows with missing values", needsColumn: true },
  { value: "convert_data_types", label: "Convert & fix column data types", needsColumn: true },
  { value: "standardize_categorical", label: "Standardize categorical values", needsColumn: true },
  { value: "remove_empty_columns", label: "Remove empty columns", needsColumn: false },
];

export default function DataCleaningSection({
  dataset,
  actions,
  onActionsChange,
}: DataCleaningSectionProps) {
  const { applyCleaningToCopy } = useDataset();
  const { showToast } = useToast();

  const [selectedAction, setSelectedAction] = useState("remove_duplicates");
  const [selectedColumn, setSelectedColumn] = useState("");
  const [preview, setPreview] = useState<CleaningPreviewResponse | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [newCopyName, setNewCopyName] = useState(() => {
    const stem = dataset.filename.toLowerCase().endsWith(".csv")
      ? dataset.filename.slice(0, -4)
      : dataset.filename;
    return `${stem}_cleaned.csv`;
  });
  const [setCleanedActive, setSetCleanedActive] = useState(true);
  const [createdCopyId, setCreatedCopyId] = useState<string | null>(null);
  const [createdCopyName, setCreatedCopyName] = useState<string | null>(null);

  const handleAddAction = () => {
    const option = CLEANING_ACTION_OPTIONS.find((o) => o.value === selectedAction);
    const col = option?.needsColumn && selectedColumn ? selectedColumn : null;
    const exists = actions.some(
      (a) => a.action === selectedAction && (a.column ?? null) === col
    );
    if (exists) {
      showToast({
        tone: "info",
        title: "Step already in pipeline",
        description: "That cleaning action is already queued.",
      });
      return;
    }
    onActionsChange((prev) => [...prev, { action: selectedAction, column: col }]);
    setPreview(null);
  };

  const handleRemoveStep = (index: number) => {
    onActionsChange((prev) => prev.filter((_, idx) => idx !== index));
    setPreview(null);
  };

  const handlePreview = async () => {
    if (actions.length === 0 || isPreviewing) return;
    setIsPreviewing(true);
    try {
      const res = await previewDatasetCleaning(dataset.dataset_id, actions);
      setPreview(res);
    } catch (err: unknown) {
      showToast({
        tone: "error",
        title: "Cleaning preview failed",
        description: err instanceof Error ? err.message : "Unable to preview cleaning.",
      });
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleApplyToCopy = async () => {
    if (actions.length === 0 || isApplying) return;
    setIsApplying(true);
    try {
      const res = await applyCleaningToCopy(
        dataset.dataset_id,
        actions,
        newCopyName.trim() || undefined,
        setCleanedActive
      );
      setCreatedCopyId(res.cleaned_dataset.dataset_id);
      setCreatedCopyName(res.cleaned_dataset.filename);
      setPreview(res.summary);
      showToast({
        tone: "success",
        title: "Cleaned copy created",
        description: `Saved "${res.cleaned_dataset.filename}" while preserving original "${dataset.filename}".`,
      });
    } catch (err: unknown) {
      showToast({
        tone: "error",
        title: "Failed to save cleaned copy",
        description: err instanceof Error ? err.message : "Unexpected error.",
      });
    } finally {
      setIsApplying(false);
    }
  };

  const currentOption = CLEANING_ACTION_OPTIONS.find((o) => o.value === selectedAction);
  const issuesWithActions = (dataset.quality_report?.issues ?? []).filter(
    (i) => i.available_actions.length > 0
  );

  return (
    <div className="space-y-6 text-[#172A3A] dark:text-[#FFFFFF]">
      {/* Quick Suggestions from Detected Issues */}
      <div className="glass-card rounded-xl p-6 space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#315CFF] dark:text-[#7896FF]">
              <Wand2 size={15} />
              <span>Interactive Data Cleaning</span>
            </div>
            <h3 className="mt-1 text-base font-bold">
              Build a Non-Destructive Cleaning Pipeline
            </h3>
            <p className="mt-0.5 text-xs text-[#536471] dark:text-[#B9C3CA]">
              Preview every change before creating a cleaned copy. Your original dataset{" "}
              <span className="font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
                {dataset.filename}
              </span>{" "}
              is never modified.
            </p>
          </div>
        </div>

        {issuesWithActions.length > 0 && (
          <div className="glass-inset rounded-lg p-4 space-y-2.5">
            <p className="text-xs font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
              Recommended Quick Fixes Based on Detected Issues:
            </p>
            <div className="flex flex-wrap gap-2">
              {issuesWithActions.map((issue) => {
                const defaultAct = issue.available_actions[0];
                const col =
                  defaultAct === "remove_duplicates" ||
                  defaultAct === "remove_empty_columns"
                    ? null
                    : issue.column;
                return (
                  <button
                    key={issue.issue_id}
                    type="button"
                    onClick={() => {
                      onActionsChange((prev) => {
                        if (
                          prev.some(
                            (p) => p.action === defaultAct && (p.column ?? null) === col
                          )
                        ) {
                          return prev;
                        }
                        return [...prev, { action: defaultAct, column: col }];
                      });
                      setPreview(null);
                    }}
                    className="btn-glass-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold"
                  >
                    <Plus size={12} className="text-[#315CFF] dark:text-[#7896FF]" />
                    <span>
                      {issue.title} ({issue.affected_count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Action Builder Controls */}
        <div className="grid gap-3 md:grid-cols-[1fr_220px_auto]">
          <select
            value={selectedAction}
            onChange={(e) => {
              setSelectedAction(e.target.value);
              setSelectedColumn("");
            }}
            aria-label="Select cleaning operation"
            className="glass-input rounded-lg px-3.5 py-2.5 text-xs font-medium outline-none"
          >
            {CLEANING_ACTION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={selectedColumn}
            onChange={(e) => setSelectedColumn(e.target.value)}
            disabled={!currentOption?.needsColumn}
            aria-label="Select target column"
            className="glass-input rounded-lg px-3.5 py-2.5 text-xs font-medium outline-none disabled:opacity-40"
          >
            <option value="">All applicable columns</option>
            {dataset.column_names.map((col) => (
              <option key={col} value={col}>
                {col}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleAddAction}
            className="btn-glass-secondary inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold"
          >
            <Plus size={14} className="text-[#315CFF] dark:text-[#7896FF]" />
            <span>Add Step</span>
          </button>
        </div>

        {/* Queued Steps List */}
        {actions.length > 0 && (
          <div className="space-y-3 pt-2">
            <p className="text-xs font-semibold text-[#87939A]">
              Queued Cleaning Steps ({actions.length}):
            </p>
            <div className="flex flex-wrap gap-2">
              {actions.map((step, idx) => {
                const label =
                  CLEANING_ACTION_OPTIONS.find((o) => o.value === step.action)?.label ??
                  step.action;
                return (
                  <div
                    key={`${step.action}-${step.column ?? "all"}-${idx}`}
                    className="glass-inset inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs"
                  >
                    <span className="font-mono font-bold text-[#315CFF] dark:text-[#7896FF]">
                      {idx + 1}.
                    </span>
                    <span className="font-medium">{label}</span>
                    {step.column && (
                      <span className="rounded bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] text-[#172A3A] dark:bg-[#172A3A] dark:text-[#FFFFFF]">
                        {step.column}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveStep(idx)}
                      aria-label="Remove cleaning step"
                      className="text-[#87939A] hover:text-[#9A3F22] dark:hover:text-[#F28C6B]"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handlePreview}
                disabled={isPreviewing}
                className="btn-cobalt inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-semibold disabled:opacity-50"
              >
                {isPreviewing ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Eye size={14} />
                )}
                <span>Preview Changes</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onActionsChange([]);
                  setPreview(null);
                }}
                className="btn-glass-secondary rounded-lg px-4 py-2.5 text-xs font-semibold"
              >
                Clear Steps
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Preview Results & Apply to Copy */}
      {preview && (
        <div className="glass-card rounded-xl p-6 space-y-6">
          <div className="flex flex-col justify-between gap-3 border-b border-[#172A3A]/10 dark:border-white/[0.08] pb-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-base font-bold">Cleaning Impact Preview</h3>
              <p className="mt-0.5 text-xs text-[#87939A]">
                Review exact row/cell changes before saving a cleaned copy.
              </p>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs font-bold tabular-nums">
              <span className="text-[#87939A]">
                Score: {preview.quality_score_before.toFixed(1)}
              </span>
              <span className="text-[#87939A]">&rarr;</span>
              <span className="text-[#315CFF] dark:text-[#7896FF]">
                {preview.quality_score_after.toFixed(1)} / 100
              </span>
            </div>
          </div>

          {/* Impact Metrics Grid */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="glass-inset rounded-lg p-4">
              <p className="text-[11px] text-[#87939A]">Rows Changed</p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                {preview.rows_before.toLocaleString()} &rarr; {preview.rows_after.toLocaleString()}
              </p>
              <p className="text-[11px] text-[#87939A]">
                {preview.rows_removed} removed
              </p>
            </div>

            <div className="glass-inset rounded-lg p-4">
              <p className="text-[11px] text-[#87939A]">Cells Modified</p>
              <p className="mt-1 font-mono text-lg font-bold text-[#315CFF] dark:text-[#7896FF] tabular-nums">
                {preview.cells_modified.toLocaleString()}
              </p>
              <p className="text-[11px] text-[#87939A]">
                {preview.columns_removed} empty col(s) dropped
              </p>
            </div>

            <div className="glass-inset rounded-lg p-4">
              <p className="text-[11px] text-[#87939A]">Missing Cells</p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                {preview.missing_before.toLocaleString()} &rarr; {preview.missing_after.toLocaleString()}
              </p>
            </div>

            <div className="glass-inset rounded-lg p-4">
              <p className="text-[11px] text-[#87939A]">Duplicate Rows</p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                {preview.duplicates_before.toLocaleString()} &rarr;{" "}
                {preview.duplicates_after.toLocaleString()}
              </p>
            </div>
          </div>

          {/* Per-Step Action Summaries */}
          <div className="space-y-2">
            {preview.action_summaries.map((sum, idx) => (
              <div
                key={idx}
                className="glass-inset flex items-center justify-between rounded-lg px-4 py-2.5 text-xs"
              >
                <span>{sum.detail}</span>
                <span className="font-mono text-[11px] text-[#87939A] tabular-nums">
                  {sum.cells_modified} cells &bull; {sum.rows_removed} rows
                </span>
              </div>
            ))}
          </div>

          {/* Sample Cell Diffs */}
          {preview.sample_changes.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#87939A]">
                Sample Value Changes (Up to 15)
              </h4>
              <div className="overflow-x-auto rounded-lg border border-[#172A3A]/10 bg-[#FFFFFF] dark:border-white/[0.08] dark:bg-[#0E1B26]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#172A3A]/10 bg-[#F4F2ED] text-[#172A3A] dark:border-white/[0.08] dark:bg-[#172A3A] dark:text-[#FFFFFF]">
                    <tr>
                      <th className="px-4 py-2.5">Row</th>
                      <th className="px-4 py-2.5">Column</th>
                      <th className="px-4 py-2.5">Before</th>
                      <th className="px-4 py-2.5">After</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#172A3A]/8 dark:divide-white/[0.06] font-mono text-[11px]">
                    {preview.sample_changes.map((chg, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-2 text-[#87939A]">
                          #{chg.row_index}
                        </td>
                        <td className="px-4 py-2">{chg.column}</td>
                        <td className="px-4 py-2 text-[#C95C3A] dark:text-[#F28C6B]">
                          {chg.before === null ? "null" : String(chg.before)}
                        </td>
                        <td className="px-4 py-2 text-[#315CFF] dark:text-[#7896FF]">
                          {chg.after === null ? "null" : String(chg.after)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Save Cleaned Copy & Download */}
          <div className="glass-inset rounded-lg p-5 space-y-4">
            <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
              <div>
                <label className="block text-xs font-semibold">
                  Cleaned Copy Filename
                </label>
                <input
                  type="text"
                  value={newCopyName}
                  onChange={(e) => setNewCopyName(e.target.value)}
                  className="glass-input mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-xs font-medium outline-none"
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={setCleanedActive}
                  onChange={(e) => setSetCleanedActive(e.target.checked)}
                  className="h-4 w-4 accent-[#315CFF]"
                />
                <span>Set cleaned copy as active dataset</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleApplyToCopy}
                disabled={isApplying}
                className="btn-tangerine inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-bold disabled:opacity-50"
              >
                {isApplying ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Sparkles size={14} />
                )}
                <span>Create Cleaned Copy</span>
              </button>

              {createdCopyId && (
                <a
                  href={getDatasetDownloadUrl(createdCopyId)}
                  download={createdCopyName ?? "cleaned_dataset.csv"}
                  className="btn-glass-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold text-[#315CFF] dark:text-[#7896FF]"
                >
                  <Download size={14} />
                  <span>Download Cleaned CSV ({createdCopyName})</span>
                </a>
              )}
            </div>

            {createdCopyId && (
              <div className="flex items-center gap-2 text-xs text-[#315CFF] dark:text-[#7896FF]">
                <CheckCircle2 size={15} />
                <span>
                  Cleaned copy saved in your Dataset Library. Original &ldquo;{dataset.filename}&rdquo; remains unchanged.
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
