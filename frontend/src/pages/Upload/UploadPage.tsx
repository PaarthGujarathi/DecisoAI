import { useCallback, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Loader2,
  ShieldCheck,
  Tags,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useDataset } from "../../hooks/useDataset";
import { useToast } from "../../hooks/useToast";
import { GlassSkeleton } from "../../components/ui/GlassPrimitives";
import {
  fetchDatasetDetail,
  type CleaningActionRequest,
  type DatasetLibraryItem,
  type DatasetProfileDetail,
} from "../../services/uploadApi";
import DatasetLibrarySection from "../../components/datasets/DatasetLibrarySection";
import DatasetProfileSection from "../../components/datasets/DatasetProfileSection";
import DataQualitySection from "../../components/datasets/DataQualitySection";
import DataCleaningSection from "../../components/datasets/DataCleaningSection";
import ColumnMappingSection from "../../components/datasets/ColumnMappingSection";
import ConfirmDialog from "../../components/datasets/ConfirmDialog";

type WorkspaceTab = "profile" | "quality" | "cleaning" | "mapping";

export default function UploadPage() {
  const {
    datasets,
    activeDataset,
    isHydrating,
    isSwitchingDataset,
    uploadAndSetDataset,
    switchActiveDataset,
    renameDatasetById,
    deleteDatasetById,
    removeActiveDataset,
  } = useDataset();
  const { showToast } = useToast();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadingFilename, setUploadingFilename] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("profile");
  const [previewOverride, setPreviewOverride] = useState<DatasetProfileDetail | null>(null);
  const [focusPreviewFlag, setFocusPreviewFlag] = useState(false);
  const [cleaningActions, setCleaningActions] = useState<CleaningActionRequest[]>([]);

  const [deleteTarget, setDeleteTarget] = useState<DatasetLibraryItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmClearActive, setConfirmClearActive] = useState(false);
  const [isClearingActive, setIsClearingActive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const displayedDataset =
    previewOverride && previewOverride.dataset_id !== activeDataset?.dataset_id
      ? previewOverride
      : activeDataset;

  const formatFileSize = (bytes?: number | null): string => {
    if (bytes === undefined || bytes === null) return "N/A";
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  };

  const validateCsvFile = (file: File): string | null => {
    if (!file.name.toLowerCase().endsWith(".csv")) {
      return "Only CSV files (.csv) are supported. Please select a valid CSV dataset.";
    }
    if (file.size === 0) {
      return "The selected CSV file appears to be empty.";
    }
    return null;
  };

  const handleUploadFileDirectly = useCallback(
    async (file: File) => {
      if (isUploading) return;
      const validationError = validateCsvFile(file);
      if (validationError) {
        setError(validationError);
        showToast({
          tone: "error",
          title: "Invalid CSV file",
          description: validationError,
        });
        return;
      }

      setIsUploading(true);
      setUploadingFilename(file.name);
      setError(null);

      try {
        const uploaded = await uploadAndSetDataset(file);
        setSelectedFile(null);
        setPreviewOverride(null);
        setCleaningActions([]);
        setActiveTab("profile");
        showToast({
          tone: "success",
          title: "Dataset uploaded",
          description: `"${uploaded.filename}" is now active across the platform.`,
        });
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : "An error occurred while uploading and analysing the dataset.";
        setError(msg);
        showToast({
          tone: "error",
          title: "Upload failed",
          description: msg,
        });
      } finally {
        setIsUploading(false);
        setUploadingFilename(null);
      }
    },
    [isUploading, showToast, uploadAndSetDataset]
  );

  const handleFileSelect = (file: File) => {
    setError(null);
    const validationError = validateCsvFile(file);
    if (validationError) {
      setError(validationError);
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFile = e.dataTransfer.files[0];
      if (displayedDataset) {
        void handleUploadFileDirectly(droppedFile);
      } else {
        handleFileSelect(droppedFile);
      }
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (displayedDataset || datasets.length > 0) {
      void handleUploadFileDirectly(file);
    } else {
      handleFileSelect(file);
    }
  };

  const handleAnalyseStaged = async () => {
    if (!selectedFile) return;
    await handleUploadFileDirectly(selectedFile);
  };

  const handleOpenFilePicker = () => {
    if (isUploading || isSwitchingDataset) return;
    setError(null);
    fileInputRef.current?.click();
  };

  const handleActivate = async (datasetId: string) => {
    try {
      const activated = await switchActiveDataset(datasetId);
      setPreviewOverride(null);
      setCleaningActions([]);
      showToast({
        tone: "success",
        title: "Active dataset switched",
        description: `Dashboard, Analytics, AI Insights, and Simulator updated to "${activated.filename}".`,
      });
    } catch (err: unknown) {
      showToast({
        tone: "error",
        title: "Failed to switch dataset",
        description: err instanceof Error ? err.message : "Unexpected error.",
      });
    }
  };

  const handlePreviewDataset = async (datasetId: string) => {
    try {
      const detail = await fetchDatasetDetail(datasetId);
      setPreviewOverride(
        detail.dataset_id === activeDataset?.dataset_id ? null : detail
      );
      setCleaningActions([]);
      setActiveTab("profile");
      setFocusPreviewFlag(true);
      setTimeout(() => {
        document
          .getElementById("dataset-preview-table")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 120);
    } catch (err: unknown) {
      showToast({
        tone: "error",
        title: "Failed to load preview",
        description: err instanceof Error ? err.message : "Unexpected error.",
      });
    }
  };

  const handleRename = async (datasetId: string, newName: string) => {
    try {
      const updated = await renameDatasetById(datasetId, newName);
      if (previewOverride?.dataset_id === datasetId) {
        setPreviewOverride(updated);
      }
      showToast({
        tone: "success",
        title: "Dataset renamed",
        description: `Renamed to "${updated.filename}".`,
      });
    } catch (err: unknown) {
      showToast({
        tone: "error",
        title: "Rename failed",
        description: err instanceof Error ? err.message : "Unexpected error.",
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      const name = deleteTarget.filename;
      const targetId = deleteTarget.dataset_id;
      await deleteDatasetById(targetId);
      if (previewOverride?.dataset_id === targetId) {
        setPreviewOverride(null);
      }
      setCleaningActions([]);
      setDeleteTarget(null);
      showToast({
        tone: "info",
        title: "Dataset deleted",
        description: `"${name}" was removed from your library.`,
      });
    } catch (err: unknown) {
      showToast({
        tone: "error",
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Unexpected error.",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmClearActive = async () => {
    if (isClearingActive) return;
    setIsClearingActive(true);
    try {
      await removeActiveDataset();
      setPreviewOverride(null);
      setCleaningActions([]);
      setConfirmClearActive(false);
      showToast({
        tone: "info",
        title: "Active dataset cleared",
        description: "Select a dataset from your library or upload a new CSV.",
      });
    } finally {
      setIsClearingActive(false);
    }
  };

  const handleQueueFix = (action: CleaningActionRequest) => {
    setCleaningActions((prev) => {
      const exists = prev.some(
        (m) => m.action === action.action && (m.column ?? null) === (action.column ?? null)
      );
      return exists ? prev : [...prev, action];
    });
    setActiveTab("cleaning");
    showToast({
      tone: "info",
      title: "Fix queued in Data Cleaning",
      description: "Preview changes before saving a cleaned copy.",
    });
  };

  if (isHydrating && !displayedDataset && datasets.length === 0) {
    return (
      <div className="space-y-6">
        <GlassSkeleton className="h-24 w-full" />
        <GlassSkeleton className="h-52 w-full" />
      </div>
    );
  }

  const tabs: { id: WorkspaceTab; label: string; icon: typeof Database }[] = [
    { id: "profile", label: "Profile & Preview", icon: Database },
    { id: "quality", label: "Data Quality", icon: ShieldCheck },
    { id: "cleaning", label: "Data Cleaning", icon: Wand2 },
    { id: "mapping", label: "Column Mapping", icon: Tags },
  ];

  const isViewingActive =
    displayedDataset && activeDataset?.dataset_id === displayedDataset.dataset_id;

  return (
    <div className="space-y-8 font-sans text-[#172A3A] dark:text-[#FFFFFF]">
      {/* Persistent Hidden CSV File Input (always mounted) */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileInputChange}
        accept=".csv"
        aria-label="Select CSV dataset file"
        className="hidden"
      />

      {/* Header Section */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#172A3A] dark:text-[#FFFFFF] sm:text-4xl">
            Dataset Management &amp; Quality
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#536471] dark:text-[#B9C3CA]">
            Upload CSV datasets, switch between uploaded files, audit data quality scores, preview non-destructive cleaning, and refine column mappings.
          </p>
        </div>

        {activeDataset && (
          <Link
            to="/app/dashboard"
            className="btn-glass-secondary inline-flex w-fit items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-semibold"
          >
            <span>Open Dynamic Dashboard</span>
            <ArrowRight size={15} className="text-[#315CFF] dark:text-[#7896FF]" />
          </Link>
        )}
      </div>

      {/* Dataset Library & Switcher (shown whenever >=1 dataset exists) */}
      {datasets.length > 0 && (
        <DatasetLibrarySection
          datasets={datasets}
          activeDatasetId={activeDataset?.dataset_id ?? null}
          isSwitching={isSwitchingDataset}
          isUploading={isUploading}
          onUploadClick={handleOpenFilePicker}
          onActivate={(id) => void handleActivate(id)}
          onPreview={(id) => void handlePreviewDataset(id)}
          onRename={handleRename}
          onDeleteRequest={(item) => setDeleteTarget(item)}
        />
      )}

      {/* Upload Dropzone when no dataset is displayed */}
      {!displayedDataset ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="glass-card relative overflow-hidden rounded-xl p-6 md:p-8"
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#315CFF]" />
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            tabIndex={0}
            role="button"
            aria-label="Upload CSV file"
            className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 text-center transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#315CFF]/45 ${
              isDragOver
                ? "border-[#315CFF] bg-[#315CFF]/8"
                : selectedFile
                ? "border-[#315CFF]/55 bg-[#F4F2ED] dark:bg-[#172A3A]"
                : "border-[#172A3A]/18 bg-[#F4F2ED]/70 hover:border-[#315CFF]/45 hover:bg-[#F4F2ED] dark:border-white/[0.14] dark:bg-[#0E1B26]/70 dark:hover:border-[#315CFF]/50 dark:hover:bg-[#172A3A]/65"
            }`}
          >
            {!selectedFile ? (
              <>
                <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#172A3A] text-[#FFFFFF] transition-transform group-hover:scale-105 dark:bg-[#315CFF]">
                  <Upload size={24} />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#172A3A] dark:text-[#FFFFFF]">
                  Drag &amp; drop your CSV file here, or browse
                </h3>
                <p className="mt-1 text-xs text-[#536471] dark:text-[#87939A]">
                  Supported file format:{" "}
                  <span className="font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
                    CSV (.csv)
                  </span>
                </p>
              </>
            ) : (
              <div className="glass-panel flex w-full max-w-md items-center justify-between rounded-lg p-4">
                <div className="flex items-center gap-3 truncate">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#315CFF]/12 text-[#315CFF] dark:bg-[#315CFF]/22 dark:text-[#7896FF]">
                    <FileSpreadsheet size={20} />
                  </div>
                  <div className="truncate text-left">
                    <p className="truncate text-sm font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-[#87939A]">
                      {formatFileSize(selectedFile.size)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFile(null);
                    setError(null);
                  }}
                  className="rounded-lg p-1.5 text-[#87939A] transition hover:bg-[#EAE6DD] hover:text-[#172A3A] dark:hover:bg-white/[0.08] dark:hover:text-[#FFFFFF]"
                  aria-label="Remove selected file"
                >
                  <X size={18} />
                </button>
              </div>
            )}
          </div>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-4 flex items-center gap-3 rounded-lg border border-[#F28C6B]/55 bg-[#FFF8F5] p-4 text-xs text-[#9A3F22] dark:border-[#F28C6B]/40 dark:bg-[#2A191B] dark:text-[#F28C6B]"
              >
                <AlertCircle size={18} className="shrink-0" />
                <span>{error}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={() => void handleAnalyseStaged()}
              disabled={!selectedFile || isUploading}
              className="btn-cobalt inline-flex items-center gap-2.5 rounded-lg px-7 py-3.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isUploading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>Analysing dataset...</span>
                </>
              ) : (
                <>
                  <Database size={18} />
                  <span>Analyse dataset</span>
                </>
              )}
            </button>
          </div>
        </motion.div>
      ) : (
        /* Inspected / Active Dataset Workspace */
        <div className="space-y-6">
          {/* Active Dataset Banner + Drop Target */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`relative overflow-hidden rounded-xl border p-5 transition-colors ${
              isDragOver
                ? "border-[#315CFF] bg-[#315CFF]/8"
                : "glass-card"
            }`}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#315CFF]" />
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div className="flex items-start gap-3.5 sm:items-center">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#172A3A] text-[#FFFFFF] dark:bg-[#315CFF]">
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold tracking-tight text-[#172A3A] dark:text-[#FFFFFF]">
                      {displayedDataset.filename}
                    </h2>
                    {isViewingActive ? (
                      <span className="rounded-md border border-[#315CFF]/25 bg-[#315CFF]/10 px-2 py-0.5 text-[11px] font-semibold text-[#315CFF] dark:border-[#315CFF]/40 dark:bg-[#315CFF]/20 dark:text-[#A3B8FF]">
                        Active Dataset
                      </span>
                    ) : (
                      <span className="rounded-md border border-[#F28C6B]/45 bg-[#F28C6B]/18 px-2 py-0.5 text-[11px] font-semibold text-[#9A3F22] dark:border-[#F28C6B]/35 dark:bg-[#F28C6B]/16 dark:text-[#F28C6B]">
                        Previewing Inactive Dataset
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#536471] dark:text-[#B9C3CA] tabular-nums">
                    {displayedDataset.rows.toLocaleString()} rows &bull; {displayedDataset.columns} columns &bull;{" "}
                    {formatFileSize(displayedDataset.file_size)} &bull; Uploaded{" "}
                    {new Date(displayedDataset.uploaded_at).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {!isViewingActive && (
                  <button
                    type="button"
                    onClick={() => void handleActivate(displayedDataset.dataset_id)}
                    disabled={isSwitchingDataset}
                    className="btn-cobalt inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
                  >
                    <CheckCircle2 size={14} />
                    <span>Set as Active</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleOpenFilePicker}
                  disabled={isUploading || isSwitchingDataset}
                  className="btn-tangerine inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold disabled:opacity-50"
                >
                  {isUploading ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Uploading {uploadingFilename ?? "CSV"}...</span>
                    </>
                  ) : (
                    <>
                      <Upload size={14} />
                      <span>Upload Another Dataset</span>
                    </>
                  )}
                </button>

                {isViewingActive && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearActive(true)}
                    disabled={isUploading || isClearingActive}
                    className="btn-glass-secondary inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold text-[#9A3F22] hover:border-[#F28C6B]/60 dark:text-[#F28C6B]"
                  >
                    <Trash2 size={14} />
                    <span>Remove Active</span>
                  </button>
                )}
              </div>
            </div>

            {isUploading && (
              <div className="glass-inset mt-4 flex items-center gap-3 rounded-lg p-3.5 text-xs text-[#172A3A] dark:text-[#FFFFFF]">
                <Loader2 size={16} className="shrink-0 animate-spin text-[#315CFF]" />
                <span>
                  Uploading and profiling{" "}
                  <span className="font-semibold">{uploadingFilename}</span>. Existing active dataset stays preserved if upload fails.
                </span>
              </div>
            )}

            {error && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-[#F28C6B]/55 bg-[#FFF8F5] p-3.5 text-xs text-[#9A3F22] dark:border-[#F28C6B]/40 dark:bg-[#2A191B] dark:text-[#F28C6B]">
                <div className="flex items-center gap-2.5">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>{error} (Existing dataset preserved.)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setError(null)}
                  className="rounded p-1 hover:bg-black/10 dark:hover:bg-white/10"
                  aria-label="Dismiss error"
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </div>

          {/* Animated Atelier Sub-module Tabs */}
          <div className="glass-panel flex flex-wrap gap-1.5 rounded-xl p-1.5">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setFocusPreviewFlag(false);
                  }}
                  className={`relative inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                    isSelected
                      ? "text-[#FFFFFF]"
                      : "text-[#536471] hover:bg-[#F4F2ED] hover:text-[#172A3A] dark:text-[#B9C3CA] dark:hover:bg-white/[0.05] dark:hover:text-[#FFFFFF]"
                  }`}
                >
                  {isSelected && (
                    <motion.div
                      layoutId="uploadWorkspaceTab"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="btn-cobalt absolute inset-0 rounded-lg"
                    />
                  )}
                  <Icon size={14} className="relative z-10" />
                  <span className="relative z-10">{tab.label}</span>
                  {tab.id === "quality" && displayedDataset.quality_report && (
                    <span
                      className={`relative z-10 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        isSelected
                          ? "bg-white/20 text-[#FFFFFF]"
                          : "bg-[#EAE6DD] text-[#172A3A] dark:bg-[#172A3A] dark:text-[#FFFFFF]"
                      }`}
                    >
                      {displayedDataset.quality_report.overall_score.toFixed(0)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Workspace Tab Panel */}
          <motion.div
            key={`${displayedDataset.dataset_id}-${activeTab}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
          >
            {activeTab === "profile" && (
              <DatasetProfileSection
                key={displayedDataset.dataset_id}
                dataset={displayedDataset}
                initialFocusPreview={focusPreviewFlag}
              />
            )}

            {activeTab === "quality" && (
              <DataQualitySection
                key={displayedDataset.dataset_id}
                report={displayedDataset.quality_report}
                onQueueFix={handleQueueFix}
              />
            )}

            {activeTab === "cleaning" && (
              <DataCleaningSection
                key={displayedDataset.dataset_id}
                dataset={displayedDataset}
                actions={cleaningActions}
                onActionsChange={setCleaningActions}
              />
            )}

            {activeTab === "mapping" && (
              <ColumnMappingSection
                key={`${displayedDataset.dataset_id}-${displayedDataset.updated_at}`}
                dataset={displayedDataset}
              />
            )}
          </motion.div>
        </div>
      )}

      {/* Confirm Delete Dataset from Library */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.filename ?? ""}"?`}
        description="This permanently removes the CSV file and its metadata from your Dataset Library. Cleaned copies or other uploaded datasets will remain available."
        confirmLabel="Delete Dataset"
        isLoading={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => !isDeleting && setDeleteTarget(null)}
      />

      {/* Confirm Deactivate Active Dataset */}
      <ConfirmDialog
        open={confirmClearActive}
        title={`Clear active dataset "${activeDataset?.filename ?? ""}"?`}
        description="This deactivates the current dataset across Dashboard, Analytics, and AI Insights. Your uploaded file stays saved in the Dataset Library above."
        confirmLabel="Clear Active"
        isLoading={isClearingActive}
        onConfirm={() => void handleConfirmClearActive()}
        onCancel={() => !isClearingActive && setConfirmClearActive(false)}
      />
    </div>
  );
}
