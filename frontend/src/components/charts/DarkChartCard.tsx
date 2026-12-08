import ReactECharts from "echarts-for-react";
import type { EChartsOption } from "echarts-for-react";
import { motion } from "framer-motion";
import { AlertCircle } from "lucide-react";
import type { ReactNode } from "react";
import { smoothEase } from "../../config/motion";

interface DarkChartCardProps {
  title: string;
  subtitle?: string;
  available: boolean;
  emptyMessage: string;
  option?: EChartsOption;
  height?: number;
  className?: string;
  headerBadge?: ReactNode;
}

export default function DarkChartCard({
  title,
  subtitle,
  available,
  emptyMessage,
  option,
  height = 360,
  className = "",
  headerBadge,
}: DarkChartCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: smoothEase }}
      className={`glass-card-interactive relative overflow-hidden rounded-xl p-6 ${className}`}
    >
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-bold tracking-tight text-[#172A3A] dark:text-[#FFFFFF]">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[#87939A]">{subtitle}</p>
          )}
        </div>
        {headerBadge && <div className="shrink-0">{headerBadge}</div>}
      </div>

      {available && option ? (
        <ReactECharts
          option={{
            animationDuration: 620,
            animationEasing: "cubicOut",
            ...option,
          }}
          style={{ height: `${height}px`, width: "100%" }}
          notMerge={true}
          lazyUpdate={true}
        />
      ) : (
        <div
          style={{ height: `${height}px` }}
          className="glass-inset flex flex-col items-center justify-center rounded-lg border-dashed px-6 text-center"
        >
          <AlertCircle size={22} className="mb-2 text-[#87939A]" />
          <p className="text-sm font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
            Visualization Unavailable
          </p>
          <p className="mt-1 max-w-md text-xs text-[#87939A]">
            {emptyMessage}
          </p>
        </div>
      )}
    </motion.div>
  );
}
