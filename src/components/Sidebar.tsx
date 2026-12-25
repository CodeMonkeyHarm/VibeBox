import React from "react";
import {
  Bot,
  Cpu,
  FolderGit2,
  History,
  Home,
  Palette,
  Server,
  Settings,
  Star,
} from "lucide-react";
import type { NavTab } from "../types";
import { useI18n } from "../i18n";

export interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (t: NavTab) => void;
  collapsed: boolean;
  updateCounts: Record<string, number>;
  unreadStars: number;
}

interface NavItemDef {
  id: NavTab;
  labelKey: keyof ReturnType<typeof useI18n>["t"]["nav"];
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  badgeKey?: string;
  isStarBadge?: boolean;
}

const MAIN_NAV_ITEMS: NavItemDef[] = [
  {
    id: "overview",
    labelKey: "overview",
    icon: Home,
    iconColor: "text-sky-400",
  },
  {
    id: "runtime",
    labelKey: "runtime",
    icon: Cpu,
    iconColor: "text-emerald-400",
    badgeKey: "runtime",
  },
  {
    id: "creative",
    labelKey: "creative",
    icon: Palette,
    iconColor: "text-amber-400",
    badgeKey: "creative",
  },
  {
    id: "ai_cli",
    labelKey: "ai_cli",
    icon: Bot,
    iconColor: "text-violet-400",
    badgeKey: "ai_cli",
  },
  {
    id: "projects",
    labelKey: "projects",
    icon: FolderGit2,
    iconColor: "text-rose-400",
    badgeKey: "projects",
  },
  {
    id: "stars",
    labelKey: "stars",
    icon: Star,
    iconColor: "text-sky-300",
    isStarBadge: true,
  },
  {
    id: "nas",
    labelKey: "nas",
    icon: Server,
    iconColor: "text-cyan-400",
    badgeKey: "nas",
  },
  {
    id: "ledger",
    labelKey: "ledger",
    icon: History,
    iconColor: "text-indigo-400",
  },
];

const SETTINGS_NAV_ITEM: NavItemDef = {
  id: "settings",
  labelKey: "settings",
  icon: Settings,
  iconColor: "text-neutral-200",
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  collapsed,
  updateCounts,
  unreadStars,
}) => {
  const { t } = useI18n();

  const renderNavButton = (item: NavItemDef) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
    const label = t.nav[item.labelKey];
    const count = item.isStarBadge
      ? unreadStars
      : item.badgeKey
        ? updateCounts[item.badgeKey] ?? 0
        : 0;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelectTab(item.id)}
        title={collapsed ? label : undefined}
        className={[
          "group relative w-full h-9 rounded-md flex items-center transition-colors duration-150 cursor-pointer",
          collapsed ? "justify-center px-0" : "gap-3 px-3",
          isActive
            ? "bg-white/[0.11] text-neutral-100 font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
            : "text-neutral-200/85 hover:text-white hover:bg-white/[0.065]",
        ].join(" ")}
      >
        {/* Win11 Signature 3px Sky-Blue Active Pill */}
        {isActive && (
          <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full bg-[#4cc2ff] shadow-[0_0_8px_rgba(76,194,255,0.85)]" />
        )}

        <div className="relative flex items-center justify-center shrink-0">
          <Icon className={`w-4 h-4 ${item.iconColor}`} />
          {collapsed && count > 0 && (
            <span className="absolute -top-1 -right-1 w-1.5 h-1.5 rounded-full bg-[#4cc2ff]" />
          )}
        </div>

        {!collapsed && (
          <>
            <span className="flex-1 text-left text-[13px] truncate">
              {label}
            </span>

            {count > 0 && (
              <span
                className={[
                  "px-1.5 py-0.5 min-w-[18px] text-center text-[10px] font-semibold rounded-full leading-none tabular-nums",
                  isActive
                    ? "bg-[#4cc2ff]/25 text-[#7ad3ff]"
                    : "bg-white/[0.12] text-neutral-100",
                ].join(" ")}
              >
                {count > 99 ? "99+" : count}
              </span>
            )}
          </>
        )}
      </button>
    );
  };

  return (
    <aside
      className={[
        "glass-sidebar shrink-0 h-full flex flex-col select-none transition-[width] duration-200 ease-out overflow-hidden border-r border-white/[0.07]",
        collapsed ? "w-[56px]" : "w-[208px]",
      ].join(" ")}
    >
      {/* Main Navigation List */}
      <nav className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
        {MAIN_NAV_ITEMS.map(renderNavButton)}
      </nav>

      {/* Bottom Pinned Settings Item */}
      <div className="px-2 py-2.5 border-t border-white/[0.08]">
        {renderNavButton(SETTINGS_NAV_ITEM)}
      </div>
    </aside>
  );
};

export default Sidebar;
