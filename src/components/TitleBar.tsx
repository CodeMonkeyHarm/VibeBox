import React from "react";
import {
  Languages,
  Layers,
  Menu,
  Minus,
  Radar,
  RefreshCw,
  Search,
  Square,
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
  const { lang, toggleLang, t } = useI18n();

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
          className="w-8 h-8 rounded-md flex items-center justify-center text-neutral-200 hover:text-white hover:bg-white/[0.1] active:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <Menu className="w-4 h-4 stroke-[1.8]" />
        </button>

        <div className="flex items-center gap-2 pl-1 pr-2 pointer-events-none">
          <div className="w-5 h-5 rounded-md bg-gradient-to-br from-[#4cc2ff] to-sky-500/80 border border-white/25 flex items-center justify-center shadow-[0_0_12px_rgba(76,194,255,0.35)]">
            <Radar className="w-3.5 h-3.5 text-[#08131d] stroke-[2.4]" />
          </div>
          <span className="text-[13px] font-semibold text-neutral-100 tracking-tight">
            {t.brandName}
          </span>
        </div>
      </div>

      {/* Center: High-Contrast Search Box + Utility Controls */}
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
            className="w-full h-7 pl-3 pr-8 rounded-md bg-black/40 hover:bg-black/50 focus:bg-black/60 border border-white/[0.14] focus:border-[#4cc2ff]/75 text-[12px] text-neutral-100 placeholder:text-neutral-300/70 focus:outline-none transition-colors shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              title={clearSearchLabel}
              aria-label={clearSearchLabel}
              className="absolute right-2 text-neutral-200 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <Search className="w-3.5 h-3.5 text-neutral-300/80 absolute right-2.5 pointer-events-none" />
          )}
        </div>

        <div
          data-tauri-drag-region="false"
          className="flex items-center gap-1 ml-1 shrink-0"
        >
          <button
            type="button"
            onClick={onCycleBackdrop}
            title={`${t.backdrop.switchTooltip}: ${t.backdrop[backdrop]}`}
            aria-label={t.backdrop.switchTooltip}
            className="w-7 h-7 rounded-md flex items-center justify-center text-neutral-200 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={toggleLang}
            title={langToggleTitle}
            aria-label={langToggleTitle}
            className="h-7 px-2 rounded-md inline-flex items-center gap-1 bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-[11px] font-medium text-neutral-200 hover:text-white transition-colors cursor-pointer"
          >
            <Languages className="w-3 h-3 text-[#4cc2ff]" />
            <span>{lang === "zh-CN" ? "EN" : "中"}</span>
          </button>

          <button
            type="button"
            onClick={onRescan}
            disabled={scanning}
            title={scanning ? t.common.scanning : t.common.rescan}
            aria-label={t.common.rescan}
            className="w-7 h-7 rounded-md flex items-center justify-center text-neutral-200 hover:text-white hover:bg-white/[0.1] disabled:opacity-55 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? "animate-spin text-[#4cc2ff]" : ""}`} />
          </button>

          <button
            type="button"
            onClick={onToggleLog}
            title={`${t.drawer.title} (${logCount})`}
            aria-label={t.drawer.title}
            className={[
              "relative w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer",
              logOpen
                ? "bg-white/[0.14] text-[#4cc2ff]"
                : "text-neutral-200 hover:text-white hover:bg-white/[0.1]",
            ].join(" ")}
          >
            <Terminal className="w-3.5 h-3.5" />
            {logCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#4cc2ff] shadow-[0_0_6px_rgba(76,194,255,0.9)]" />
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
          className="w-11 h-11 flex items-center justify-center text-neutral-200 hover:text-white hover:bg-white/[0.1] active:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5 stroke-[1.6]" />
        </button>

        <button
          type="button"
          onClick={() => void toggleMaximizeWindow()}
          title={maximizeLabel}
          aria-label={maximizeLabel}
          className="w-11 h-11 flex items-center justify-center text-neutral-200 hover:text-white hover:bg-white/[0.1] active:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <Square className="w-3 h-3 stroke-[1.6]" />
        </button>

        <button
          type="button"
          onClick={() => void closeWindow()}
          title={t.common.close}
          aria-label={t.common.close}
          className="w-11 h-11 flex items-center justify-center text-neutral-200 hover:bg-[#c42b1c] hover:text-white active:bg-[#b02517] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4 stroke-[1.6]" />
        </button>
      </div>
    </header>
  );
};

export default TitleBar;
