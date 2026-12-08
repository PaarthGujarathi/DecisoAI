import { useState } from "react";
import {
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  Check,
  X,
} from "lucide-react";
import {
  getDatasetDownloadUrl,
  type DatasetLibraryItem,
} from "../../services/uploadApi";

interface DatasetLibrarySectionProps {
  datasets: DatasetLibraryItem[];
  activeDatasetId: string | null;
  isSwitching: boolean;
  isUploading: boolean;
  onUploadClick: () => void;
  onActivate: (datasetId: string) => void;
  onPreview: (datasetId: string) => void;
  onRename: (datasetId: string, newName: string) => Promise<void>;
  onDeleteRequest: (dataset: DatasetLibraryItem) => void;
}

function formatFileSize(bytes?: number | null): string {
  if (bytes === undefined || bytes === null) return "N/A";
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}

export default function DatasetLibrarySection({
  datasets,
  activeDatasetId,
  isSwitching,
  isUploading,
  onUploadClick,
  onActivate,
  onPreview,
  onRename,
  onDeleteRequest,
}: DatasetLibrarySectionProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);

  const startRename = (item: DatasetLibraryItem) => {
    setEditingId(item.dataset_id);
    setDraftName(item.filename);
  };

  const cancelRename = () => {
    setEditingId(null);
    setDraftName("");
  };

  const submitRename = async (datasetId: string) => {
    if (!draftName.trim() || savingId) return;
    setSavingId(datasetId);
    try {
      await onRename(datasetId, draftName.trim());
      setEditingId(null);
    } finally {
      setSavingId(null);
    }
  };

  const severityBadge = (severity: string) => {
    if (severity === "Good") {
      return "border-[#315CFF]/25 bg-[#315CFF]/10 text-[#315CFF] dark:border-[#315CFF]/40 dark:bg-[#315CFF]/20 dark:text-[#A3B8FF]";
    }
    if (severity === "Critical") {
      return "border-[#B94A48]/35 bg-[#B94A48]/10 text-[#9B2C2C] dark:border-[#F28C6B]/40 dark:bg-[#3B1E1F]/70 dark:text-[#FFB39E]";
    }
    return "border-[#F28C6B]/45 bg-[#F28C6B]/18 text-[#9A3F22] dark:border-[#F28C6B]/35 dark:bg-[#F28C6B]/16 dark:text-[#F28C6B]";
  };

  return (
    <section className="glass-card relative overflow-hidden rounded-xl p-6">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#315CFF]" />
      <div className="flex flex-col justify-between gap-4 border-b border-[#172A3A]/10 dark:border-white/[0.08] pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-[#172A3A] dark:text-[#FFFFFF]">
            Dataset Library &amp; Switcher
          </h2>
          <p className="mt-0.5 text-xs text-[#536471] dark:text-[#B9C3CA]">
            Switch between uploaded datasets or cleaned copies without re-uploading. Active dataset drives Dashboard, Analytics, AI Insights, and Simulator.
          </p>
        </div>

        <button
          type="button"
          onClick={onUploadClick}
          disabled={isUploading || isSwitching}
          className="btn-cobalt inline-flex w-fit items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isUploading ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              <span>Uploading...</span>
            </>
          ) : (
            <>
              <Upload size={14} />
              <span>Upload Another Dataset</span>
            </>
          )}
        </button>
      </div>

      {datasets.length === 0 ? (
        <div className="glass-inset mt-5 rounded-lg border-dashed p-6 text-center text-xs text-[#87939A]">
          No datasets uploaded yet. Upload your first CSV file below to populate your library.
        </div>
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {datasets.map((item) => {
            const isActive = item.dataset_id === activeDatasetId || item.is_active;
            const isEditing = editingId === item.dataset_id;

            return (
              <div
                key={item.dataset_id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition duration-200 ${
                  isActive
                    ? "border-[#315CFF]/45 bg-[#315CFF]/[0.05] dark:border-[#315CFF]/55 dark:bg-[#315CFF]/[0.14]"
                    : "border-[#172A3A]/10 bg-[#F4F2ED]/65 hover:border-[#315CFF]/35 hover:bg-[#F4F2ED] dark:border-white/[0.08] dark:bg-[#0E1B26]/70 dark:hover:border-[#315CFF]/40 dark:hover:bg-[#172A3A]/75"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                          isActive
                            ? "border-[#315CFF]/25 bg-[#315CFF] text-[#FFFFFF]"
                            : "border-[#172A3A]/10 bg-[#FFFFFF] text-[#536471] dark:border-white/[0.1] dark:bg-[#172A3A] dark:text-[#87939A]"
                        }`}
                      >
                        <FileSpreadsheet size={18} />
                      </div>

                      <div className="min-w-0 flex-1">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={draftName}
                              onChange={(e) => setDraftName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") void submitRename(item.dataset_id);
                                if (e.key === "Escape") cancelRename();
                              }}
                              aria-label="Dataset name"
                              className="glass-input w-full rounded-lg px-2.5 py-1 text-xs font-semibold outline-none"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => void submitRename(item.dataset_id)}
                              disabled={savingId === item.dataset_id}
                              aria-label="Save name"
                              className="btn-cobalt rounded-lg p-1.5"
                            >
                              {savingId === item.dataset_id ? (
                                <Loader2 size={12} className="animate-spin" />
                              ) : (
                                <Check size={12} />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={cancelRename}
                              aria-label="Cancel rename"
                              className="btn-glass-secondary rounded-lg p-1.5"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="truncate text-sm font-bold text-[#172A3A] dark:text-[#FFFFFF]">
                              {item.filename}
                            </h3>
                            {isActive && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-[#315CFF]/25 bg-[#315CFF]/10 px-2 py-0.5 text-[10px] font-semibold text-[#315CFF] dark:border-[#315CFF]/40 dark:bg-[#315CFF]/22 dark:text-[#A3B8FF]">
                                <CheckCircle2 size={10} />
                                Active
                              </span>
                            )}
                            {item.is_cleaned_copy && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-[#F28C6B]/45 bg-[#F28C6B]/18 px-2 py-0.5 text-[10px] font-semibold text-[#9A3F22] dark:text-[#F28C6B]">
                                <Sparkles size={10} />
                                Cleaned Copy
                              </span>
                            )}
                          </div>
                        )}

                        <p className="mt-1 text-[11px] text-[#536471] dark:text-[#B9C3CA] tabular-nums">
                          {item.rows.toLocaleString()} rows &bull; {item.columns} cols &bull;{" "}
                          {formatFileSize(item.file_size)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#87939A]">
                          Uploaded: {formatDate(item.uploaded_at)}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-bold tabular-nums ${severityBadge(
                        item.quality_severity
                      )}`}
                      title={`Quality score: ${item.quality_score.toFixed(1)}/100`}
                    >
                      {item.quality_score.toFixed(0)}/100
                    </span>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#172A3A]/8 dark:border-white/[0.08] pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => onActivate(item.dataset_id)}
                        disabled={isSwitching}
                        className="btn-cobalt inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold disabled:opacity-50"
                      >
                        <CheckCircle2 size={12} />
                        <span>Set as Active</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onPreview(item.dataset_id)}
                      disabled={isSwitching}
                      className="btn-glass-secondary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
                    >
                      <Eye size={12} />
                      <span>Preview</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => startRename(item)}
                      className="btn-glass-secondary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
                    >
                      <Edit3 size={12} />
                      <span>Rename</span>
                    </button>

                    <a
                      href={getDatasetDownloadUrl(item.dataset_id)}
                      download={item.filename}
                      className="btn-glass-secondary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
                    >
                      <Download size={12} />
                      <span>Download</span>
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteRequest(item)}
                    className="btn-glass-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[#9A3F22] hover:border-[#F28C6B]/60 dark:text-[#F28C6B]"
                  >
                    <Trash2 size={12} />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
