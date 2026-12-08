import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  ArrowLeft,
  Sparkles,
  ChevronRight,
  CheckCircle2,
  Command,
  Compass,
  Sun,
  Moon,
} from "lucide-react";
import { navigation, type NavItem } from "../../config/navigation";
import { accentThemes } from "../../config/theme";
import { useTheme } from "../../hooks/useTheme";

const moduleCapabilities: Record<string, string[]> = {
  dashboard: [
    "Executive financial KPI band & sparklines",
    "Interactive revenue, cost & margin charts",
    "Actionable AI business insights panel",
  ],
  upload: [
    "CSV dataset import & switching",
    "Schema auto-detection & mapping",
    "Data health validation & cleaning",
  ],
  analytics: [
    "Multivariate trend exploration",
    "Regional & category coverage",
    "Schema mapping inspection",
  ],
  forecast: [
    "Predictive revenue modeling",
    "Demand & sales trends",
    "Scenario readiness insights",
  ],
  "ai-insights": [
    "Generative recommendations",
    "Dataset-grounded KPI insights",
    "Strategic action items",
  ],
  "decision-intelligence": [
    "What-If scenario simulator",
    "AI-guided decision support",
    "Risk & trade-off evaluation",
  ],
  reports: [
    "Data quality readiness summaries",
    "Active library governance",
    "Strategic briefing shortcuts",
  ],
  settings: [
    "Warm Ivory / Midnight Navy theme",
    "Dataset persistence status",
    "Platform runtime configuration",
  ],
};

export default function WorkspaceLauncher() {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [isLaunching, setIsLaunching] = useState(false);

  const focusedIndex = hoveredIndex !== null ? hoveredIndex : activeIndex;
  const activeItem: NavItem = navigation[focusedIndex] || navigation[0];
  const activeTheme = accentThemes[activeItem.color];

  const handleLaunch = useCallback(
    (path: string) => {
      if (isLaunching) return;
      setIsLaunching(true);
      setTimeout(() => {
        navigate(path);
      }, 220);
    },
    [isLaunching, navigate]
  );

  // Keyboard Navigation (Up, Down, Enter)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % navigation.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex(
          (prev) => (prev - 1 + navigation.length) % navigation.length
        );
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (activeItem) {
          handleLaunch(activeItem.path);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeItem, handleLaunch]);

  return (
    <motion.div
      animate={{
        opacity: isLaunching ? 0 : 1,
        scale: isLaunching ? 1.02 : 1,
      }}
      transition={{ duration: 0.2, ease: "easeInOut" }}
      className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#F4F2ED] font-sans text-[#172A3A] dark:bg-[#0B1620] dark:text-[#FFFFFF] select-none transition-colors duration-200"
    >
      {/* Top Navbar Header */}
      <header className="glass-panel relative z-20 flex h-20 items-center justify-between border-x-0 border-t-0 border-b px-8 md:px-12">
        <div className="flex items-center gap-4">
          <Link
            to="/"
            className="btn-glass-secondary group flex h-10 w-10 items-center justify-center rounded-lg"
            title="Return to Landing Page"
            aria-label="Return to Landing Page"
          >
            <ArrowLeft
              size={18}
              className="transition-transform group-hover:-translate-x-0.5"
            />
          </Link>

          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#172A3A] font-bold text-[#FFFFFF] dark:bg-[#315CFF]">
              D
            </div>
            <div>
              <span className="text-base font-extrabold tracking-tight">
                DecisioAI
              </span>
              <span className="ml-2.5 rounded-md border border-[#315CFF]/25 bg-[#315CFF]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#315CFF] dark:border-[#315CFF]/40 dark:bg-[#315CFF]/20 dark:text-[#A3B8FF]">
                Workspace Launcher
              </span>
            </div>
          </div>
        </div>

        {/* Shortcut Hint & Theme Switch */}
        <div className="flex items-center gap-4">
          <div className="hidden items-center gap-2 text-xs text-[#87939A] md:flex">
            <span className="glass-inset flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[11px] text-[#172A3A] dark:text-[#FFFFFF]">
              <Command size={12} /> ↑ ↓
            </span>
            <span>hover or use keys to navigate</span>
            <span className="mx-1 opacity-40">&bull;</span>
            <span className="glass-inset flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[11px] text-[#172A3A] dark:text-[#FFFFFF]">
              Enter
            </span>
            <span>to launch</span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="btn-glass-secondary flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
            aria-label={isDark ? "Switch to Warm Ivory light mode" : "Switch to Midnight Navy dark mode"}
          >
            {isDark ? (
              <Sun size={14} className="text-[#F28C6B]" />
            ) : (
              <Moon size={14} className="text-[#315CFF]" />
            )}
            <span className="hidden sm:inline">{isDark ? "Light" : "Dark"}</span>
          </button>
        </div>
      </header>

      {/* Main Interactive Spatial Workspace composition */}
      <main className="relative z-10 mx-auto flex flex-1 w-full max-w-7xl items-center px-6 py-6 lg:px-12">
        <div className="grid w-full items-center gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Left Column: Interactive Module Selection List */}
          <div className="space-y-3 lg:col-span-6 xl:col-span-6">
            <div className="mb-4">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#315CFF] dark:text-[#F28C6B]">
                <Compass size={14} />
                <span>Select Destination</span>
              </div>
              <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Choose your workspace
              </h1>
            </div>

            <div className="space-y-2">
              {navigation.map((item, index) => {
                const Icon = item.icon;
                const isFocused = focusedIndex === index;
                const itemTheme = accentThemes[item.color];

                return (
                  <motion.div
                    key={item.id}
                    onMouseEnter={() => setHoveredIndex(index)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    onClick={() => handleLaunch(item.path)}
                    animate={{
                      x: isFocused ? 10 : 0,
                      scale: isFocused ? 1.01 : 0.99,
                      opacity: isFocused ? 1 : 0.68,
                    }}
                    transition={{
                      type: "spring",
                      stiffness: 350,
                      damping: 30,
                    }}
                    className="cursor-pointer"
                  >
                    <Link
                      to={item.path}
                      onClick={(e) => {
                        e.preventDefault();
                        handleLaunch(item.path);
                      }}
                      className={`group relative flex items-center justify-between rounded-xl p-3.5 transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#315CFF]/50 ${
                        isFocused
                          ? `border ${itemTheme.launcherBorder} bg-[#FFFFFF] shadow-sm dark:bg-[#132331]`
                          : "border border-transparent bg-transparent hover:border-[#172A3A]/10 hover:bg-[#FFFFFF]/65 dark:hover:border-white/[0.08] dark:hover:bg-[#132331]/65"
                      }`}
                      aria-selected={isFocused}
                    >
                      {isFocused && (
                        <motion.div
                          layoutId="launcherActiveBar"
                          className={`absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r ${itemTheme.navIndicator}`}
                          transition={{
                            type: "spring",
                            stiffness: 400,
                            damping: 30,
                          }}
                        />
                      )}

                      <div className="flex items-center gap-4">
                        <span
                          className={`font-mono text-xs font-bold transition-colors ${
                            isFocused ? itemTheme.navIconActive : "text-[#87939A]"
                          }`}
                        >
                          0{index + 1}
                        </span>

                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-all ${
                            isFocused
                              ? itemTheme.launcherIconBg
                              : "bg-[#EAE6DD] text-[#536471] dark:bg-[#172A3A] dark:text-[#87939A]"
                          }`}
                        >
                          <Icon size={18} />
                        </div>

                        <div>
                          <h3 className="text-base font-bold">{item.label}</h3>
                          {isFocused && (
                            <motion.p
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              exit={{ opacity: 0, height: 0 }}
                              className="mt-0.5 text-xs text-[#536471] dark:text-[#B9C3CA] line-clamp-1"
                            >
                              {item.description}
                            </motion.p>
                          )}
                        </div>
                      </div>

                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-lg transition-all ${
                          isFocused
                            ? `${itemTheme.navIconActive} opacity-100`
                            : "opacity-0 group-hover:opacity-60"
                        }`}
                      >
                        <ChevronRight size={17} />
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Dynamic Live Showcase & Detail Card (Desktop) */}
          <div className="hidden lg:col-span-6 lg:block xl:col-span-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeItem.id}
                initial={{ opacity: 0, x: 18, scale: 0.98 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -18, scale: 0.98 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="glass-card relative overflow-hidden rounded-xl p-8"
              >
                <div className={`absolute left-0 top-0 h-[3px] w-full ${activeTheme.navIndicator}`} />

                <div className="relative">
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1 text-xs font-semibold ${activeTheme.launcherBadgeBg} ${activeTheme.launcherBadgeText}`}
                    >
                      <Sparkles size={13} className={activeTheme.navIconActive} />
                      Module 0{focusedIndex + 1} of 08
                    </span>

                    <span className="font-mono text-xs font-bold text-[#87939A]">
                      {activeItem.id.toUpperCase()}
                    </span>
                  </div>

                  <div className="mt-8 flex items-center gap-5">
                    <div
                      className={`flex h-14 w-14 items-center justify-center rounded-xl ${activeTheme.launcherIconBg}`}
                    >
                      {(() => {
                        const ActiveIcon = activeItem.icon;
                        return <ActiveIcon size={28} />;
                      })()}
                    </div>

                    <div>
                      <h2 className="text-3xl font-extrabold tracking-tight">
                        {activeItem.label}
                      </h2>
                      <p className={`mt-1 text-xs font-medium ${activeTheme.navIconActive}`}>
                        DecisioAI Midnight Atelier Suite
                      </p>
                    </div>
                  </div>

                  <p className="mt-6 text-sm leading-relaxed text-[#536471] dark:text-[#B9C3CA]">
                    {activeItem.description}
                  </p>

                  <div className="mt-8 space-y-3 border-t border-[#172A3A]/10 dark:border-white/[0.08] pt-6">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#87939A]">
                      Key Capabilities
                    </span>

                    <div className="space-y-2">
                      {(
                        moduleCapabilities[activeItem.id] || [
                          "Enterprise data intelligence",
                          "Seamless system integration",
                          "High-throughput analysis",
                        ]
                      ).map((capability, idx) => (
                        <div key={idx} className="flex items-center gap-3 text-xs">
                          <CheckCircle2
                            size={15}
                            className={`shrink-0 ${activeTheme.navIconActive}`}
                          />
                          <span className="font-medium">{capability}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-10 border-t border-[#172A3A]/10 dark:border-white/[0.08] pt-6">
                    <button
                      onClick={() => handleLaunch(activeItem.path)}
                      className="btn-cobalt group flex w-full items-center justify-between rounded-lg px-6 py-4 font-semibold"
                    >
                      <span className="text-sm">Launch {activeItem.label}</span>
                      <div className="flex items-center gap-2 text-xs font-medium opacity-90">
                        <span>Open Workspace</span>
                        <ArrowRight
                          size={17}
                          className="transition-transform group-hover:translate-x-1"
                        />
                      </div>
                    </button>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </main>

      {/* Bottom Footer Status Bar */}
      <footer className="glass-panel relative z-20 flex h-14 items-center justify-between border-x-0 border-b-0 border-t px-8 text-xs text-[#87939A] md:px-12">
        <div className="flex items-center gap-3">
          <span className="h-2 w-2 rounded-full bg-[#315CFF]" />
          <span className="font-medium text-[#172A3A] dark:text-[#FFFFFF]">
            DecisioAI Atelier Ready
          </span>
        </div>

        <div>
          <span>Enterprise SaaS Edition &bull; Keyboard Accessible</span>
        </div>
      </footer>
    </motion.div>
  );
}
