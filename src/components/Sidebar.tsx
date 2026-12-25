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

export interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (t: NavTab) => void;
  collapsed: boolean;
  updateCounts: Record<string, number>;
  unreadStars: number;
}

interface NavItemDef {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  badgeKey?: string;
  isStarBadge?: boolean;
}

const MAIN_NAV_ITEMS: NavItemDef[] = [
  {
    id: "overview",
    label: "首页总览",
    icon: Home,
    iconColor: "text-sky-400",
  },
  {
    id: "runtime",
    label: "系统运行环境",
    icon: Cpu,
    iconColor: "text-emerald-400",
    badgeKey: "runtime",
  },
  {
    id: "creative",
    label: "建模与创作",
    icon: Palette,
    iconColor: "text-amber-400",
    badgeKey: "creative",
  },
  {
    id: "ai_cli",
    label: "AI CLI 与 MCP",
    icon: Bot,
    iconColor: "text-violet-400",
    badgeKey: "ai_cli",
  },
  {
    id: "projects",
    label: "本地项目护航",
    icon: FolderGit2,
    iconColor: "text-rose-400",
    badgeKey: "projects",
  },
  {
    id: "stars",
    label: "GitHub Star 雷达",
    icon: Star,
    iconColor: "text-sky-300",
    isStarBadge: true,
  },
  {
    id: "nas",
    label: "NAS 服务",
    icon: Server,
    iconColor: "text-cyan-400",
    badgeKey: "nas",
  },
  {
    id: "ledger",
    label: "更新账本",
    icon: History,
    iconColor: "text-indigo-400",
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  collapsed,
  updateCounts,
  unreadStars,
}) => {
  const renderNavButton = (item: NavItemDef) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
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
        title={collapsed ? item.label : undefined}
        className={[
          "group relative w-full h-9 rounded-md flex items-center transition-colors duration-150 cursor-pointer",
          collapsed ? "justify-center px-0" : "gap-3 px-3",
          isActive
            ? "bg-white/[0.075] text-white"
            : "text-neutral-300/90 hover:text-white hover:bg-white/[0.05]",
        ].join(" ")}
      >
        {/* Win11 Signature 3px Sky-Blue Active Pill */}
        {isActive && (
          <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full bg-[#4cc2ff] shadow-[0_0_8px_rgba(76,194,255,0.75)]" />
        )}

        <div className="relative flex items-center justify-center shrink-0">
          <Icon className={`w-4 h-4 ${item.iconColor}`} />
          {collapsed && count > 0 && (
            <span className="absolute -top-1 -right-1 w-1.5 h-1.5 rounded-full bg-[#4cc2ff]" />
          )}
        </div>

        {!collapsed && (
          <>
            <span className="flex-1 text-left text-[13px] font-normal truncate">
              {item.label}
            </span>

            {count > 0 && (
              <span
                className={[
                  "px-1.5 py-0.5 min-w-[18px] text-center text-[10px] font-semibold rounded-full leading-none tabular-nums",
                  isActive
                    ? "bg-[#4cc2ff]/20 text-[#4cc2ff]"
                    : "bg-white/[0.08] text-neutral-300",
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

  const settingsItem: NavItemDef = {
    id: "settings",
    label: "设置",
    icon: Settings,
    iconColor: "text-neutral-300",
  };

  return (
    <aside
      className={[
        "shrink-0 h-full flex flex-col bg-transparent select-none transition-[width] duration-200 ease-out overflow-hidden",
        collapsed ? "w-[56px]" : "w-[208px]",
      ].join(" ")}
    >
      {/* Main Navigation List */}
      <nav className="flex-1 overflow-y-auto px-2 py-1.5 space-y-0.5">
        {MAIN_NAV_ITEMS.map(renderNavButton)}
      </nav>

      {/* Bottom Pinned Settings Item */}
      <div className="px-2 py-2.5 border-t border-white/[0.06]">
        {renderNavButton(settingsItem)}
      </div>
    </aside>
  );
};

export default Sidebar;
