import { Link } from "react-router-dom";
import { ArrowRight, FlaskConical, Lightbulb, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { GlassCard, GlassBadge } from "../../components/ui/GlassPrimitives";
import { staggerContainer, staggerItem } from "../../config/motion";

const decisionCards = [
  {
    id: "what-if",
    title: "What-If Simulator",
    description:
      "Test different business scenarios by changing variables such as revenue, marketing budget, pricing, workforce, or demand and compare projected outcomes.",
    ctaLabel: "Launch Simulator",
    ctaTo: "/app/decision/what-if",
    icon: FlaskConical,
    badge: "Scenario Modeling",
  },
  {
    id: "guide",
    title: "Decision Guide",
    description:
      "Describe a complex business problem and receive AI-powered strategic recommendations and decision support based on available insights.",
    ctaLabel: "Open Decision Guide",
    ctaTo: "/app/decision/guide",
    icon: Lightbulb,
    badge: "AI Decision Support",
  },
];

export default function DecisionHubPage() {
  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      className="space-y-8 text-[#172A3A] dark:text-[#FFFFFF]"
    >
      {/* Header Banner */}
      <motion.section variants={staggerItem}>
        <GlassCard glowTop className="p-8">
          <GlassBadge tone="accent" className="w-fit">
            <Sparkles size={13} />
            <span>DecisioAI Decision Intelligence</span>
          </GlassBadge>

          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Turn strategy into confident action
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#536471] dark:text-[#B9C3CA]">
            Explore scenario simulations or leverage generative AI guidance to make data-backed high-stakes business decisions.
          </p>
        </GlassCard>
      </motion.section>

      {/* Cards Grid */}
      <section className="grid gap-6 md:grid-cols-2">
        {decisionCards.map((card) => {
          const Icon = card.icon;

          return (
            <motion.div key={card.id} variants={staggerItem}>
              <Link to={card.ctaTo} className="group block h-full focus:outline-none">
                <GlassCard
                  interactive
                  glowTop
                  className="flex h-full flex-col justify-between p-8"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#172A3A] text-[#FFFFFF] dark:bg-[#315CFF]">
                        <Icon size={21} />
                      </div>

                      <GlassBadge tone="default">{card.badge}</GlassBadge>
                    </div>

                    <h2 className="mt-6 text-2xl font-bold tracking-tight transition-colors group-hover:text-[#315CFF] dark:group-hover:text-[#7896FF]">
                      {card.title}
                    </h2>

                    <p className="mt-3 text-sm leading-relaxed text-[#536471] dark:text-[#B9C3CA]">
                      {card.description}
                    </p>
                  </div>

                  <div className="mt-8 flex items-center gap-2 border-t border-[#172A3A]/8 dark:border-white/[0.08] pt-5 text-sm font-semibold text-[#315CFF] dark:text-[#7896FF]">
                    <span>{card.ctaLabel}</span>
                    <ArrowRight
                      size={16}
                      className="transition-transform duration-200 group-hover:translate-x-1"
                    />
                  </div>
                </GlassCard>
              </Link>
            </motion.div>
          );
        })}
      </section>
    </motion.div>
  );
}
