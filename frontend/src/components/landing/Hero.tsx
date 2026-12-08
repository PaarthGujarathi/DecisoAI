import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, BrainCircuit, TrendingUp, Upload, Sparkles, Sun, Moon } from "lucide-react";
import { motion } from "framer-motion";
import BusinessDataScene from "./BusinessDataScene";
import { GlassCard, GlassBadge } from "../ui/GlassPrimitives";
import { smoothEase, staggerContainer, staggerItem } from "../../config/motion";
import { useTheme } from "../../hooks/useTheme";

const heroFeatures = [
  {
    icon: Upload,
    color: "text-[#315CFF] dark:text-[#7896FF]",
    bg: "border-[#315CFF]/20 bg-[#315CFF]/10 dark:border-[#315CFF]/35 dark:bg-[#315CFF]/20",
    title: "Smart Data Upload",
    description:
      "Import CSV datasets securely for automated schema detection, data quality scoring, and cleaning.",
  },
  {
    icon: TrendingUp,
    color: "text-[#9A3F22] dark:text-[#F28C6B]",
    bg: "border-[#F28C6B]/45 bg-[#F28C6B]/18 dark:border-[#F28C6B]/35 dark:bg-[#F28C6B]/16",
    title: "Financial Forecasting",
    description:
      "Explore revenue trends, cost-to-revenue dynamics, and What-If scenarios driven by your dataset.",
  },
  {
    icon: BrainCircuit,
    color: "text-[#172A3A] dark:text-[#FFFFFF]",
    bg: "border-[#172A3A]/14 bg-[#F4F2ED] dark:border-white/[0.12] dark:bg-[#172A3A]",
    title: "AI Decision Support",
    description:
      "Receive structured strategic recommendations powered by Google Gemini decision models.",
  },
];

export default function Hero() {
  const navigate = useNavigate();
  const [isTransitioning, setIsTransitioning] = useState(false);
  const { isDark, toggleTheme } = useTheme();

  const handleStartAnalysing = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isTransitioning) return;
    setIsTransitioning(true);
    setTimeout(() => {
      navigate("/workspace");
    }, 260);
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#F4F2ED] text-[#172A3A] dark:bg-[#0B1620] dark:text-[#FFFFFF] select-none font-sans transition-colors duration-200">
      {/* 3D Interactive Business Data Visualization Background */}
      <BusinessDataScene isTransitioning={isTransitioning} isDark={isDark} />

      {/* Subtle Warm Ivory / Midnight Navy Foreground Vignette */}
      <div className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_left,_rgba(244,242,237,0.94)_42%,_transparent_78%)] dark:bg-[radial-gradient(ellipse_at_left,_rgba(11,22,32,0.94)_42%,_transparent_78%)]" />

      {/* Minimal Floating Top Bar */}
      <header className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-6 pt-6 lg:px-12">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#172A3A] font-extrabold text-[#FFFFFF] dark:bg-[#315CFF]">
            D
          </div>
          <span className="text-base font-extrabold tracking-tight">DecisioAI</span>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="btn-glass-secondary inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold"
          aria-label={isDark ? "Switch to Warm Ivory light mode" : "Switch to Midnight Navy dark mode"}
        >
          {isDark ? (
            <>
              <Sun size={14} className="text-[#F28C6B]" />
              <span>Warm Ivory</span>
            </>
          ) : (
            <>
              <Moon size={14} className="text-[#315CFF]" />
              <span>Midnight Navy</span>
            </>
          )}
        </button>
      </header>

      {/* Main Content Composition */}
      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-4.5rem)] max-w-7xl flex-col justify-center px-6 py-12 lg:px-12">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          {/* Left Column: Hero Copy & Actions */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, ease: smoothEase }}
            className="lg:col-span-7"
          >
            <GlassBadge tone="accent" className="mb-5 px-3 py-1 font-mono tracking-wider uppercase">
              <Sparkles size={12} />
              <span>DecisioAI &bull; Financial Intelligence</span>
            </GlassBadge>

            <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl lg:text-7xl leading-none">
              Transform Business Data into{" "}
              <span className="text-[#315CFF] dark:text-[#F28C6B]">
                Intelligent Decisions
              </span>
            </h1>

            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-[#536471] dark:text-[#B9C3CA]">
              DecisioAI brings clarity to enterprise financial metrics. Profile datasets, simulate strategic scenarios, and receive AI-guided recommendations in a refined workspace.
            </p>

            {/* CTA Buttons */}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                onClick={handleStartAnalysing}
                className="btn-cobalt group inline-flex items-center gap-2.5 rounded-lg px-8 py-4 text-base font-semibold focus:outline-none focus:ring-2 focus:ring-[#315CFF]/50"
              >
                <span>Start Analysing</span>
                <ArrowRight
                  size={18}
                  className="transition-transform duration-200 group-hover:translate-x-1"
                />
              </button>

              <a
                href="#features"
                className="btn-glass-secondary rounded-lg px-8 py-4 text-base font-semibold"
              >
                Learn More
              </a>
            </div>
          </motion.div>

          {/* Right Column: 3D Visualization Focal Window */}
          <div className="hidden lg:col-span-5 lg:block h-full min-h-[360px] pointer-events-none" />
        </div>

        {/* Feature Cards Showcase */}
        <motion.div
          id="features"
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="mt-16 grid gap-6 md:grid-cols-3"
        >
          {heroFeatures.map((feature) => {
            const Icon = feature.icon;
            return (
              <motion.div key={feature.title} variants={staggerItem}>
                <GlassCard interactive glowTop className="h-full p-6">
                  <div
                    className={`mb-4 flex h-11 w-11 items-center justify-center rounded-lg border ${feature.bg} ${feature.color}`}
                  >
                    <Icon size={21} />
                  </div>
                  <h3 className="text-lg font-bold">{feature.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#536471] dark:text-[#B9C3CA]">
                    {feature.description}
                  </p>
                </GlassCard>
              </motion.div>
            );
          })}
        </motion.div>
      </div>
    </div>
  );
}
