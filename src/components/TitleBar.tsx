import React from "react";
import {
  Languages,
  Layers,
  Menu,
  Minus,
  Monitor,
  Moon,
  Radar,
  RefreshCw,
  Search,
  Square,
  Sun,
  Terminal,
  X,
} from "lucide-react";
import { closeWindow, minimizeWindow, toggleMaximizeWindow } from "../api";
import { useI18n } from "../i18n";

export interface TitleBarProps {
  searchQuery: string;
  onSearchChange: (v: string) => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  backdrop: "acrylic" | "mica" | "tabbed";
  onCycleBackdrop: () => void;
  scanning: boolean;
  onRescan: () => void;
  logCount: number;
  logOpen: boolean;
  onToggleLog: () => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  searchQuery,
  onSearchChange,
  sidebarCollapsed,
  onToggleSidebar,
  backdrop,
  onCycleBackdrop,
  scanning,
  onRescan,
  logCount,
  logOpen,
  onToggleLog,
}) => {
  const { lang, toggleLang, themeMode, cycleThemeMode, t } = useI18n();

  const toggleSidebarLabel = sidebarCollapsed
    ? lang === "en"
      ? "Expand sidebar"
      : "展开导航栏"
    : lang === "en"
      ? "Collapse sidebar"
      : "折叠导航栏";

  const clearSearchLabel = lang === "en" ? "Clear search" : "清空搜索";
  const minimizeLabel = lang === "en" ? "Minimize" : "最小化";
  const maximizeLabel = lang === "en" ? "Maximize / Restore" : "最大化 / 还原";
  const langToggleTitle =
    lang === "zh-CN" ? "Switch to English (VibeBox)" : "切换为中文（灵匣）";

  const themeModeLabel =
    themeMode === "light"
      ? t.settings.themeLight
      : themeMode === "dark"
        ? t.settings.themeDark
        : t.settings.themeSystem;
  const themeToggleTitle = `${t.settings.themeTitle}: ${themeModeLabel}`;

  const ThemeIcon =
    themeMode === "light" ? Sun : themeMode === "dark" ? Moon : Monitor;

  return (
    <header
      data-tauri-drag-region
      className="h-11 shrink-0 w-full flex items-center justify-between bg-transparent select-none z-30"
    >
      {/* Left: Hamburger + Brand Logo */}
      <div className="flex items-center gap-1.5 pl-2.5 shrink-0" data-tauri-drag-region>
        <button
          type="button"
          data-tauri-drag-region="false"
          onClick={onToggleSidebar}
          title={toggleSidebarLabel}
          aria-label={toggleSidebarLabel}
          className="w-8 h-8 rounded-md flex items-center justify-center text-slate-700 dark:text-neutral-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.1] active:bg-slate-900/[0.12] dark:active:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <Menu className="w-4 h-4 stroke-[1.8]" />
        </button>

        <div className="flex items-center gap-2 pl-1 pr-2 pointer-events-none">
          <div className="w-5 h-5 rounded-md bg-gradient-to-br from-[#0067c0] to-sky-500 dark:from-[#4cc2ff] dark:to-sky-500/80 border border-sky-700/20 dark:border-white/25 flex items-center justify-center shadow-[0_2px_8px_rgba(0,103,192,0.25)] dark:shadow-[0_0_12px_rgba(76,194,255,0.35)]">
            <Radar className="w-3.5 h-3.5 text-white dark:text-[#08131d] stroke-[2.4]" />
          </div>
          <span className="text-[13px] font-semibold text-slate-900 dark:text-neutral-100 tracking-tight">
            {t.brandName}
          </span>
        </div>
      </div>

      {/* Center: Dual-Theme Frosted Search Box + Utility Controls */}
      <div
        className="flex-1 flex items-center justify-center gap-1.5 px-3 min-w-0"
        data-tauri-drag-region
      >
        <div
          data-tauri-drag-region="false"
          className="relative w-80 lg:w-96 max-w-full flex items-center"
        >
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="glass-input w-full h-7 pl-3 pr-8 rounded-md text-[12px] transition-colors shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              title={clearSearchLabel}
              aria-label={clearSearchLabel}
              className="absolute right-2 text-slate-500 hover:text-slate-900 dark:text-neutral-300 dark:hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <Search className="w-3.5 h-3.5 text-slate-500 dark:text-neutral-400 absolute right-2.5 pointer-events-none" />
          )}
        </div>

        <div
          data-tauri-drag-region="false"
          className="flex items-center gap-1 ml-1 shrink-0"
        >
          <button
            type="button"
            onClick={cycleThemeMode}
            title={themeToggleTitle}
            aria-label={themeToggleTitle}
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-700 dark:text-neutral-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
          >
            <ThemeIcon className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onCycleBackdrop}
            title={`${t.backdrop.switchTooltip}: ${t.backdrop[backdrop]}`}
            aria-label={t.backdrop.switchTooltip}
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-700 dark:text-neutral-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={toggleLang}
            title={langToggleTitle}
            aria-label={langToggleTitle}
            className="glass-btn h-7 px-2 rounded-md inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer"
          >
            <Languages className="w-3 h-3 text-[#0067c0] dark:text-[#4cc2ff]" />
            <span>{lang === "zh-CN" ? "EN" : "中"}</span>
          </button>

          <button
            type="button"
            onClick={onRescan}
            disabled={scanning}
            title={scanning ? t.common.scanning : t.common.rescan}
            aria-label={t.common.rescan}
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-700 dark:text-neutral-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.1] disabled:opacity-55 transition-colors cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${scanning ? "animate-spin text-[#0067c0] dark:text-[#4cc2ff]" : ""}`}
            />
          </button>

          <button
            type="button"
            onClick={onToggleLog}
            title={`${t.drawer.title} (${logCount})`}
            aria-label={t.drawer.title}
            className={[
              "relative w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer",
              logOpen
                ? "bg-[#0067c0]/[0.12] dark:bg-white/[0.14] text-[#0067c0] dark:text-[#4cc2ff]"
                : "text-slate-700 dark:text-neutral-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.1]",
            ].join(" ")}
          >
            <Terminal className="w-3.5 h-3.5" />
            {logCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#0067c0] dark:bg-[#4cc2ff] shadow-[0_0_6px_rgba(0,103,192,0.65)] dark:shadow-[0_0_6px_rgba(76,194,255,0.9)]" />
            )}
          </button>
        </div>
      </div>

      {/* Far Right: Classic Win11 Native Window Controls */}
      <div
        data-tauri-drag-region="false"
        className="flex items-center shrink-0"
      >
        <button
          type="button"
          onClick={() => void minimizeWindow()}
          title={minimizeLabel}
          aria-label={minimizeLabel}
          className="w-11 h-11 flex items-center justify-center text-slate-700 dark:text-neutral-200 hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.1] active:bg-slate-900/[0.12] dark:active:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5 stroke-[1.6]" />
        </button>

        <button
          type="button"
          onClick={() => void toggleMaximizeWindow()}
          title={maximizeLabel}
          aria-label={maximizeLabel}
          className="w-11 h-11 flex items-center justify-center text-slate-700 dark:text-neutral-200 hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.1] active:bg-slate-900/[0.12] dark:active:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <Square className="w-3 h-3 stroke-[1.6]" />
        </button>

        <button
          type="button"
          onClick={() => void closeWindow()}
          title={t.common.close}
          aria-label={t.common.close}
          className="w-11 h-11 flex items-center justify-center text-slate-700 dark:text-neutral-200 hover:bg-[#c42b1c] hover:text-white active:bg-[#b02517] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4 stroke-[1.6]" />
        </button>
      </div>
    </header>
  );
};

export default TitleBar;
