import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";
import { motion } from "framer-motion";

import AIAdvisor from "../../components/decision-intelligence/AIAdvisor";
import WhatIfSimulator from "../../components/decision-intelligence/WhatIfSimulator";

function SimulatorPage() {
  const [activeTab, setActiveTab] = useState<"advisor" | "simulator">(
    "simulator"
  );

  return (
    <div className="space-y-6 text-[#172A3A] dark:text-[#FFFFFF]">
      <Link
        to="/app/decision"
        className="inline-flex items-center gap-2 rounded-lg px-2 py-1 text-xs font-semibold text-[#536471] transition hover:bg-[#EAE6DD] hover:text-[#315CFF] dark:text-[#87939A] dark:hover:bg-white/[0.06] dark:hover:text-[#7896FF]"
      >
        <ArrowLeft size={14} />
        Back to Decision Hub
      </Link>

      <div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Decision Intelligence
        </h1>

        <p className="mt-2 text-sm text-[#536471] dark:text-[#B9C3CA]">
          Use AI reasoning or simulate business scenarios to make smarter decisions.
        </p>
      </div>

      <div className="glass-panel flex w-fit gap-1.5 rounded-xl p-1.5">
        <button
          onClick={() => setActiveTab("advisor")}
          className={`relative rounded-lg px-6 py-2 text-sm font-semibold transition ${
            activeTab === "advisor"
              ? "text-[#FFFFFF]"
              : "text-[#536471] hover:bg-[#F4F2ED] hover:text-[#172A3A] dark:text-[#B9C3CA] dark:hover:bg-white/[0.05] dark:hover:text-[#FFFFFF]"
          }`}
        >
          {activeTab === "advisor" && (
            <motion.div
              layoutId="simulatorModeTab"
              transition={{ type: "spring", stiffness: 380, damping: 32 }}
              className="btn-cobalt absolute inset-0 rounded-lg"
            />
          )}
          <span className="relative z-10">AI Advisor</span>
        </button>

        <button
          onClick={() => setActiveTab("simulator")}
          className={`relative rounded-lg px-6 py-2 text-sm font-semibold transition ${
            activeTab === "simulator"
              ? "text-[#FFFFFF]"
              : "text-[#536471] hover:bg-[#F4F2ED] hover:text-[#172A3A] dark:text-[#B9C3CA] dark:hover:bg-white/[0.05] dark:hover:text-[#FFFFFF]"
          }`}
        >
          {activeTab === "simulator" && (
            <motion.div
              layoutId="simulatorModeTab"
              transition={{ type: "spring", stiffness: 380, damping: 32 }}
              className="btn-cobalt absolute inset-0 rounded-lg"
            />
          )}
          <span className="relative z-10">What-If Simulator</span>
        </button>
      </div>

      {activeTab === "advisor" ? <AIAdvisor /> : <WhatIfSimulator />}
    </div>
  );
}

export default SimulatorPage;