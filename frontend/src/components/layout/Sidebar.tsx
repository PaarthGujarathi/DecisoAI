import { Link, NavLink, useLocation } from "react-router-dom";
import { ChevronLeft, ChevronRight, Menu, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";

import { navigation } from "../../config/navigation";
import { useSidebar } from "../../hooks/useSidebar";
import { useDataset } from "../../hooks/useDataset";

export default function Sidebar() {
  const { collapsed, toggleSidebar } = useSidebar();
  const { activeDataset } = useDataset();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* Mobile Toggle Button */}
      <motion.button
        whileTap={{ scale: 0.95 }}
        onClick={() => setMobileOpen(true)}
        className="btn-cobalt fixed bottom-5 right-5 z-40 flex h-11 w-11 items-center justify-center rounded-xl md:hidden"
        aria-label="Open Navigation"
      >
        <Menu size={20} />
      </motion.button>

      {/* Mobile Backdrop Overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-40 bg-[#172A3A]/45 backdrop-blur-xs md:hidden"
          />
        )}
      </AnimatePresence>

      {/* Editorial Midnight Atelier Sidebar */}
      <motion.aside
        initial={{ x: -16, opacity: 0 }}
        animate={{
          x: 0,
          opacity: 1,
          width: collapsed ? 80 : 252,
        }}
        transition={{
          duration: 0.24,
          ease: [0.22, 1, 0.36, 1],
        }}
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#172A3A]/10 bg-[#FFFFFF] shadow-[1px_0_12px_rgba(23,42,58,0.03)] dark:border-white/[0.08] dark:bg-[#0E1B26] transition-transform duration-300 md:static md:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        {/* Header / Brand Link */}
        <div className="flex h-[72px] items-center justify-between border-b border-[#172A3A]/8 dark:border-white/[0.08] px-4">
          <Link
            to="/"
            className="group flex items-center gap-3 rounded-lg p-1.5 transition-colors hover:bg-[#F4F2ED] dark:hover:bg-white/[0.04] focus:outline-none focus:ring-2 focus:ring-[#315CFF]/35"
            title="Return to DecisioAI Home Page"
            aria-label="DecisioAI Home Page"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#172A3A] text-sm font-extrabold text-[#FFFFFF] dark:bg-[#315CFF]">
              D
            </div>
            {!collapsed && (
              <div>
                <h1 className="text-sm font-extrabold tracking-tight leading-none text-[#172A3A] dark:text-[#FFFFFF]">
                  DecisioAI
                </h1>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-[#87939A]">
                  Atelier Suite
                </p>
              </div>
            )}
          </Link>

          <button
            onClick={toggleSidebar}
            className="hidden rounded-lg border border-[#172A3A]/10 bg-[#F4F2ED] p-1.5 text-[#536471] transition hover:border-[#315CFF]/35 hover:text-[#172A3A] dark:border-white/[0.09] dark:bg-[#172A3A] dark:text-[#87939A] dark:hover:text-[#FFFFFF] md:flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>

          <button
            onClick={() => setMobileOpen(false)}
            className="flex rounded-lg p-1.5 text-[#87939A] hover:bg-[#F4F2ED] dark:hover:bg-white/[0.06] md:hidden"
            aria-label="Close Navigation"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation List */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
          {!collapsed && (
            <div className="mb-2.5 px-3 text-[10px] font-bold uppercase tracking-widest text-[#87939A]">
              Navigation
            </div>
          )}
          {navigation.map((item) => {
            const isActive = location.pathname.startsWith(item.path);

            return (
              <NavLink
                key={item.id}
                to={item.path}
                onClick={() => setMobileOpen(false)}
                className={`group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] transition-colors duration-150 ${
                  isActive
                    ? "font-semibold text-[#172A3A] dark:text-[#FFFFFF]"
                    : "font-medium text-[#536471] hover:bg-[#F4F2ED] hover:text-[#172A3A] dark:text-[#87939A] dark:hover:bg-white/[0.04] dark:hover:text-[#FFFFFF]"
                }`}
                title={collapsed ? item.label : undefined}
              >
                {isActive && (
                  <motion.div
                    layoutId="sidebarActivePill"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-[#315CFF]/[0.08] dark:bg-[#315CFF]/[0.18]"
                  />
                )}

                {isActive && (
                  <motion.div
                    layoutId="sidebarActiveIndicator"
                    className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-[#315CFF]"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}

                <item.icon
                  size={17}
                  strokeWidth={isActive ? 2.1 : 1.75}
                  className={`relative z-10 shrink-0 transition-colors ${
                    isActive
                      ? "text-[#315CFF] dark:text-[#7896FF]"
                      : "text-[#87939A] group-hover:text-[#172A3A] dark:group-hover:text-[#FFFFFF]"
                  }`}
                />

                {!collapsed && (
                  <span className="relative z-10 min-w-0 flex-1 truncate">
                    {item.label}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Refined Dataset Connection Footer */}
        <div className="border-t border-[#172A3A]/8 dark:border-white/[0.08] p-3">
          {!collapsed ? (
            <div className="rounded-lg border border-[#172A3A]/10 bg-[#F4F2ED] px-3 py-2.5 text-xs dark:border-white/[0.08] dark:bg-[#132331]">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold text-[#172A3A] dark:text-[#FFFFFF]">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      activeDataset ? "bg-[#315CFF]" : "bg-[#F28C6B]"
                    }`}
                  />
                  {activeDataset ? "Dataset Active" : "No Dataset"}
                </span>
                <span className="font-mono text-[10px] text-[#87939A]">v2.0</span>
              </div>
              {activeDataset && (
                <p className="mt-1 truncate font-mono text-[10px] text-[#536471] dark:text-[#87939A]">
                  {activeDataset.filename}
                </p>
              )}
            </div>
          ) : (
            <div className="flex justify-center py-1">
              <div
                className={`h-2 w-2 rounded-full ${
                  activeDataset ? "bg-[#315CFF]" : "bg-[#F28C6B]"
                }`}
              />
            </div>
          )}
        </div>
      </motion.aside>
    </>
  );
}
