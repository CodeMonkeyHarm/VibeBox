import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bot,
  Box,
  Check,
  CheckCircle2,
  CheckSquare,
  Clapperboard,
  Code2,
  Container,
  Cpu,
  ExternalLink,
  FlaskConical,
  FolderGit2,
  GitBranch,
  GitCommit,
  Info,
  Layers,
  Loader2,
  Lock,
  Palette,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Star,
  Tag,
  Terminal,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import type {
  DependencyItem,
  FullScanReport,
  NavTab,
  RiskLevel,
  StarredRepo,
} from "../types";

export interface OverviewPanelProps {
  report: FullScanReport | null;
  stars: StarredRepo[];
  scanning: boolean;
  searchQuery: string;
  selectedIds: Set<string>;
  busyIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onDirectUpdate: (item: DependencyItem) => void;
  onSmokeTest: (item: DependencyItem) => void;
  onHandoffItems: (items: DependencyItem[]) => void;
  onHandoffStar: (repo: StarredRepo) => void;
  onMarkStarSeen: (repo: StarredRepo) => void;
  onNavigate: (tab: NavTab) => void;
  onRescan: () => void;
}

type HomeTab = "pending" | "all" | "stars";

interface ToolVisual {
  icon: React.ComponentType<{ className?: string }>;
  boxClass: string;
  iconClass: string;
}

function getToolVisual(item: DependencyItem): ToolVisual {
  const key = `${item.id} ${item.name} ${item.package_ref}`.toLowerCase();
  if (key.includes("git")) {
    return {
      icon: GitBranch,
      boxClass: "bg-orange-500/15 border-orange-400/25",
      iconClass: "text-orange-400",
    };
  }
  if (key.includes("node") || key.includes("pnpm") || key.includes("npm")) {
    return {
      icon: Layers,
      boxClass: "bg-emerald-500/15 border-emerald-400/25",
      iconClass: "text-emerald-400",
    };
  }
  if (key.includes("dotnet") || key.includes(".net")) {
    return {
      icon: Code2,
      boxClass: "bg-violet-500/15 border-violet-400/25",
      iconClass: "text-violet-400",
    };
  }
  if (key.includes("rust") || key.includes("cargo")) {
    return {
      icon: Wrench,
      boxClass: "bg-amber-500/15 border-amber-400/25",
      iconClass: "text-amber-400",
    };
  }
  if (key.includes("python") || key.includes("uv")) {
    return {
      icon: Terminal,
      boxClass: "bg-sky-500/15 border-sky-400/25",
      iconClass: "text-sky-400",
    };
  }
  if (key.includes("blender")) {
    return {
      icon: Palette,
      boxClass: "bg-orange-500/15 border-orange-400/25",
      iconClass: "text-orange-300",
    };
  }
  if (key.includes("ffmpeg") || key.includes("comfy")) {
    return {
      icon: Clapperboard,
      boxClass: "bg-pink-500/15 border-pink-400/25",
      iconClass: "text-pink-400",
    };
  }
  if (key.includes("codex") || key.includes("claude") || key.includes("mcp")) {
    return {
      icon: Bot,
      boxClass: "bg-indigo-500/15 border-indigo-400/25",
      iconClass: "text-indigo-300",
    };
  }
  if (item.category === "nas" || key.includes("docker")) {
    return {
      icon: Container,
      boxClass: "bg-cyan-500/15 border-cyan-400/25",
      iconClass: "text-cyan-400",
    };
  }
  if (item.category === "creative") {
    return {
      icon: Palette,
      boxClass: "bg-amber-500/15 border-amber-400/25",
      iconClass: "text-amber-400",
    };
  }
  if (item.category === "ai_cli") {
    return {
      icon: Bot,
      boxClass: "bg-violet-500/15 border-violet-400/25",
      iconClass: "text-violet-400",
    };
  }
  return {
    icon: Cpu,
    boxClass: "bg-sky-500/15 border-sky-400/25",
    iconClass: "text-[#4cc2ff]",
  };
}

const RISK_META: Record<
  RiskLevel,
  { label: string; dot: string; badgeClass: string }
> = {
  safe: {
    label: "安全补丁",
    dot: "bg-emerald-400",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-400/25",
  },
  caution: {
    label: "联动慎更",
    dot: "bg-amber-400",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-400/25",
  },
  locked: {
    label: "高危加锁",
    dot: "bg-rose-400",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-400/25",
  },
};

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "早上好，欢迎回来";
  if (hour >= 12 && hour < 18) return "下午好，欢迎回来";
  if (hour >= 18 && hour < 23) return "晚上好，欢迎回来";
  return "夜深了，欢迎回来";
}

function formatStarCount(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}

function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return "刚刚";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "刚刚";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} 分钟前`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} 小时前`;
  return `${Math.floor(diffSec / 86400)} 天前`;
}

export const OverviewPanel: React.FC<OverviewPanelProps> = ({
  report,
  stars,
  scanning,
  searchQuery,
  selectedIds,
  busyIds,
  onToggleSelect,
  onDirectUpdate,
  onSmokeTest,
  onHandoffItems,
  onHandoffStar,
  onMarkStarSeen,
  onNavigate,
  onRescan,
}) => {
  const [activeHomeTab, setActiveHomeTab] = useState<HomeTab>("pending");
  const [inspectedId, setInspectedId] = useState<string | null>(null);

  const dependencies = report?.dependencies ?? [];
  const summary = report?.summary;

  const inspectedItem = useMemo(
    () => dependencies.find((d) => d.id === inspectedId) ?? null,
    [dependencies, inspectedId]
  );

  useEffect(() => {
    if (!inspectedId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setInspectedId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inspectedId]);

  const query = searchQuery.trim().toLowerCase();

  const matchesDep = (item: DependencyItem): boolean => {
    if (!query) return true;
    return [
      item.name,
      item.provider,
      item.package_ref,
      item.description,
      ...item.affected_projects,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query);
  };

  const pendingUpdates = useMemo(() => {
    const order: Record<RiskLevel, number> = { safe: 0, caution: 1, locked: 2 };
    return dependencies
      .filter((d) => d.status === "update_available")
      .sort((a, b) => order[a.risk] - order[b.risk]);
  }, [dependencies]);

  const filteredPending = useMemo(
    () => pendingUpdates.filter(matchesDep),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pendingUpdates, query]
  );

  const filteredAll = useMemo(
    () => dependencies.filter(matchesDep),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dependencies, query]
  );

  const sortedStars = useMemo(() => {
    return [...stars]
      .filter((repo) => {
        if (!query) return true;
        return [
          repo.full_name,
          repo.description ?? "",
          repo.language ?? "",
          repo.latest_release_tag ?? "",
        ]
          .join(" ")
          .toLowerCase()
          .includes(query);
      })
      .sort((a, b) => {
        if (a.has_unread_update !== b.has_unread_update) {
          return a.has_unread_update ? -1 : 1;
        }
        return Date.parse(b.pushed_at || "") - Date.parse(a.pushed_at || "");
      });
  }, [stars, query]);

  const unreadStarCount = useMemo(
    () => stars.filter((s) => s.has_unread_update).length,
    [stars]
  );

  const handoffTargets = useMemo(() => {
    const selected = dependencies.filter((d) => selectedIds.has(d.id));
    if (selected.length > 0) return selected;
    const riskPending = pendingUpdates.filter((d) => d.risk !== "safe");
    return riskPending.length > 0 ? riskPending : pendingUpdates;
  }, [dependencies, pendingUpdates, selectedIds]);

  const displayedDeps = activeHomeTab === "pending" ? filteredPending : filteredAll;

  return (
    <div className="space-y-6 pb-6">
      {/* Top Atmospheric Hero Banner (Exact TubaToolbox Aesthetic) */}
      <section className="relative rounded-2xl overflow-hidden border border-white/[0.08] bg-[radial-gradient(ellipse_at_72%_18%,rgba(20,184,166,0.22),transparent_56%),radial-gradient(ellipse_at_16%_14%,rgba(76,194,255,0.15),transparent_52%),linear-gradient(135deg,rgba(26,28,30,0.84),rgba(18,24,26,0.74))] px-7 pt-7 pb-18">
        {/* Subtle Architectural Grid Backdrop */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)",
            backgroundSize: "34px 34px",
            maskImage: "radial-gradient(ellipse at 70% 35%, black, transparent 74%)",
            WebkitMaskImage: "radial-gradient(ellipse at 70% 35%, black, transparent 74%)",
          }}
        />

        {/* Decorative Minimalist Floating Glass Mini-Cards Artwork on Right */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden md:block absolute right-10 top-5 w-[350px] h-[185px] select-none"
        >
          {/* Floating Main Mini Window */}
          <div className="absolute left-3 top-6 w-52 rounded-xl bg-neutral-900/75 border border-white/[0.14] backdrop-blur-md p-3 shadow-2xl -rotate-[7deg]">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-1.5 mb-2">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#4cc2ff]" />
                <span className="text-[10px] font-medium text-neutral-200">
                  VibeBox Radar
                </span>
              </div>
              <span className="text-[9px] font-mono text-emerald-300">READY</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 mb-2">
              <div className="h-8 rounded-md bg-white/[0.05] border border-white/[0.07] flex flex-col items-center justify-center">
                <span className="text-[11px] font-semibold text-emerald-300 tabular-nums">
                  {summary?.safe_updates ?? 0}
                </span>
                <span className="text-[8px] text-neutral-400">SAFE</span>
              </div>
              <div className="h-8 rounded-md bg-white/[0.05] border border-white/[0.07] flex flex-col items-center justify-center">
                <span className="text-[11px] font-semibold text-amber-300 tabular-nums">
                  {summary?.caution_updates ?? 0}
                </span>
                <span className="text-[8px] text-neutral-400">CHECK</span>
              </div>
              <div className="h-8 rounded-md bg-white/[0.05] border border-white/[0.07] flex flex-col items-center justify-center">
                <span className="text-[11px] font-semibold text-rose-300 tabular-nums">
                  {summary?.locked_updates ?? 0}
                </span>
                <span className="text-[8px] text-neutral-400">LOCK</span>
              </div>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
              <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-[#4cc2ff] to-teal-300" />
            </div>
          </div>

          {/* Floating Telemetry Tile Top-Right */}
          <div className="absolute right-0 top-1 w-36 rounded-xl bg-neutral-900/80 border border-white/[0.14] backdrop-blur-md p-2.5 shadow-2xl rotate-[6deg]">
            <div className="flex items-center justify-between text-[9px] text-neutral-400 mb-1">
              <span>Redline Guard</span>
              <span className="text-[#4cc2ff] font-mono">ON</span>
            </div>
            <div className="text-lg font-semibold text-white tracking-tight tabular-nums leading-none">
              {summary?.total_dependencies ?? 0}
              <span className="text-[10px] font-normal text-neutral-400 ml-1">
                targets
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-1">
              <span className="h-1 flex-1 rounded-full bg-emerald-400/70" />
              <span className="h-1 flex-1 rounded-full bg-[#4cc2ff]/80" />
              <span className="h-1 w-4 rounded-full bg-rose-400/70" />
            </div>
          </div>
        </div>

        {/* Hero Foreground Content */}
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="max-w-lg">
            <p className="text-[13px] text-neutral-300/90 font-normal">
              {getGreeting()}
            </p>
            <h1 className="text-4xl font-light tracking-tight text-white mt-1">
              VibeBox
            </h1>
            <p className="text-xs text-neutral-400 mt-2.5 flex items-center gap-2 flex-wrap">
              <span>
                已监控{" "}
                <span className="text-neutral-200 font-medium tabular-nums">
                  {summary?.total_dependencies ?? 0}
                </span>{" "}
                项依赖
              </span>
              <span className="text-neutral-600">·</span>
              <span>
                <span className="text-neutral-200 font-medium tabular-nums">
                  {summary?.projects_scanned ?? 0}
                </span>{" "}
                个本地护航项目
              </span>
              {report && (
                <>
                  <span className="text-neutral-600">·</span>
                  <span>上次体检 {formatRelativeTime(report.scanned_at)}</span>
                </>
              )}
            </p>
          </div>

          {/* Top-Right Frosted Action Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRescan}
              disabled={scanning}
              className="glass-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${scanning ? "animate-spin text-[#4cc2ff]" : "text-neutral-200"}`}
              />
              <span>{scanning ? "体检中..." : "立即体检"}</span>
            </button>

            <button
              type="button"
              disabled={handoffTargets.length === 0}
              onClick={() => onHandoffItems(handoffTargets)}
              className="glass-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium disabled:opacity-45 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#4cc2ff]" />
              <span>
                {selectedIds.size > 0
                  ? `一键派单 AI (${selectedIds.size})`
                  : "一键派单 AI"}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Row of 4 Overlapping Frosted Hero Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 -mt-10 relative z-10 px-4">
        {/* 1. Safe Patches */}
        <button
          type="button"
          onClick={() => onNavigate("runtime")}
          className="fluent-hero-card rounded-xl p-4 text-left relative group cursor-pointer flex flex-col justify-between min-h-[126px]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <span className="text-2xl font-semibold text-white tabular-nums leading-none">
              {summary ? summary.safe_updates : scanning ? "…" : 0}
            </span>
          </div>
          <div className="mt-3 pr-5">
            <h3 className="text-[13px] font-medium text-neutral-100">可安全补丁</h3>
            <p className="text-[11px] text-neutral-400 mt-0.5 truncate">
              支持一键直更并记录回滚账本
            </p>
          </div>
          <ArrowUpRight className="w-3.5 h-3.5 text-neutral-500 group-hover:text-neutral-200 absolute right-3.5 bottom-3.5 transition-colors" />
        </button>

        {/* 2. Caution */}
        <button
          type="button"
          onClick={() => onNavigate("creative")}
          className="fluent-hero-card rounded-xl p-4 text-left relative group cursor-pointer flex flex-col justify-between min-h-[126px]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-400/25 flex items-center justify-center text-amber-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <span className="text-2xl font-semibold text-white tabular-nums leading-none">
              {summary ? summary.caution_updates : scanning ? "…" : 0}
            </span>
          </div>
          <div className="mt-3 pr-5">
            <h3 className="text-[13px] font-medium text-neutral-100">需联动确认</h3>
            <p className="text-[11px] text-neutral-400 mt-0.5 truncate">
              涉及锁文件或配置兼容性
            </p>
          </div>
          <ArrowUpRight className="w-3.5 h-3.5 text-neutral-500 group-hover:text-neutral-200 absolute right-3.5 bottom-3.5 transition-colors" />
        </button>

        {/* 3. Locked High-Risk */}
        <button
          type="button"
          onClick={() => onNavigate("projects")}
          className="fluent-hero-card rounded-xl p-4 text-left relative group cursor-pointer flex flex-col justify-between min-h-[126px]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="w-10 h-10 rounded-lg bg-rose-500/15 border border-rose-400/25 flex items-center justify-center text-rose-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <span className="text-2xl font-semibold text-white tabular-nums leading-none">
              {summary ? summary.locked_updates : scanning ? "…" : 0}
            </span>
          </div>
          <div className="mt-3 pr-5">
            <h3 className="text-[13px] font-medium text-neutral-100">高危加锁护航</h3>
            <p className="text-[11px] text-neutral-400 mt-0.5 truncate">
              禁止盲更 · 仅限 AI 代理处理
            </p>
          </div>
          <ArrowUpRight className="w-3.5 h-3.5 text-neutral-500 group-hover:text-neutral-200 absolute right-3.5 bottom-3.5 transition-colors" />
        </button>

        {/* 4. GitHub Star Dynamics */}
        <button
          type="button"
          onClick={() => onNavigate("stars")}
          className="fluent-hero-card rounded-xl p-4 text-left relative group cursor-pointer flex flex-col justify-between min-h-[126px]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-400/25 flex items-center justify-center text-[#4cc2ff]">
              <Star className="w-5 h-5" />
            </div>
            <span className="text-2xl font-semibold text-white tabular-nums leading-none">
              {unreadStarCount}
            </span>
          </div>
          <div className="mt-3 pr-5">
            <h3 className="text-[13px] font-medium text-neutral-100">
              GitHub Star 动态
            </h3>
            <p className="text-[11px] text-neutral-400 mt-0.5 truncate">
              共追踪 {stars.length} 个标星仓库版本
            </p>
          </div>
          <ArrowUpRight className="w-3.5 h-3.5 text-neutral-500 group-hover:text-neutral-200 absolute right-3.5 bottom-3.5 transition-colors" />
        </button>
      </div>

      {/* Centered Sky-Blue Pill Switcher */}
      <div className="flex items-center justify-center gap-2.5 pt-1 flex-wrap">
        <button
          type="button"
          onClick={() => setActiveHomeTab("pending")}
          className={[
            "inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs cursor-pointer",
            activeHomeTab === "pending" ? "glass-pill-active" : "glass-pill",
          ].join(" ")}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>待更新 ({pendingUpdates.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveHomeTab("all")}
          className={[
            "inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs cursor-pointer",
            activeHomeTab === "all" ? "glass-pill-active" : "glass-pill",
          ].join(" ")}
        >
          <Box className="w-3.5 h-3.5" />
          <span>全部依赖 ({dependencies.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveHomeTab("stars")}
          className={[
            "inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs cursor-pointer",
            activeHomeTab === "stars" ? "glass-pill-active" : "glass-pill",
          ].join(" ")}
        >
          <Star className="w-3.5 h-3.5" />
          <span>GitHub Star ({stars.length})</span>
        </button>
      </div>

      {/* Section Title Strip */}
      <div className="flex items-center justify-between gap-3 px-0.5">
        <div className="flex items-center gap-2 text-xs text-neutral-300">
          <span className="font-medium text-neutral-100">
            {activeHomeTab === "pending"
              ? "待更新依赖"
              : activeHomeTab === "all"
                ? "全部依赖"
                : "GitHub Star 追踪"}
          </span>
          <span className="text-neutral-600">·</span>
          <span className="text-neutral-400 tabular-nums">
            {activeHomeTab === "stars"
              ? `${sortedStars.length} 个仓库`
              : `${displayedDeps.length} 项工具`}
          </span>
        </div>

        {activeHomeTab !== "stars" && (
          <span className="text-[11px] text-neutral-500">
            点击任意卡片可展开右侧红线详情与冒烟校验
          </span>
        )}
      </div>

      {/* Clean 3-Column Compact Glass Grid */}
      {activeHomeTab !== "stars" ? (
        !report && scanning ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="h-[118px] rounded-xl bg-white/[0.04] border border-white/[0.07] animate-pulse"
              />
            ))}
          </div>
        ) : displayedDeps.length === 0 ? (
          <div className="fluent-card rounded-xl py-12 px-6 flex flex-col items-center justify-center text-center">
            <CheckCircle2 className="w-9 h-9 text-emerald-400 mb-2.5" />
            <p className="text-sm font-medium text-neutral-100">
              {activeHomeTab === "pending"
                ? "当前没有待更新的依赖项"
                : "没有匹配的依赖项"}
            </p>
            <p className="text-xs text-neutral-400 mt-1">
              {query
                ? "尝试清空顶部搜索关键词查看全部工具。"
                : "所有白名单运行时与工具均处于健康状态。"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {displayedDeps.map((item) => {
              const visual = getToolVisual(item);
              const Icon = visual.icon;
              const riskMeta = RISK_META[item.risk];
              const isSelected = selectedIds.has(item.id);
              const isBusy = busyIds.has(item.id);
              const hasUpdate = item.status === "update_available";
              const canSafeUpdate =
                item.risk === "safe" && item.can_direct_update && hasUpdate;

              return (
                <article
                  key={item.id}
                  onClick={() => setInspectedId(item.id)}
                  className={[
                    "fluent-card rounded-xl p-3.5 flex flex-col justify-between gap-2.5 cursor-pointer select-none",
                    isSelected ? "!border-[#4cc2ff]/55 !bg-[#4cc2ff]/[0.07]" : "",
                    inspectedId === item.id ? "ring-1 ring-[#4cc2ff]/60" : "",
                  ].join(" ")}
                >
                  <div className="flex items-start gap-3">
                    {/* Crisp 40x40 Colorful Icon */}
                    <div
                      className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${visual.boxClass}`}
                    >
                      <Icon className={`w-5 h-5 ${visual.iconClass}`} />
                    </div>

                    {/* Title + Version + Description */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h3 className="text-[13px] font-semibold text-neutral-100 truncate">
                            {item.name}
                          </h3>
                          <span
                            title={riskMeta.label}
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${riskMeta.dot}`}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleSelect(item.id);
                          }}
                          aria-label={`选择 ${item.name}`}
                          className="text-neutral-500 hover:text-[#4cc2ff] transition-colors shrink-0 cursor-pointer"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-[#4cc2ff]" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      {/* Compact Version Line */}
                      <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] min-w-0">
                        {hasUpdate ? (
                          <span className="inline-flex items-center gap-1 text-[#4cc2ff] truncate">
                            <span className="text-neutral-400">
                              {item.current_version ?? "?"}
                            </span>
                            <ArrowRight className="w-2.5 h-2.5 shrink-0" />
                            <span className="font-semibold">
                              {item.latest_version ?? "latest"}
                            </span>
                          </span>
                        ) : (
                          <span className="text-neutral-400 truncate">
                            {item.current_version ?? "未安装"}
                          </span>
                        )}
                      </div>

                      <p className="mt-1.5 text-[11px] text-neutral-400 leading-relaxed line-clamp-2">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  {/* Subtle Bottom Row */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {item.affected_projects.length > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-neutral-300 bg-white/[0.06] border border-white/[0.08] px-1.5 py-0.5 rounded truncate max-w-[140px]">
                          <FolderGit2 className="w-2.5 h-2.5 text-[#4cc2ff] shrink-0" />
                          <span className="truncate">
                            {item.affected_projects[0]}
                            {item.affected_projects.length > 1
                              ? ` +${item.affected_projects.length - 1}`
                              : ""}
                          </span>
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono text-neutral-500">
                          {item.provider}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {canSafeUpdate ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDirectUpdate(item);
                          }}
                          className="glass-btn-accent inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] disabled:opacity-55 cursor-pointer"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Zap className="w-3 h-3" />
                          )}
                          <span>{isBusy ? "更新中" : "更新"}</span>
                        </button>
                      ) : hasUpdate ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={(e) => {
                            e.stopPropagation();
                            onHandoffItems([item]);
                          }}
                          className="glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] cursor-pointer"
                        >
                          {item.risk === "locked" ? (
                            <Lock className="w-3 h-3 text-rose-400" />
                          ) : (
                            <Sparkles className="w-3 h-3 text-amber-300" />
                          )}
                          <span>派单 AI</span>
                        </button>
                      ) : (
                        <span className="text-[10px] text-emerald-400/90 inline-flex items-center gap-1 px-1">
                          <CheckCircle2 className="w-3 h-3" />
                          最新
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setInspectedId(item.id);
                        }}
                        title="查看红线与详情"
                        className="w-6 h-6 rounded-md flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                      >
                        <Info className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : sortedStars.length === 0 ? (
        <div className="fluent-card rounded-xl py-12 px-6 flex flex-col items-center justify-center text-center">
          <Star className="w-9 h-9 text-neutral-500 mb-2.5" />
          <p className="text-sm font-medium text-neutral-200">
            暂无匹配的 GitHub Star 仓库
          </p>
          <p className="text-xs text-neutral-400 mt-1">
            可在设置中配置 GitHub Token 后刷新标星动态。
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {sortedStars.map((repo) => (
            <article
              key={repo.full_name}
              className="fluent-card rounded-xl p-3.5 flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-400/25 flex items-center justify-center shrink-0 text-[#4cc2ff]">
                  <Star className="w-5 h-5" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {repo.has_unread_update && (
                        <span
                          title="有未读更新"
                          className="w-1.5 h-1.5 rounded-full bg-[#4cc2ff] shrink-0"
                        />
                      )}
                      <a
                        href={repo.latest_release_url || repo.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[13px] font-semibold text-neutral-100 hover:text-[#4cc2ff] truncate transition-colors"
                      >
                        {repo.full_name}
                      </a>
                    </div>
                    <span className="text-[10px] font-mono text-amber-300 shrink-0">
                      ★ {formatStarCount(repo.stars)}
                    </span>
                  </div>

                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-mono text-[#4cc2ff]">
                    {repo.latest_release_tag ? (
                      <span className="inline-flex items-center gap-1 truncate">
                        <Tag className="w-2.5 h-2.5 shrink-0" />
                        {repo.latest_release_tag}
                      </span>
                    ) : repo.latest_commit_sha ? (
                      <span className="inline-flex items-center gap-1 text-neutral-400">
                        <GitCommit className="w-2.5 h-2.5 shrink-0" />
                        {repo.latest_commit_sha.slice(0, 7)}
                      </span>
                    ) : null}
                    <span className="text-neutral-500 text-[10px] ml-auto shrink-0">
                      {formatRelativeTime(repo.latest_release_at || repo.pushed_at)}
                    </span>
                  </div>

                  <p className="mt-1.5 text-[11px] text-neutral-400 leading-relaxed line-clamp-2">
                    {repo.latest_commit_msg || repo.description || "暂无简介"}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                <div className="flex items-center gap-1.5">
                  {repo.deployment_tag && repo.deployment_tag !== "none" ? (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.07] border border-white/[0.09] text-neutral-300">
                      {repo.deployment_tag === "nas" ? "NAS 部署" : "本机部署"}
                    </span>
                  ) : (
                    <span className="text-[10px] text-neutral-500">
                      {repo.language ?? "GitHub"}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {repo.has_unread_update && (
                    <button
                      type="button"
                      onClick={() => onMarkStarSeen(repo)}
                      className="glass-btn inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] cursor-pointer"
                    >
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>已读</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onHandoffStar(repo)}
                    className="glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 text-[#4cc2ff]" />
                    <span>派单 AI</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Right Frosted Glass Detail Inspector Drawer */}
      {inspectedItem && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div
            className="flex-1 bg-black/40 backdrop-blur-[2px]"
            onClick={() => setInspectedId(null)}
          />
          <aside className="fluent-surface w-full max-w-[400px] h-full border-l border-white/[0.12] flex flex-col overflow-hidden">
            {(() => {
              const visual = getToolVisual(inspectedItem);
              const Icon = visual.icon;
              const riskMeta = RISK_META[inspectedItem.risk];
              const isBusy = busyIds.has(inspectedItem.id);
              const hasUpdate = inspectedItem.status === "update_available";
              const canSafeUpdate =
                inspectedItem.risk === "safe" &&
                inspectedItem.can_direct_update &&
                hasUpdate;

              return (
                <>
                  {/* Drawer Header */}
                  <div className="px-5 py-4 border-b border-white/[0.08] flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${visual.boxClass}`}
                      >
                        <Icon className={`w-5 h-5 ${visual.iconClass}`} />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-[15px] font-semibold text-white truncate">
                          {inspectedItem.name}
                        </h2>
                        <p className="text-[11px] font-mono text-neutral-400 truncate mt-0.5">
                          {inspectedItem.provider} · {inspectedItem.package_ref}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setInspectedId(null)}
                      aria-label="关闭详情抽屉"
                      className="w-7 h-7 rounded-md flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Drawer Body */}
                  <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                    {/* Version & Risk Strip */}
                    <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-neutral-400">版本状态</span>
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full border ${riskMeta.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${riskMeta.dot}`} />
                          {riskMeta.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-xs">
                        <span className="px-2 py-1 rounded bg-black/30 border border-white/[0.07] text-neutral-300">
                          {inspectedItem.current_version ?? "未安装"}
                        </span>
                        {hasUpdate && (
                          <>
                            <ArrowRight className="w-3.5 h-3.5 text-[#4cc2ff]" />
                            <span className="px-2 py-1 rounded bg-[#4cc2ff]/15 border border-[#4cc2ff]/35 text-[#4cc2ff] font-semibold">
                              {inspectedItem.latest_version ?? "latest"}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Description */}
                    <div>
                      <h3 className="text-[11px] font-medium text-neutral-400 mb-1.5">
                        工具说明
                      </h3>
                      <p className="text-xs text-neutral-200 leading-relaxed">
                        {inspectedItem.description}
                      </p>
                    </div>

                    {/* Risk Reason */}
                    <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3.5 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-100">
                        {inspectedItem.risk === "locked" ? (
                          <Lock className="w-3.5 h-3.5 text-rose-400" />
                        ) : inspectedItem.risk === "caution" ? (
                          <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                        <span>红线与风险评估</span>
                      </div>
                      <p className="text-xs text-neutral-300 leading-relaxed">
                        {inspectedItem.risk_reason}
                      </p>
                    </div>

                    {/* Backup Hint */}
                    {inspectedItem.backup_hint && (
                      <div className="rounded-xl bg-amber-500/[0.07] border border-amber-400/20 p-3.5 space-y-1">
                        <h3 className="text-[11px] font-medium text-amber-300">
                          升级前备份建议
                        </h3>
                        <p className="text-xs text-neutral-200 font-mono break-all">
                          {inspectedItem.backup_hint}
                        </p>
                      </div>
                    )}

                    {/* Affected Projects */}
                    <div>
                      <h3 className="text-[11px] font-medium text-neutral-400 mb-2">
                        受影响的本地项目 ({inspectedItem.affected_projects.length})
                      </h3>
                      {inspectedItem.affected_projects.length === 0 ? (
                        <p className="text-xs text-neutral-500">暂无直接关联项目</p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {inspectedItem.affected_projects.map((proj) => (
                            <span
                              key={proj}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-white/[0.06] border border-white/[0.09] text-neutral-200"
                            >
                              <FolderGit2 className="w-3 h-3 text-[#4cc2ff]" />
                              {proj}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Smoke Command */}
                    {inspectedItem.smoke_cmd && (
                      <div>
                        <h3 className="text-[11px] font-medium text-neutral-400 mb-1.5">
                          冒烟校验命令
                        </h3>
                        <div className="rounded-lg bg-black/35 border border-white/[0.08] px-3 py-2 font-mono text-xs text-neutral-200 break-all">
                          $ {inspectedItem.smoke_cmd}
                        </div>
                      </div>
                    )}

                    {/* Homepage Link */}
                    {inspectedItem.homepage && (
                      <a
                        href={inspectedItem.homepage}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs text-[#4cc2ff] hover:underline"
                      >
                        <span>打开官方主页</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  {/* Drawer Action Footer */}
                  <div className="px-5 py-3.5 border-t border-white/[0.08] bg-black/20 flex items-center gap-2 flex-wrap">
                    {canSafeUpdate && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onDirectUpdate(inspectedItem)}
                        className="glass-btn-accent flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs disabled:opacity-55 cursor-pointer"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Zap className="w-3.5 h-3.5" />
                        )}
                        <span>{isBusy ? "正在更新..." : "直接补丁更新"}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onHandoffItems([inspectedItem])}
                      className={[
                        canSafeUpdate ? "glass-btn" : "glass-btn-accent flex-1",
                        "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs disabled:opacity-55 cursor-pointer",
                      ].join(" ")}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>派单给 AI</span>
                    </button>

                    {inspectedItem.smoke_cmd && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onSmokeTest(inspectedItem)}
                        className="glass-btn inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs disabled:opacity-55 cursor-pointer"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4cc2ff]" />
                        ) : (
                          <FlaskConical className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                        <span>冒烟测试</span>
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </aside>
        </div>
      )}
    </div>
  );
};

export default OverviewPanel;
