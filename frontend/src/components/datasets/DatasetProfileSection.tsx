import { useEffect, useState } from "react";
import {
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Hash,
  Loader2,
  Search,
  ShieldCheck,
  Table as TableIcon,
  Type,
} from "lucide-react";
import {
  fetchDatasetPreview,
  type DatasetProfileDetail,
  type PaginatedPreviewResponse,
} from "../../services/uploadApi";

interface DatasetProfileSectionProps {
  dataset: DatasetProfileDetail;
  initialFocusPreview?: boolean;
}

export default function DatasetProfileSection({
  dataset,
  initialFocusPreview = false,
}: DatasetProfileSectionProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterColumn, setFilterColumn] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [previewData, setPreviewData] = useState<PaginatedPreviewResponse | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsLoadingPreview(true);
      try {
        const res = await fetchDatasetPreview(dataset.dataset_id, {
          page,
          page_size: pageSize,
          search: searchTerm,
          column: filterColumn || undefined,
        });
        if (!cancelled) {
          setPreviewData(res);
        }
      } catch {
        // Fallback to embedded 10-row preview if paginated call fails
      } finally {
        if (!cancelled) {
          setIsLoadingPreview(false);
        }
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [dataset.dataset_id, page, pageSize, searchTerm, filterColumn]);

  const mappingByCol = new Map(
    (dataset.column_mappings ?? []).map((m) => [m.column, m.selected_role])
  );

  const previewRows = previewData?.rows ?? dataset.preview;
  const totalMatching = previewData?.total_matching ?? dataset.rows;
  const totalPages = previewData?.total_pages ?? 1;

  const qualityScore = dataset.quality_report?.overall_score ?? dataset.quality.completeness;

  return (
    <div className="space-y-6 text-[#172A3A] dark:text-[#FFFFFF]">
      {/* Overview Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="glass-card-interactive rounded-xl p-5">
          <span className="text-xs font-medium text-[#87939A]">Total Rows</span>
          <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums">
            {dataset.rows.toLocaleString()}
          </p>
        </div>

        <div className="glass-card-interactive rounded-xl p-5">
          <span className="text-xs font-medium text-[#87939A]">Total Columns</span>
          <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums">
            {dataset.columns}
          </p>
        </div>

        <div className="atelier-navy-card rounded-xl p-5">
          <span className="text-xs font-medium text-[#87939A]">
            Data Quality Score
          </span>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#F28C6B] tabular-nums">
            {qualityScore.toFixed(1)} / 100
          </p>
        </div>

        <div className="glass-card-interactive rounded-xl p-5">
          <span className="text-xs font-medium text-[#87939A]">Completeness</span>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#315CFF] dark:text-[#7896FF] tabular-nums">
            {dataset.quality.completeness.toFixed(1)}%
          </p>
        </div>

        <div className="glass-card-interactive rounded-xl p-5">
          <span className="text-xs font-medium text-[#87939A]">Duplicate Rows</span>
          <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums">
            {dataset.quality.duplicate_rows.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Date Range Banner (if date columns exist) */}
      {dataset.date_ranges && dataset.date_ranges.length > 0 && (
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#315CFF] dark:text-[#7896FF]">
            <Calendar size={15} />
            <span>Detected Date Ranges</span>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {dataset.date_ranges.map((dr) => (
              <div key={dr.column} className="glass-inset rounded-lg px-4 py-3 text-xs">
                <p className="font-mono font-bold text-[#172A3A] dark:text-[#FFFFFF]">
                  {dr.column}
                </p>
                <p className="mt-1 text-[#536471] dark:text-[#B9C3CA]">
                  {dr.min_date && dr.max_date
                    ? `${dr.min_date} → ${dr.max_date}`
                    : "No valid dates parsed"}
                </p>
                <p className="mt-0.5 text-[11px] text-[#87939A]">
                  {dr.valid_count.toLocaleString()} valid &bull; {dr.invalid_count.toLocaleString()} invalid
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Column Classification */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass-card rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#315CFF] dark:text-[#7896FF]">
            <Hash size={16} />
            <span>Numeric Columns ({dataset.numeric_columns.length})</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {dataset.numeric_columns.length > 0 ? (
              dataset.numeric_columns.map((col) => (
                <span
                  key={col}
                  className="glass-inset rounded-lg px-3 py-1.5 font-mono text-xs font-medium text-[#172A3A] dark:text-[#FFFFFF]"
                >
                  {col}
                </span>
              ))
            ) : (
              <span className="text-xs text-[#87939A]">No numeric columns identified.</span>
            )}
          </div>
        </div>

        <div className="glass-card rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#9A3F22] dark:text-[#F28C6B]">
            <Type size={16} />
            <span>Categorical Columns ({dataset.categorical_columns.length})</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {dataset.categorical_columns.length > 0 ? (
              dataset.categorical_columns.map((col) => (
                <span
                  key={col}
                  className="glass-inset rounded-lg px-3 py-1.5 font-mono text-xs font-medium text-[#172A3A] dark:text-[#FFFFFF]"
                >
                  {col}
                </span>
              ))
            ) : (
              <span className="text-xs text-[#87939A]">
                No categorical columns identified.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Column Overview: Types, Unique Values & Missing Counts */}
      <div className="glass-card rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold">
          <ShieldCheck size={18} className="text-[#315CFF] dark:text-[#7896FF]" />
          <span>Column Schema, Data Types &amp; Missing Values</span>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#172A3A]/10 bg-[#FFFFFF] dark:border-white/[0.08] dark:bg-[#0E1B26]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#172A3A]/10 bg-[#F4F2ED] text-[#172A3A] dark:border-white/[0.08] dark:bg-[#172A3A] dark:text-[#FFFFFF]">
              <tr>
                <th className="px-4 py-3 font-semibold">Column</th>
                <th className="px-4 py-3 font-semibold">Data Type</th>
                <th className="px-4 py-3 font-semibold">Mapped Role</th>
                <th className="px-4 py-3 font-semibold">Unique Values</th>
                <th className="px-4 py-3 font-semibold">Missing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#172A3A]/8 dark:divide-white/[0.06] text-[#536471] dark:text-[#B9C3CA]">
              {dataset.column_names.map((col) => {
                const missing = dataset.missing_values[col] ?? 0;
                const uniqueCount = dataset.unique_counts?.[col] ?? 0;
                const dtype = dataset.data_types?.[col] ?? "Text";
                const role = mappingByCol.get(col) ?? "Unknown";

                return (
                  <tr
                    key={col}
                    className="hover:bg-[#F4F2ED]/70 dark:hover:bg-[#172A3A]/55 transition-colors"
                  >
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
                      {col}
                    </td>
                    <td className="px-4 py-2.5">{dtype}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          role === "Unknown"
                            ? "border-[#172A3A]/10 bg-[#F4F2ED] text-[#87939A] dark:border-white/[0.1] dark:bg-[#172A3A] dark:text-[#87939A]"
                            : "border-[#315CFF]/25 bg-[#315CFF]/10 text-[#315CFF] dark:border-[#315CFF]/40 dark:bg-[#315CFF]/20 dark:text-[#A3B8FF]"
                        }`}
                      >
                        {role}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">
                      {uniqueCount.toLocaleString()}
                    </td>
                    <td
                      className={`px-4 py-2.5 font-mono font-semibold tabular-nums ${
                        missing > 0
                          ? "text-[#C95C3A] dark:text-[#F28C6B]"
                          : "text-[#315CFF] dark:text-[#7896FF]"
                      }`}
                    >
                      {missing.toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Numerical Summary Statistics */}
      {dataset.numeric_stats && dataset.numeric_stats.length > 0 && (
        <div className="glass-card rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold">
            <BarChart3 size={18} className="text-[#315CFF] dark:text-[#7896FF]" />
            <span>Numerical Summary Statistics</span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[#172A3A]/10 bg-[#FFFFFF] dark:border-white/[0.08] dark:bg-[#0E1B26]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#172A3A]/10 bg-[#F4F2ED] text-[#172A3A] dark:border-white/[0.08] dark:bg-[#172A3A] dark:text-[#FFFFFF]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Column</th>
                  <th className="px-4 py-3 font-semibold">Count</th>
                  <th className="px-4 py-3 font-semibold">Mean</th>
                  <th className="px-4 py-3 font-semibold">Median</th>
                  <th className="px-4 py-3 font-semibold">Std Dev</th>
                  <th className="px-4 py-3 font-semibold">Min</th>
                  <th className="px-4 py-3 font-semibold">Max</th>
                  <th className="px-4 py-3 font-semibold">IQR Outliers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#172A3A]/8 dark:divide-white/[0.06] text-[#536471] dark:text-[#B9C3CA]">
                {dataset.numeric_stats.map((st) => (
                  <tr
                    key={st.column}
                    className="hover:bg-[#F4F2ED]/70 dark:hover:bg-[#172A3A]/55 transition-colors"
                  >
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
                      {st.column}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">
                      {st.count.toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">
                      {st.mean !== null ? st.mean.toLocaleString() : "—"}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">
                      {st.median !== null ? st.median.toLocaleString() : "—"}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">
                      {st.std !== null ? st.std.toLocaleString() : "—"}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">
                      {st.min !== null ? st.min.toLocaleString() : "—"}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">
                      {st.max !== null ? st.max.toLocaleString() : "—"}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">
                      <span
                        className={`font-semibold ${
                          st.outliers_count > 0
                            ? "text-[#C95C3A] dark:text-[#F28C6B]"
                            : "text-[#315CFF] dark:text-[#7896FF]"
                        }`}
                      >
                        {st.outliers_count}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Categorical Value Distributions */}
      {dataset.categorical_distributions &&
        dataset.categorical_distributions.length > 0 && (
          <div className="glass-card rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-bold">Categorical Value Distributions</h3>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {dataset.categorical_distributions.map((dist) => (
                <div key={dist.column} className="glass-inset rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#172A3A] dark:text-[#FFFFFF]">
                      {dist.column}
                    </span>
                    <span className="text-[11px] text-[#87939A]">
                      {dist.unique_count} unique
                    </span>
                  </div>

                  {dist.top_values.length > 0 ? (
                    <div className="space-y-2">
                      {dist.top_values.slice(0, 5).map((tv) => (
                        <div key={tv.value} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="max-w-[160px] truncate text-[#172A3A] dark:text-[#FFFFFF]">
                              {tv.value}
                            </span>
                            <span className="font-mono text-[#87939A] tabular-nums">
                              {tv.count} ({tv.percentage}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EAE6DD] dark:bg-[#0B1620]">
                            <div
                              className="h-full rounded-full bg-[#315CFF]"
                              style={{ width: `${Math.min(100, tv.percentage)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#87939A]">No non-null values.</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

      {/* Searchable & Paginated Data Preview */}
      <div
        id="dataset-preview-table"
        className={`glass-card rounded-xl p-6 space-y-4 ${
          initialFocusPreview ? "ring-1 ring-[#315CFF]/50" : ""
        }`}
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-center gap-2 text-sm font-bold">
            <TableIcon size={18} className="text-[#315CFF] dark:text-[#7896FF]" />
            <span>Searchable Dataset Preview</span>
            {isLoadingPreview && (
              <Loader2 size={14} className="animate-spin text-[#315CFF]" />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="glass-input flex items-center gap-2 rounded-lg px-3 py-2 text-xs">
              <Search size={14} className="text-[#87939A]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="Search rows..."
                className="w-40 bg-transparent outline-none placeholder:text-[#87939A] sm:w-48"
              />
            </div>

            <select
              value={filterColumn}
              onChange={(e) => {
                setFilterColumn(e.target.value);
                setPage(1);
              }}
              aria-label="Filter search by column"
              className="glass-input rounded-lg px-3 py-2 text-xs outline-none"
            >
              <option value="">All columns</option>
              {dataset.column_names.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>

            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Rows per page"
              className="glass-input rounded-lg px-3 py-2 text-xs outline-none"
            >
              <option value={10}>10 / page</option>
              <option value={15}>15 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#172A3A]/10 bg-[#FFFFFF] dark:border-white/[0.08] dark:bg-[#0E1B26]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#172A3A]/10 bg-[#F4F2ED] text-[#172A3A] dark:border-white/[0.08] dark:bg-[#172A3A] dark:text-[#FFFFFF]">
              <tr>
                {dataset.column_names.map((colHeader) => (
                  <th
                    key={colHeader}
                    className="px-4 py-3 font-mono font-bold tracking-wide whitespace-nowrap"
                  >
                    {colHeader}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#172A3A]/8 dark:divide-white/[0.06] text-[#536471] dark:text-[#B9C3CA]">
              {previewRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={Math.max(dataset.column_names.length, 1)}
                    className="px-4 py-8 text-center text-xs text-[#87939A]"
                  >
                    No matching records found.
                  </td>
                </tr>
              ) : (
                previewRows.map((row, rowIdx) => (
                  <tr
                    key={rowIdx}
                    className="hover:bg-[#F4F2ED]/70 dark:hover:bg-[#172A3A]/55 transition-colors"
                  >
                    {dataset.column_names.map((colHeader) => {
                      const cellVal = row[colHeader];
                      const isNull =
                        cellVal === null || cellVal === undefined || cellVal === "";

                      return (
                        <td
                          key={colHeader}
                          className="px-4 py-2.5 whitespace-nowrap font-mono text-[11px] text-[#172A3A] dark:text-[#F4F2ED]"
                        >
                          {isNull ? (
                            <span className="text-[#87939A] italic">null</span>
                          ) : (
                            String(cellVal)
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="flex flex-col items-center justify-between gap-3 text-xs text-[#87939A] sm:flex-row">
          <span>
            Showing {previewRows.length} of {totalMatching.toLocaleString()} matching rows (Total:{" "}
            {dataset.rows.toLocaleString()})
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || isLoadingPreview}
              className="btn-glass-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              <ChevronLeft size={14} />
              <span>Prev</span>
            </button>
            <span className="px-2 font-mono text-[#172A3A] dark:text-[#FFFFFF]">
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || isLoadingPreview}
              className="btn-glass-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
