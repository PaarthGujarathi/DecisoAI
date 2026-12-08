import type { NavItem } from "./navigation";

export type ModuleColor = NavItem["color"];

export interface AccentTheme {
  navActiveBg: string;
  navActiveText: string;
  navIndicator: string;
  navIconActive: string;
  surfaceBg: string;
  launcherBorder: string;
  launcherBadgeBg: string;
  launcherBadgeText: string;
  launcherIconBg: string;
  launcherButtonBg: string;
  launcherButtonHover: string;
  launcherItemBg: string;
  launcherShadow: string;
}

const cobaltTheme: AccentTheme = {
  navActiveBg: "bg-[#315CFF]/10 dark:bg-[#315CFF]/20",
  navActiveText: "text-[#172A3A] dark:text-[#FFFFFF] font-semibold",
  navIndicator: "bg-[#315CFF]",
  navIconActive: "text-[#315CFF] dark:text-[#7896FF]",
  surfaceBg: "bg-[#F4F2ED] dark:bg-[#0B1620]",
  launcherBorder: "border-[#315CFF]/40 dark:border-[#315CFF]/50",
  launcherBadgeBg:
    "bg-[#315CFF]/10 border-[#315CFF]/25 dark:bg-[#315CFF]/20 dark:border-[#315CFF]/35",
  launcherBadgeText: "text-[#315CFF] dark:text-[#9CB2FF]",
  launcherIconBg: "bg-[#315CFF] text-[#FFFFFF]",
  launcherButtonBg: "bg-[#315CFF] text-[#FFFFFF]",
  launcherButtonHover: "hover:bg-[#244AE0]",
  launcherItemBg: "bg-[#FFFFFF] dark:bg-[#172A3A]",
  launcherShadow: "shadow-[#172A3A]/8",
};

const tangerineAccentTheme: AccentTheme = {
  ...cobaltTheme,
  navIndicator: "bg-[#F28C6B]",
  navIconActive: "text-[#C95C3A] dark:text-[#F28C6B]",
  launcherBadgeBg:
    "bg-[#F28C6B]/16 border-[#F28C6B]/45 dark:bg-[#F28C6B]/18 dark:border-[#F28C6B]/35",
  launcherBadgeText: "text-[#9F3E1E] dark:text-[#F28C6B]",
  launcherIconBg: "bg-[#172A3A] text-[#F28C6B] dark:bg-[#F28C6B] dark:text-[#172A3A]",
};

const navySlateTheme: AccentTheme = {
  ...cobaltTheme,
  navIndicator: "bg-[#172A3A] dark:bg-[#87939A]",
  navIconActive: "text-[#172A3A] dark:text-[#F4F2ED]",
  launcherIconBg: "bg-[#172A3A] text-[#FFFFFF] dark:bg-[#233E54]",
};

export const accentThemes: Record<ModuleColor, AccentTheme> = {
  blue: cobaltTheme,
  emerald: navySlateTheme,
  violet: cobaltTheme,
  amber: tangerineAccentTheme,
  rose: tangerineAccentTheme,
  indigo: cobaltTheme,
  orange: tangerineAccentTheme,
  slate: navySlateTheme,
};
