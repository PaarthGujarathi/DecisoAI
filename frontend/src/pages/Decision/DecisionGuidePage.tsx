import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, BrainCircuit, Sparkles, Send } from "lucide-react";
import { motion } from "framer-motion";
import { GlassCard, GlassBadge } from "../../components/ui/GlassPrimitives";
import { staggerContainer, staggerItem } from "../../config/motion";

const suggestedScenarios = [
  {
    title: "Pricing Optimization",
    description:
      "Evaluate price elasticity and margin trade-offs before updating SaaS tier pricing.",
    prompt:
      "Evaluate price elasticity and gross margin trade-offs if we increase enterprise subscription pricing by 12% next quarter.",
    iconColor: "text-[#315CFF] dark:text-[#7896FF]",
  },
  {
    title: "Capacity Expansion",
    description:
      "Determine optimal timing for expanding fulfillment centers based on projected growth.",
    prompt:
      "Should we open a second regional fulfillment hub now or outsource overflow logistics for the next two quarters?",
    iconColor: "text-[#C95C3A] dark:text-[#F28C6B]",
  },
  {
    title: "Budget Allocation",
    description:
      "Compare customer acquisition ROI across search, social, and direct channels.",
    prompt:
      "How should we reallocate 20% of our marketing budget between paid search, social campaigns, and partner referrals?",
    iconColor: "text-[#315CFF] dark:text-[#7896FF]",
  },
];

export default function DecisionGuidePage() {
  const [problemDescription, setProblemDescription] = useState("");

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      className="space-y-6 text-[#172A3A] dark:text-[#FFFFFF]"
    >
      {/* Back Button */}
      <motion.div variants={staggerItem}>
        <Link
          to="/app/decision"
          className="inline-flex items-center gap-2 rounded-lg px-2 py-1 text-xs font-semibold text-[#536471] transition hover:bg-[#EAE6DD] hover:text-[#315CFF] dark:text-[#87939A] dark:hover:bg-white/[0.06] dark:hover:text-[#7896FF]"
        >
          <ArrowLeft size={14} />
          Back to Decision Hub
        </Link>
      </motion.div>

      {/* Main Container */}
      <motion.div variants={staggerItem}>
        <GlassCard glowTop className="p-8">
          <GlassBadge tone="accent" className="w-fit">
            <BrainCircuit size={13} />
            <span>AI Decision Assistant</span>
          </GlassBadge>

          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            Decision Guide
          </h1>

          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#536471] dark:text-[#B9C3CA]">
            Describe a business decision or operational dilemma. Our AI engine will analyze constraints, evaluate trade-offs, and recommend structured actions.
          </p>

          {/* Input Form Area */}
          <div className="mt-6 space-y-4">
            <div>
              <label htmlFor="problem-input" className="block text-xs font-semibold">
                Describe your business decision problem
              </label>
              <textarea
                id="problem-input"
                rows={5}
                value={problemDescription}
                onChange={(e) => setProblemDescription(e.target.value)}
                placeholder="e.g. Should we increase our digital marketing spending by 25% next quarter or expand our regional sales workforce?"
                className="glass-input mt-2 w-full rounded-lg p-4 text-xs placeholder:text-[#87939A]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-[#87939A]">
                Powered by Google Gemini Decision Analytics
              </span>

              <button
                type="button"
                disabled={!problemDescription.trim()}
                className="btn-cobalt inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send size={14} />
                Analyze Decision
              </button>
            </div>
          </div>
        </GlassCard>
      </motion.div>

      {/* Suggested Scenarios */}
      <motion.section variants={staggerItem} className="grid gap-4 md:grid-cols-3">
        {suggestedScenarios.map((scenario) => (
          <GlassCard
            key={scenario.title}
            interactive
            onClick={() => setProblemDescription(scenario.prompt)}
            className="cursor-pointer p-5"
          >
            <Sparkles className={`mb-2.5 ${scenario.iconColor}`} size={18} />
            <h3 className="text-xs font-bold">{scenario.title}</h3>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#536471] dark:text-[#B9C3CA]">
              {scenario.description}
            </p>
          </GlassCard>
        ))}
      </motion.section>
    </motion.div>
  );
}
