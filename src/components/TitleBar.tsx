import React from "react";
import {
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

const BACKDROP_LABELS: Record<TitleBarProps["backdrop"], string> = {
  acrylic: "亚克力毛玻璃 (Acrylic)",
  mica: "云母材质 (Mica)",
  tabbed: "深邃云母 (Mica Alt)",
};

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
          title={sidebarCollapsed ? "展开导航栏" : "折叠导航栏"}
          aria-label={sidebarCollapsed ? "展开导航栏" : "折叠导航栏"}
          className="w-8 h-8 rounded-md flex items-center justify-center text-neutral-300 hover:text-white hover:bg-white/[0.08] active:bg-white/[0.05] transition-colors cursor-pointer"
        >
          <Menu className="w-4 h-4 stroke-[1.8]" />
        </button>

        <div className="flex items-center gap-2 pl-1 pr-2 pointer-events-none">
          <div className="w-5 h-5 rounded-md bg-gradient-to-br from-[#4cc2ff] to-sky-500/80 border border-white/25 flex items-center justify-center shadow-[0_0_12px_rgba(76,194,255,0.35)]">
            <Radar className="w-3.5 h-3.5 text-[#08131d] stroke-[2.4]" />
          </div>
          <span className="text-[13px] font-medium text-neutral-100 tracking-tight">
            VibeBox
          </span>
        </div>
      </div>

      {/* Center: Smoky Search Box + Utility Icon Buttons */}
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
            placeholder="搜索依赖、项目、Star 仓库..."
            className="w-full h-7 pl-3 pr-8 rounded-md bg-white/[0.06] hover:bg-white/[0.08] focus:bg-neutral-900/75 border border-white/[0.09] focus:border-[#4cc2ff]/70 text-[12px] text-neutral-100 placeholder:text-neutral-400/80 focus:outline-none transition-colors"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              title="清空搜索"
              className="absolute right-2 text-neutral-400 hover:text-neutral-100 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute right-2.5 pointer-events-none" />
          )}
        </div>

        <div
          data-tauri-drag-region="false"
          className="flex items-center gap-0.5 ml-1 shrink-0"
        >
          <button
            type="button"
            onClick={onCycleBackdrop}
            title={`切换毛玻璃/云母: ${BACKDROP_LABELS[backdrop]}`}
            aria-label="切换窗口材质"
            className="w-7 h-7 rounded-md flex items-center justify-center text-neutral-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onRescan}
            disabled={scanning}
            title={scanning ? "正在全量体检..." : "重新扫描环境与 Star"}
            aria-label="重新扫描"
            className="w-7 h-7 rounded-md flex items-center justify-center text-neutral-300 hover:text-white hover:bg-white/[0.08] disabled:opacity-55 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? "animate-spin text-[#4cc2ff]" : ""}`} />
          </button>

          <button
            type="button"
            onClick={onToggleLog}
            title={logOpen ? "收起实时日志" : `展开实时日志 (${logCount})`}
            aria-label="切换实时日志"
            className={[
              "relative w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer",
              logOpen
                ? "bg-white/[0.11] text-[#4cc2ff]"
                : "text-neutral-300 hover:text-white hover:bg-white/[0.08]",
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
          title="最小化"
          aria-label="最小化"
          className="w-11 h-11 flex items-center justify-center text-neutral-300 hover:text-white hover:bg-white/[0.08] active:bg-white/[0.05] transition-colors cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5 stroke-[1.6]" />
        </button>

        <button
          type="button"
          onClick={() => void toggleMaximizeWindow()}
          title="最大化 / 还原"
          aria-label="最大化"
          className="w-11 h-11 flex items-center justify-center text-neutral-300 hover:text-white hover:bg-white/[0.08] active:bg-white/[0.05] transition-colors cursor-pointer"
        >
          <Square className="w-3 h-3 stroke-[1.6]" />
        </button>

        <button
          type="button"
          onClick={() => void closeWindow()}
          title="关闭"
          aria-label="关闭"
          className="w-11 h-11 flex items-center justify-center text-neutral-300 hover:bg-[#c42b1c] hover:text-white active:bg-[#b02517] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4 stroke-[1.6]" />
        </button>
      </div>
    </header>
  );
};

export default TitleBar;
