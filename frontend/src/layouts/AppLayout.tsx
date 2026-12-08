import { Outlet, useLocation } from "react-router-dom";
import { motion } from "framer-motion";

import Sidebar from "../components/layout/Sidebar";
import Header from "../components/layout/Header";
import { navigation } from "../config/navigation";
import { accentThemes } from "../config/theme";
import { smoothEase } from "../config/motion";

export default function AppLayout() {
  const location = useLocation();

  const currentItem = navigation.find(
    (item) =>
      location.pathname === item.path ||
      location.pathname.startsWith(item.path + "/")
  );

  const theme = currentItem ? accentThemes[currentItem.color] : accentThemes.slate;

  return (
    <div
      className={`relative flex h-screen overflow-hidden text-[#172A3A] dark:text-[#FFFFFF] transition-colors duration-200 ${theme.surfaceBg}`}
    >
      <Sidebar />

      <div className="relative z-10 flex flex-1 flex-col overflow-hidden">
        <Header />

        <motion.main
          key={location.pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.24,
            ease: smoothEase,
          }}
          className="flex-1 overflow-y-auto px-5 py-6 md:px-8 md:py-7"
        >
          <div className="mx-auto max-w-[1380px] pb-12">
            <Outlet />
          </div>
        </motion.main>
      </div>
    </div>
  );
}
