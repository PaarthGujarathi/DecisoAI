import { motion, type HTMLMotionProps } from "framer-motion";
import type { ReactNode } from "react";
import { smoothEase } from "../../config/motion";

interface GlassCardProps extends HTMLMotionProps<"div"> {
  children: ReactNode;
  interactive?: boolean;
  glowTop?: boolean;
  className?: string;
}

export function GlassCard({
  children,
  interactive = false,
  glowTop = false,
  className = "",
  ...rest
}: GlassCardProps) {
  return (
    <motion.div
      whileHover={interactive ? { y: -2 } : undefined}
      transition={{ duration: 0.18, ease: smoothEase }}
      className={`relative overflow-hidden rounded-xl ${
        interactive ? "glass-card-interactive" : "glass-card"
      } ${className}`}
      {...rest}
    >
      {glowTop && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#315CFF]" />
      )}
      {children}
    </motion.div>
  );
}

export function GlassBadge({
  children,
  tone = "default",
  className = "",
}: {
  children: ReactNode;
  tone?: "default" | "accent" | "tangerine" | "papaya" | "success" | "warning" | "danger" | "info";
  className?: string;
}) {
  const toneClass = {
    default:
      "border-[#172A3A]/12 bg-[#F4F2ED] text-[#172A3A] dark:border-white/[0.12] dark:bg-[#172A3A] dark:text-[#F4F2ED]",
    accent:
      "border-[#315CFF]/25 bg-[#315CFF]/10 text-[#315CFF] dark:border-[#315CFF]/40 dark:bg-[#315CFF]/20 dark:text-[#A3B8FF]",
    tangerine:
      "border-[#F28C6B]/45 bg-[#F28C6B]/18 text-[#9A3F22] dark:border-[#F28C6B]/35 dark:bg-[#F28C6B]/16 dark:text-[#F28C6B]",
    papaya:
      "border-[#F28C6B]/45 bg-[#F28C6B]/18 text-[#9A3F22] dark:border-[#F28C6B]/35 dark:bg-[#F28C6B]/16 dark:text-[#F28C6B]",
    success:
      "border-[#315CFF]/25 bg-[#315CFF]/10 text-[#1F44CC] dark:border-[#315CFF]/40 dark:bg-[#315CFF]/20 dark:text-[#A3B8FF]",
    warning:
      "border-[#F28C6B]/45 bg-[#F28C6B]/18 text-[#9A3F22] dark:border-[#F28C6B]/35 dark:bg-[#F28C6B]/16 dark:text-[#F28C6B]",
    danger:
      "border-[#B94A48]/35 bg-[#B94A48]/10 text-[#9B2C2C] dark:border-[#F28C6B]/40 dark:bg-[#3B1E1F]/70 dark:text-[#FFB39E]",
    info:
      "border-[#87939A]/30 bg-[#87939A]/12 text-[#172A3A] dark:border-[#87939A]/30 dark:bg-[#172A3A] dark:text-[#D5DCE0]",
  }[tone];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${toneClass} ${className}`}
    >
      {children}
    </span>
  );
}

export function GlassSkeleton({ className = "h-24 w-full" }: { className?: string }) {
  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-[#172A3A]/10 bg-[#EAE6DD]/70 dark:border-white/[0.08] dark:bg-[#132331] ${className}`}
    >
      <motion.div
        animate={{ x: ["-100%", "100%"] }}
        transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
        className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 dark:via-white/[0.05] to-transparent"
      />
    </div>
  );
}
