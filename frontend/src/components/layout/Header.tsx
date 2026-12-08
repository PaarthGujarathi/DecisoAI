import { Bell, Search, ChevronRight, Database, Moon, Sun } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { navigation } from "../../config/navigation";
import { useDataset } from "../../hooks/useDataset";
import { useToast } from "../../hooks/useToast";
import { useTheme } from "../../hooks/useTheme";

function Header() {
  const location = useLocation();
  const { datasets, activeDataset, switchActiveDataset, isSwitchingDataset } =
    useDataset();
  const { showToast } = useToast();
  const { isDark, toggleTheme } = useTheme();

  const currentItem = navigation.find(
    (item) =>
      location.pathname === item.path ||
      location.pathname.startsWith(item.path + "/")
  );

  const title = currentItem ? currentItem.label : "Application";
  let description = currentItem
    ? currentItem.description
    : "Manage your business intelligence.";
  let subTitle = "";

  if (location.pathname === "/app/decision/what-if") {
    subTitle = "What-If Simulator";
    description =
      "Test business scenarios, change variables, and compare projected outcomes.";
  } else if (location.pathname === "/app/decision/guide") {
    subTitle = "Decision Guide";
    description =
      "Describe a business problem and receive AI-powered decision recommendations.";
  }

  async function handleQuickSwitch(datasetId: string) {
    if (!datasetId || datasetId === activeDataset?.dataset_id) return;
    try {
      const activated = await switchActiveDataset(datasetId);
      showToast({
        tone: "success",
        title: "Active dataset switched",
        description: `Switched to "${activated.filename}".`,
      });
    } catch (err: unknown) {
      showToast({
        tone: "error",
        title: "Failed to switch dataset",
        description: err instanceof Error ? err.message : "Unexpected error.",
      });
    }
  }

  return (
    <header className="glass-panel sticky top-0 z-30 border-x-0 border-t-0 border-b px-6 py-3.5 md:px-8">
      <div className="mx-auto flex max-w-[1380px] flex-col justify-between gap-3 md:flex-row md:items-center">
        {/* Left / Title & Breadcrumbs */}
        <div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#87939A]">
            <Link
              to="/workspace"
              className="rounded px-1 py-0.5 text-[#536471] transition-colors hover:text-[#315CFF] dark:text-[#87939A] dark:hover:text-[#7896FF] focus:outline-none focus:ring-2 focus:ring-[#315CFF]/35"
              title="Go to Workspace Launcher"
            >
              Workspace
            </Link>

            <ChevronRight size={13} className="text-[#87939A]" />

            <span className="font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
              {title}
            </span>

            {subTitle && (
              <>
                <ChevronRight size={13} className="text-[#87939A]" />
                <span className="font-semibold text-[#315CFF] dark:text-[#7896FF]">
                  {subTitle}
                </span>
              </>
            )}
          </div>

          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h1 className="text-lg font-extrabold tracking-tight text-[#172A3A] dark:text-[#FFFFFF] sm:text-xl">
              {subTitle || title}
            </h1>
            <p className="hidden text-xs text-[#87939A] xl:block">{description}</p>
          </div>
        </div>

        {/* Right / Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {datasets.length > 1 ? (
            <div className="hidden sm:flex items-center gap-2 rounded-lg border border-[#172A3A]/12 bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#172A3A] dark:border-white/[0.1] dark:bg-[#172A3A] dark:text-[#FFFFFF]">
              <Database size={13} className="shrink-0 text-[#315CFF] dark:text-[#7896FF]" />
              <select
                value={activeDataset?.dataset_id ?? ""}
                onChange={(e) => void handleQuickSwitch(e.target.value)}
                disabled={isSwitchingDataset}
                aria-label="Switch active dataset"
                className="max-w-[180px] bg-transparent text-xs font-semibold text-[#172A3A] dark:text-[#FFFFFF] outline-none"
              >
                {!activeDataset && <option value="">Select dataset...</option>}
                {datasets.map((d) => (
                  <option
                    key={d.dataset_id}
                    value={d.dataset_id}
                    className="bg-[#FFFFFF] text-[#172A3A] dark:bg-[#172A3A] dark:text-[#FFFFFF]"
                  >
                    {d.filename} ({d.rows.toLocaleString()} rows)
                  </option>
                ))}
              </select>
            </div>
          ) : activeDataset ? (
            <Link
              to="/app/upload"
              className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-[#172A3A]/12 bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#172A3A] transition hover:border-[#315CFF]/40 dark:border-white/[0.1] dark:bg-[#172A3A] dark:text-[#FFFFFF]"
              title={`Active dataset: ${activeDataset.filename} (${activeDataset.rows.toLocaleString()} rows)`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#315CFF]" />
              <Database size={13} className="text-[#315CFF] dark:text-[#7896FF]" />
              <span className="max-w-[150px] truncate font-semibold">
                {activeDataset.filename}
              </span>
              <span className="text-[#87939A]">
                ({activeDataset.rows.toLocaleString()})
              </span>
            </Link>
          ) : null}

          {/* Search Bar */}
          <div className="glass-input flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs">
            <Search size={14} className="text-[#87939A]" />
            <input
              type="text"
              placeholder="Search tools, datasets..."
              className="w-36 bg-transparent text-[#172A3A] dark:text-[#FFFFFF] outline-none placeholder:text-[#87939A] md:w-44"
            />
          </div>

          {/* Warm Ivory / Midnight Navy Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="btn-glass-secondary flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#172A3A] dark:text-[#FFFFFF]"
            aria-label={
              isDark
                ? "Switch to Warm Ivory light mode"
                : "Switch to Midnight Navy dark mode"
            }
            title={isDark ? "Warm Ivory (Light)" : "Midnight Navy (Dark)"}
          >
            {isDark ? (
              <Sun size={14} className="text-[#F28C6B]" />
            ) : (
              <Moon size={14} className="text-[#315CFF]" />
            )}
            <span className="hidden lg:inline">{isDark ? "Light" : "Dark"}</span>
          </button>

          {/* Notification Button */}
          <button
            className="btn-glass-secondary flex h-8 w-8 items-center justify-center rounded-lg text-[#536471] hover:text-[#172A3A] dark:text-[#87939A] dark:hover:text-[#FFFFFF]"
            aria-label="Notifications"
          >
            <Bell size={15} />
          </button>

          {/* Monogram Avatar */}
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#172A3A] text-xs font-bold text-[#FFFFFF] dark:bg-[#315CFF]">
            PS
          </div>
        </div>
      </div>
    </header>
  );
}

export default Header;
