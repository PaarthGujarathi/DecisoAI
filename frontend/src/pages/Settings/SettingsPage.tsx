import { Link } from "react-router-dom";
import { Settings, Server, Database, Palette, ArrowRight, Sun, Moon } from "lucide-react";
import { motion } from "framer-motion";
import { useDataset } from "../../hooks/useDataset";
import { useTheme } from "../../hooks/useTheme";
import { GlassCard, GlassBadge } from "../../components/ui/GlassPrimitives";
import { staggerContainer, staggerItem } from "../../config/motion";

function SettingsPage() {
  const { activeDataset, datasets } = useDataset();
  const { isDark, setTheme } = useTheme();

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      className="space-y-8 text-[#172A3A] dark:text-[#FFFFFF]"
    >
      <motion.section variants={staggerItem}>
        <GlassCard glowTop className="p-6 md:p-8">
          <GlassBadge tone="accent" className="w-fit">
            <Settings size={13} />
            <span>Workspace Configuration</span>
          </GlassBadge>
          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            Platform Settings
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#536471] dark:text-[#B9C3CA]">
            Switch between Warm Ivory light mode and Midnight Navy dark mode, and review dataset persistence status.
          </p>
        </GlassCard>
      </motion.section>

      <motion.section variants={staggerItem} className="grid gap-6 md:grid-cols-3">
        <GlassCard interactive glowTop className="p-6 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Dataset Persistence</span>
            <Database size={16} className="text-[#315CFF] dark:text-[#7896FF]" />
          </div>
          <p className="text-xs text-[#536471] dark:text-[#B9C3CA]">
            Active dataset is synchronized across browser sessions and FastAPI storage.
          </p>
          <div className="glass-inset rounded-lg px-3.5 py-2.5 text-xs">
            <p className="text-[#87939A]">
              Library Count:{" "}
              <span className="font-mono font-semibold text-[#172A3A] dark:text-[#FFFFFF] tabular-nums">
                {datasets.length}
              </span>
            </p>
            <p className="mt-1 truncate text-[#87939A]">
              Active:{" "}
              <span className="font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
                {activeDataset?.filename ?? "None"}
              </span>
            </p>
          </div>
          <Link
            to="/app/upload"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#315CFF] transition hover:underline dark:text-[#7896FF]"
          >
            <span>Manage Datasets</span>
            <ArrowRight size={13} />
          </Link>
        </GlassCard>

        <GlassCard interactive glowTop className="p-6 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Backend API Connection</span>
            <Server size={16} className="text-[#C95C3A] dark:text-[#F28C6B]" />
          </div>
          <p className="text-xs text-[#536471] dark:text-[#B9C3CA]">
            Analytics, cleaning, AI insights, and What-If simulation endpoints are active.
          </p>
          <div className="glass-inset flex items-center justify-between rounded-lg px-3.5 py-2.5 text-xs">
            <span className="text-[#87939A]">Endpoint</span>
            <span className="font-mono font-semibold text-[#315CFF] dark:text-[#7896FF]">
              localhost:8000
            </span>
          </div>
        </GlassCard>

        <GlassCard interactive glowTop className="p-6 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Midnight Atelier Appearance</span>
            <Palette size={16} className="text-[#315CFF] dark:text-[#7896FF]" />
          </div>
          <p className="text-xs text-[#536471] dark:text-[#B9C3CA]">
            Choose between Warm Ivory editorial light mode and Midnight Navy dark mode.
          </p>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                !isDark
                  ? "border-[#315CFF] bg-[#315CFF]/10 text-[#315CFF]"
                  : "border-white/[0.1] bg-[#172A3A] text-[#B9C3CA] hover:text-[#FFFFFF]"
              }`}
            >
              <Sun size={14} />
              <span>Warm Ivory</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                isDark
                  ? "border-[#315CFF] bg-[#315CFF]/22 text-[#FFFFFF]"
                  : "border-[#172A3A]/12 bg-[#F4F2ED] text-[#536471] hover:text-[#172A3A]"
              }`}
            >
              <Moon size={14} />
              <span>Midnight Navy</span>
            </button>
          </div>
        </GlassCard>
      </motion.section>
    </motion.div>
  );
}

export default SettingsPage;
