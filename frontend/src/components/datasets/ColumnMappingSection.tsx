import { useState } from "react";
import { Check, Loader2, RotateCcw, Tags } from "lucide-react";
import type { DatasetProfileDetail } from "../../services/uploadApi";
import { useDataset } from "../../hooks/useDataset";
import { useToast } from "../../hooks/useToast";

interface ColumnMappingSectionProps {
  dataset: DatasetProfileDetail;
}

export default function ColumnMappingSection({
  dataset,
}: ColumnMappingSectionProps) {
  const { updateDatasetColumnMappings } = useDataset();
  const { showToast } = useToast();

  const entries = dataset.column_mappings ?? [];
  const roles = dataset.supported_roles ?? [
    "Date",
    "Revenue",
    "Cost",
    "Profit",
    "Quantity",
    "Product",
    "Category",
    "Region",
    "Customer",
    "Company",
    "Employee",
    "Salary",
    "Inventory",
    "Marketing Spend",
    "Rating",
    "Unknown",
  ];

  const [draftMappings, setDraftMappings] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const entry of dataset.column_mappings ?? []) {
      initial[entry.column] = entry.selected_role;
    }
    return initial;
  });
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateDatasetColumnMappings(dataset.dataset_id, draftMappings);
      showToast({
        tone: "success",
        title: "Column mappings updated",
        description: "Dashboard, Analytics, and Simulator context refreshed with your mappings.",
      });
    } catch (err: unknown) {
      showToast({
        tone: "error",
        title: "Failed to save mappings",
        description: err instanceof Error ? err.message : "Unexpected error.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetAuto = () => {
    const auto: Record<string, string> = {};
    for (const entry of entries) {
      auto[entry.column] = entry.detected_role;
    }
    setDraftMappings(auto);
  };

  return (
    <div className="glass-card rounded-xl p-6 space-y-5 text-[#172A3A] dark:text-[#FFFFFF]">
      <div className="flex flex-col justify-between gap-4 border-b border-[#172A3A]/10 dark:border-white/[0.08] pb-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#315CFF] dark:text-[#7896FF]">
            <Tags size={15} />
            <span>Intelligent Column Mapping</span>
          </div>
          <h3 className="mt-1 text-base font-bold">
            Semantic Business Role Detection &amp; Overrides
          </h3>
          <p className="mt-0.5 text-xs text-[#536471] dark:text-[#B9C3CA]">
            Uncertain columns are marked as <span className="font-semibold">Unknown</span>. Correct any role below to refine Dashboard KPIs, Analytics, and Simulator defaults.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleResetAuto}
            disabled={isSaving}
            className="btn-glass-secondary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
          >
            <RotateCcw size={13} />
            <span>Reset to Auto</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="btn-cobalt inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Check size={13} />
            )}
            <span>Save Mappings</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[#172A3A]/10 bg-[#FFFFFF] dark:border-white/[0.08] dark:bg-[#0E1B26]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#172A3A]/10 bg-[#F4F2ED] text-[#172A3A] dark:border-white/[0.08] dark:bg-[#172A3A] dark:text-[#FFFFFF]">
            <tr>
              <th className="px-4 py-3 font-semibold">Column Name</th>
              <th className="px-4 py-3 font-semibold">Data Type</th>
              <th className="px-4 py-3 font-semibold">Auto-Detected</th>
              <th className="px-4 py-3 font-semibold">Confidence</th>
              <th className="px-4 py-3 font-semibold">Assigned Role</th>
              <th className="px-4 py-3 font-semibold">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#172A3A]/8 dark:divide-white/[0.06] text-[#536471] dark:text-[#B9C3CA]">
            {entries.map((entry) => {
              const currentRole = draftMappings[entry.column] ?? entry.selected_role;
              const isModified = currentRole !== entry.detected_role || entry.is_manual;
              const dtype = dataset.data_types?.[entry.column] ?? "Text";

              return (
                <tr
                  key={entry.column}
                  className="hover:bg-[#F4F2ED]/70 dark:hover:bg-[#172A3A]/55 transition-colors"
                >
                  <td className="px-4 py-3 font-mono font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
                    {entry.column}
                  </td>
                  <td className="px-4 py-3">{dtype}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                        entry.detected_role === "Unknown"
                          ? "border-[#172A3A]/10 bg-[#F4F2ED] text-[#87939A] dark:border-white/[0.1] dark:bg-[#172A3A] dark:text-[#87939A]"
                          : "border-[#315CFF]/25 bg-[#315CFF]/10 text-[#315CFF] dark:border-[#315CFF]/40 dark:bg-[#315CFF]/20 dark:text-[#A3B8FF]"
                      }`}
                    >
                      {entry.detected_role}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums">
                    {entry.confidence > 0 ? `${Math.round(entry.confidence * 100)}%` : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <select
                        value={currentRole}
                        onChange={(e) =>
                          setDraftMappings((prev) => ({
                            ...prev,
                            [entry.column]: e.target.value,
                          }))
                        }
                        aria-label={`Role for ${entry.column}`}
                        className="glass-input rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none"
                      >
                        {roles.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      {isModified && (
                        <span className="rounded-md border border-[#F28C6B]/45 bg-[#F28C6B]/18 px-2 py-0.5 text-[10px] font-semibold text-[#9A3F22] dark:text-[#F28C6B]">
                          Manual
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[11px]">{entry.reason}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
