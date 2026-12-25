import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bot,
  Box,
  Check,
  CheckCircle2,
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
import { openExternalUrl } from "../api";
import { useI18n, type Language, type TranslationBundle } from "../i18n";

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
      boxClass: "bg-orange-500/12 border-orange-600/25 dark:border-orange-400/30",
      iconClass: "text-orange-600 dark:text-orange-400",
    };
  }
  if (key.includes("node") || key.includes("pnpm") || key.includes("npm")) {
    return {
      icon: Layers,
      boxClass: "bg-emerald-500/12 border-emerald-600/25 dark:border-emerald-400/30",
      iconClass: "text-emerald-600 dark:text-emerald-400",
    };
  }
  if (key.includes("dotnet") || key.includes(".net")) {
    return {
      icon: Code2,
      boxClass: "bg-violet-500/12 border-violet-600/25 dark:border-violet-400/30",
      iconClass: "text-violet-600 dark:text-violet-400",
    };
  }
  if (key.includes("rust") || key.includes("cargo")) {
    return {
      icon: Wrench,
      boxClass: "bg-amber-500/12 border-amber-600/25 dark:border-amber-400/30",
      iconClass: "text-amber-600 dark:text-amber-400",
    };
  }
  if (key.includes("python") || key.includes("uv")) {
    return {
      icon: Terminal,
      boxClass: "bg-sky-500/12 border-sky-600/25 dark:border-sky-400/30",
      iconClass: "text-sky-600 dark:text-sky-400",
    };
  }
  if (key.includes("blender")) {
    return {
      icon: Palette,
      boxClass: "bg-orange-500/12 border-orange-600/25 dark:border-orange-400/30",
      iconClass: "text-orange-600 dark:text-orange-300",
    };
  }
  if (key.includes("ffmpeg") || key.includes("comfy")) {
    return {
      icon: Clapperboard,
      boxClass: "bg-pink-500/12 border-pink-600/25 dark:border-pink-400/30",
      iconClass: "text-pink-600 dark:text-pink-400",
    };
  }
  if (key.includes("codex") || key.includes("claude") || key.includes("mcp")) {
    return {
      icon: Bot,
      boxClass: "bg-indigo-500/12 border-indigo-600/25 dark:border-indigo-400/30",
      iconClass: "text-indigo-600 dark:text-indigo-300",
    };
  }
  if (item.category === "nas" || key.includes("docker")) {
    return {
      icon: Container,
      boxClass: "bg-cyan-500/12 border-cyan-600/25 dark:border-cyan-400/30",
      iconClass: "text-cyan-600 dark:text-cyan-400",
    };
  }
  if (item.category === "creative") {
    return {
      icon: Palette,
      boxClass: "bg-amber-500/12 border-amber-600/25 dark:border-amber-400/30",
      iconClass: "text-amber-600 dark:text-amber-400",
    };
  }
  if (item.category === "ai_cli") {
    return {
      icon: Bot,
      boxClass: "bg-violet-500/12 border-violet-600/25 dark:border-violet-400/30",
      iconClass: "text-violet-600 dark:text-violet-400",
    };
  }
  return {
    icon: Cpu,
    boxClass: "bg-sky-500/12 border-sky-600/25 dark:border-sky-400/30",
    iconClass: "text-[#0067c0] dark:text-[#4cc2ff]",
  };
}

function getRiskMeta(
  risk: RiskLevel,
  t: TranslationBundle
): { label: string; dot: string; badgeClass: string } {
  switch (risk) {
    case "safe":
      return {
        label: t.common.safePatch,
        dot: "bg-emerald-500 dark:bg-emerald-400",
        badgeClass:
          "text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border-emerald-600/25 dark:border-emerald-400/30",
      };
    case "caution":
      return {
        label: t.common.caution,
        dot: "bg-amber-500 dark:bg-amber-400",
        badgeClass:
          "text-amber-700 dark:text-amber-300 bg-amber-500/12 border-amber-600/25 dark:border-amber-400/30",
      };
    case "locked":
      return {
        label: t.common.locked,
        dot: "bg-rose-500 dark:bg-rose-400",
        badgeClass:
          "text-rose-700 dark:text-rose-300 bg-rose-500/12 border-rose-600/25 dark:border-rose-400/30",
      };
  }
}

function getGreeting(t: TranslationBundle): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return t.greetings.morning;
  if (hour >= 12 && hour < 18) return t.greetings.afternoon;
  if (hour >= 18 && hour < 23) return t.greetings.evening;
  return t.greetings.lateNight;
}

function formatStarCount(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}

function formatRelativeTime(
  iso: string | null | undefined,
  lang: Language,
  justNow: string
): string {
  if (!iso) return justNow;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return justNow;
  if (diffSec < 3600) {
    const mins = Math.floor(diffSec / 60);
    return lang === "en" ? `${mins}m ago` : `${mins} 分钟前`;
  }
  if (diffSec < 86400) {
    const hrs = Math.floor(diffSec / 3600);
    return lang === "en" ? `${hrs}h ago` : `${hrs} 小时前`;
  }
  const days = Math.floor(diffSec / 86400);
  return lang === "en" ? `${days}d ago` : `${days} 天前`;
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
  const { lang, t } = useI18n();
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
    <div className="space-y-5 pb-6">
      {/* Dual-Theme Pearl / Obsidian Glass Hero Banner + 4 KPI Row */}
      <div>
        <section className="fluent-hero-banner relative overflow-hidden rounded-2xl px-6 py-5 flex flex-wrap items-center justify-between gap-4">
          {/* Subtle Atmospheric Radial Light Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse at 14% 18%, rgba(76, 194, 255, 0.16), transparent 52%), radial-gradient(ellipse at 86% 24%, rgba(20, 184, 166, 0.13), transparent 50%)",
            }}
          />

          {/* Left: Greeting + 36px Brand Title + Summary Stats */}
          <div className="relative z-10 min-w-0">
            <p className="text-[13px] text-slate-600 dark:text-neutral-200/85 font-normal">
              {getGreeting(t)}
            </p>
            <h1 className="text-[36px] leading-tight font-light tracking-tight text-slate-900 dark:text-white mt-0.5">
              {t.brandName}
            </h1>
            <p className="text-xs text-slate-600 dark:text-neutral-200/85 mt-2 flex items-center gap-2 flex-wrap">
              <span>
                {t.overview.monitoredDeps}{" "}
                <span className="text-slate-900 dark:text-neutral-100 font-semibold tabular-nums">
                  {summary?.total_dependencies ?? 0}
                </span>{" "}
                {t.overview.depsUnit}
              </span>
              <span className="text-slate-400 dark:text-neutral-400/60">·</span>
              <span>
                <span className="text-slate-900 dark:text-neutral-100 font-semibold tabular-nums">
                  {summary?.projects_scanned ?? 0}
                </span>{" "}
                {t.overview.guardedProjects}
              </span>
              {report && (
                <>
                  <span className="text-slate-400 dark:text-neutral-400/60">·</span>
                  <span>
                    {t.overview.lastScan}{" "}
                    {formatRelativeTime(report.scanned_at, lang, t.overview.justNow)}
                  </span>
                </>
              )}
            </p>
          </div>

          {/* Right: Clean Frosted Action Buttons */}
          <div className="relative z-10 flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onRescan}
              disabled={scanning}
              className="glass-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${scanning ? "animate-spin text-[#0067c0] dark:text-[#4cc2ff]" : "text-slate-700 dark:text-neutral-100"}`}
              />
              <span>{scanning ? t.common.scanning : t.common.rescan}</span>
            </button>

            <button
              type="button"
              disabled={handoffTargets.length === 0}
              onClick={() => onHandoffItems(handoffTargets)}
              className="glass-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium disabled:opacity-45 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#0067c0] dark:text-[#4cc2ff]" />
              <span>
                {selectedIds.size > 0
                  ? `${t.common.aiHandoffAll} (${selectedIds.size})`
                  : t.common.aiHandoffAll}
              </span>
            </button>
          </div>
        </section>

        {/* Row of 4 KPI Cards Cleanly Below Hero Banner */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mt-4">
          {/* 1. Safe Patches */}
          <button
            type="button"
            onClick={() => onNavigate("runtime")}
            className="fluent-hero-card rounded-xl p-4 text-left relative group cursor-pointer flex flex-col justify-between min-h-[120px]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="w-10 h-10 rounded-lg bg-emerald-500/12 border border-emerald-600/25 dark:border-emerald-400/30 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <span className="text-2xl font-semibold text-slate-900 dark:text-neutral-100 tabular-nums leading-none">
                {summary ? summary.safe_updates : scanning ? "…" : 0}
              </span>
            </div>
            <div className="mt-3 pr-5">
              <h3 className="text-[13px] font-semibold text-slate-900 dark:text-neutral-100">
                {t.overview.kpiSafe}
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-neutral-300/85 mt-0.5 truncate">
                {t.overview.kpiSafeDesc}
              </p>
            </div>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0067c0] dark:text-neutral-400 dark:group-hover:text-white absolute right-3.5 bottom-3.5 transition-colors" />
          </button>

          {/* 2. Caution */}
          <button
            type="button"
            onClick={() => onNavigate("creative")}
            className="fluent-hero-card rounded-xl p-4 text-left relative group cursor-pointer flex flex-col justify-between min-h-[120px]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="w-10 h-10 rounded-lg bg-amber-500/12 border border-amber-600/25 dark:border-amber-400/30 flex items-center justify-center text-amber-700 dark:text-amber-300">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <span className="text-2xl font-semibold text-slate-900 dark:text-neutral-100 tabular-nums leading-none">
                {summary ? summary.caution_updates : scanning ? "…" : 0}
              </span>
            </div>
            <div className="mt-3 pr-5">
              <h3 className="text-[13px] font-semibold text-slate-900 dark:text-neutral-100">
                {t.overview.kpiCaution}
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-neutral-300/85 mt-0.5 truncate">
                {t.overview.kpiCautionDesc}
              </p>
            </div>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0067c0] dark:text-neutral-400 dark:group-hover:text-white absolute right-3.5 bottom-3.5 transition-colors" />
          </button>

          {/* 3. Locked High-Risk */}
          <button
            type="button"
            onClick={() => onNavigate("projects")}
            className="fluent-hero-card rounded-xl p-4 text-left relative group cursor-pointer flex flex-col justify-between min-h-[120px]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="w-10 h-10 rounded-lg bg-rose-500/12 border border-rose-600/25 dark:border-rose-400/30 flex items-center justify-center text-rose-700 dark:text-rose-300">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <span className="text-2xl font-semibold text-slate-900 dark:text-neutral-100 tabular-nums leading-none">
                {summary ? summary.locked_updates : scanning ? "…" : 0}
              </span>
            </div>
            <div className="mt-3 pr-5">
              <h3 className="text-[13px] font-semibold text-slate-900 dark:text-neutral-100">
                {t.overview.kpiLocked}
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-neutral-300/85 mt-0.5 truncate">
                {t.overview.kpiLockedDesc}
              </p>
            </div>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0067c0] dark:text-neutral-400 dark:group-hover:text-white absolute right-3.5 bottom-3.5 transition-colors" />
          </button>

          {/* 4. GitHub Star Dynamics */}
          <button
            type="button"
            onClick={() => onNavigate("stars")}
            className="fluent-hero-card rounded-xl p-4 text-left relative group cursor-pointer flex flex-col justify-between min-h-[120px]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="w-10 h-10 rounded-lg bg-sky-500/12 border border-sky-600/25 dark:border-sky-400/30 flex items-center justify-center text-[#0067c0] dark:text-[#4cc2ff]">
                <Star className="w-5 h-5" />
              </div>
              <span className="text-2xl font-semibold text-slate-900 dark:text-neutral-100 tabular-nums leading-none">
                {unreadStarCount}
              </span>
            </div>
            <div className="mt-3 pr-5">
              <h3 className="text-[13px] font-semibold text-slate-900 dark:text-neutral-100">
                {t.overview.kpiStars}
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-neutral-300/85 mt-0.5 truncate">
                {t.overview.kpiStarsDesc}
              </p>
            </div>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0067c0] dark:text-neutral-400 dark:group-hover:text-white absolute right-3.5 bottom-3.5 transition-colors" />
          </button>
        </div>
      </div>

      {/* Centered Fluent Pill Switcher */}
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
          <span>
            {t.overview.pillPending} ({pendingUpdates.length})
          </span>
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
          <span>
            {t.overview.pillAllDeps} ({dependencies.length})
          </span>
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
          <span>
            {t.overview.pillStars} ({stars.length})
          </span>
        </button>
      </div>

      {/* Section Title Strip */}
      <div className="flex items-center justify-between gap-3 px-0.5 flex-wrap">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-900 dark:text-neutral-100">
            {activeHomeTab === "pending"
              ? t.overview.sectionPending
              : activeHomeTab === "all"
                ? t.overview.sectionAllDeps
                : t.overview.sectionStars}
          </span>
          <span className="text-slate-400 dark:text-neutral-400/60">·</span>
          <span className="text-slate-600 dark:text-neutral-300/85 tabular-nums">
            {activeHomeTab === "stars"
              ? `${sortedStars.length} ${t.stars.totalSuffix}`
              : `${displayedDeps.length} ${t.overview.depsUnit}`}
          </span>
        </div>

        {activeHomeTab !== "stars" && (
          <span className="text-[11px] text-slate-500 dark:text-neutral-400">
            {t.overview.clickCardHint}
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
                className="h-[118px] rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/[0.08] dark:border-white/[0.1] animate-pulse"
              />
            ))}
          </div>
        ) : displayedDeps.length === 0 ? (
          <div className="fluent-card rounded-xl py-12 px-6 flex flex-col items-center justify-center text-center">
            <CheckCircle2 className="w-9 h-9 text-emerald-600 dark:text-emerald-400 mb-2.5" />
            <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
              {activeHomeTab === "pending" && !query
                ? t.overview.allCleanTitle
                : t.common.noData}
            </p>
            <p className="text-xs text-slate-600 dark:text-neutral-300/85 mt-1">
              {t.overview.allCleanDesc}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {displayedDeps.map((item) => {
              const visual = getToolVisual(item);
              const Icon = visual.icon;
              const riskMeta = getRiskMeta(item.risk, t);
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
                    isSelected
                      ? "!border-[#0067c0]/55 dark:!border-[#4cc2ff]/60 !bg-[#0067c0]/[0.06] dark:!bg-[#4cc2ff]/[0.09]"
                      : "",
                    inspectedId === item.id
                      ? "ring-1 ring-[#0067c0]/65 dark:ring-[#4cc2ff]/70"
                      : "",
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
                          <h3 className="text-[13px] font-semibold text-slate-900 dark:text-neutral-100 truncate">
                            {item.name}
                          </h3>
                          <span
                            title={riskMeta.label}
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${riskMeta.dot}`}
                          />
                        </div>

                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isSelected}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleSelect(item.id);
                          }}
                          aria-label={item.name}
                          className={[
                            "w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors cursor-pointer",
                            isSelected
                              ? "bg-[#0067c0] border-[#0067c0] text-white dark:bg-[#4cc2ff] dark:border-[#4cc2ff] dark:text-[#08121b]"
                              : "border-slate-400 dark:border-white/30 bg-white/70 dark:bg-white/[0.03] hover:border-[#0067c0] dark:hover:border-[#4cc2ff]",
                          ].join(" ")}
                        >
                          {isSelected && <Check className="w-3 h-3 stroke-[2.6]" />}
                        </button>
                      </div>

                      {/* Compact Version Line */}
                      <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] min-w-0">
                        {hasUpdate ? (
                          <span className="inline-flex items-center gap-1 text-[#0067c0] dark:text-[#4cc2ff] truncate">
                            <span className="text-slate-500 dark:text-neutral-400">
                              {item.current_version ?? "?"}
                            </span>
                            <ArrowRight className="w-2.5 h-2.5 shrink-0" />
                            <span className="font-semibold">
                              {item.latest_version ?? "latest"}
                            </span>
                          </span>
                        ) : (
                          <span className="text-slate-500 dark:text-neutral-400 truncate">
                            {item.current_version ?? t.common.notInstalled}
                          </span>
                        )}
                      </div>

                      <p className="mt-1.5 text-[11px] text-slate-600 dark:text-neutral-300/85 leading-relaxed line-clamp-2">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  {/* Subtle Bottom Row */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-900/[0.08] dark:border-white/[0.1]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {item.affected_projects.length > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-slate-700 dark:text-neutral-200 bg-slate-900/[0.05] dark:bg-white/[0.07] border border-slate-900/[0.09] dark:border-white/[0.11] px-1.5 py-0.5 rounded truncate max-w-[140px]">
                          <FolderGit2 className="w-2.5 h-2.5 text-[#0067c0] dark:text-[#4cc2ff] shrink-0" />
                          <span className="truncate">
                            {item.affected_projects[0]}
                            {item.affected_projects.length > 1
                              ? ` +${item.affected_projects.length - 1}`
                              : ""}
                          </span>
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono text-slate-500 dark:text-neutral-400 truncate">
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
                          <span>{isBusy ? t.common.updating : t.common.update}</span>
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
                            <Lock className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                          ) : (
                            <Sparkles className="w-3 h-3 text-amber-600 dark:text-amber-300" />
                          )}
                          <span>{t.common.aiHandle}</span>
                        </button>
                      ) : (
                        <span className="text-[10px] text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1 px-1">
                          <CheckCircle2 className="w-3 h-3" />
                          {t.common.upToDate}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setInspectedId(item.id);
                        }}
                        title={t.common.details}
                        aria-label={t.common.details}
                        className="w-6 h-6 rounded-md flex items-center justify-center text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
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
          <Star className="w-9 h-9 text-slate-400 dark:text-neutral-400 mb-2.5" />
          <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
            {t.common.noData}
          </p>
          <p className="text-xs text-slate-600 dark:text-neutral-300/85 mt-1">
            {t.stars.subtitle}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {sortedStars.map((repo) => {
            const targetUrl = repo.latest_release_url || repo.url;
            return (
              <article
                key={repo.full_name}
                className="fluent-card rounded-xl p-3.5 flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-sky-500/12 border border-sky-600/25 dark:border-sky-400/30 flex items-center justify-center shrink-0 text-[#0067c0] dark:text-[#4cc2ff]">
                    <Star className="w-5 h-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {repo.has_unread_update && (
                          <span
                            title={t.stars.filterUnread}
                            className="w-1.5 h-1.5 rounded-full bg-[#0067c0] dark:bg-[#4cc2ff] shrink-0"
                          />
                        )}
                        <a
                          href={targetUrl}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            void openExternalUrl(targetUrl);
                          }}
                          className="text-[13px] font-semibold text-slate-900 dark:text-neutral-100 hover:text-[#0067c0] dark:hover:text-[#4cc2ff] truncate transition-colors cursor-pointer"
                        >
                          {repo.full_name}
                        </a>
                      </div>
                      <span className="text-[10px] font-mono text-amber-600 dark:text-amber-300 shrink-0">
                        ★ {formatStarCount(repo.stars)}
                      </span>
                    </div>

                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-mono text-[#0067c0] dark:text-[#4cc2ff]">
                      {repo.latest_release_tag ? (
                        <span className="inline-flex items-center gap-1 truncate">
                          <Tag className="w-2.5 h-2.5 shrink-0" />
                          {repo.latest_release_tag}
                        </span>
                      ) : repo.latest_commit_sha ? (
                        <span className="inline-flex items-center gap-1 text-slate-600 dark:text-neutral-300/85">
                          <GitCommit className="w-2.5 h-2.5 shrink-0" />
                          {repo.latest_commit_sha.slice(0, 7)}
                        </span>
                      ) : null}
                      <span className="text-slate-500 dark:text-neutral-400 text-[10px] ml-auto shrink-0">
                        {formatRelativeTime(
                          repo.latest_release_at || repo.pushed_at,
                          lang,
                          t.overview.justNow
                        )}
                      </span>
                    </div>

                    <p className="mt-1.5 text-[11px] text-slate-600 dark:text-neutral-300/85 leading-relaxed line-clamp-2">
                      {repo.latest_commit_msg || repo.description || t.common.noData}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-900/[0.08] dark:border-white/[0.1]">
                  <div className="flex items-center gap-1.5">
                    {repo.deployment_tag && repo.deployment_tag !== "none" ? (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900/[0.05] dark:bg-white/[0.07] border border-slate-900/[0.09] dark:border-white/[0.11] text-slate-700 dark:text-neutral-200">
                        {repo.deployment_tag === "nas"
                          ? t.stars.deployNas
                          : t.stars.deployLocal}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-500 dark:text-neutral-400">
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
                        <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        <span>{t.stars.seen}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onHandoffStar(repo)}
                      className="glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-[#0067c0] dark:text-[#4cc2ff]" />
                      <span>{t.common.aiHandle}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Right Frosted Glass Detail Inspector Drawer */}
      {inspectedItem && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div
            className="flex-1 bg-slate-900/20 dark:bg-black/45 backdrop-blur-[2px]"
            onClick={() => setInspectedId(null)}
          />
          <aside className="fluent-surface w-full max-w-[400px] h-full !border-y-0 !border-r-0 border-l border-slate-900/[0.1] dark:border-white/[0.14] flex flex-col overflow-hidden">
            {(() => {
              const visual = getToolVisual(inspectedItem);
              const Icon = visual.icon;
              const riskMeta = getRiskMeta(inspectedItem.risk, t);
              const isBusy = busyIds.has(inspectedItem.id);
              const hasUpdate = inspectedItem.status === "update_available";
              const canSafeUpdate =
                inspectedItem.risk === "safe" &&
                inspectedItem.can_direct_update &&
                hasUpdate;

              return (
                <>
                  {/* Drawer Header */}
                  <div className="px-5 py-4 border-b border-slate-900/[0.08] dark:border-white/[0.1] flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${visual.boxClass}`}
                      >
                        <Icon className={`w-5 h-5 ${visual.iconClass}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                          {t.drawer.inspectorTitle}
                        </p>
                        <h2 className="text-[15px] font-semibold text-slate-900 dark:text-neutral-100 truncate">
                          {inspectedItem.name}
                        </h2>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-neutral-400 truncate mt-0.5">
                          {inspectedItem.provider} · {inspectedItem.package_ref}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setInspectedId(null)}
                      aria-label={t.common.close}
                      title={t.common.close}
                      className="w-7 h-7 rounded-md flex items-center justify-center text-slate-600 dark:text-neutral-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Drawer Body */}
                  <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                    {/* Version & Risk Strip */}
                    <div className="rounded-xl bg-slate-900/[0.035] dark:bg-white/[0.05] border border-slate-900/[0.08] dark:border-white/[0.1] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-600 dark:text-neutral-300/85">
                          {t.drawer.currentVer} / {t.drawer.latestVer}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full border ${riskMeta.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${riskMeta.dot}`} />
                          {riskMeta.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-xs flex-wrap">
                        <span className="glass-well px-2 py-1 rounded text-slate-800 dark:text-neutral-100">
                          {inspectedItem.current_version ?? t.common.notInstalled}
                        </span>
                        {hasUpdate && (
                          <>
                            <ArrowRight className="w-3.5 h-3.5 text-[#0067c0] dark:text-[#4cc2ff]" />
                            <span className="px-2 py-1 rounded bg-[#0067c0]/12 dark:bg-[#4cc2ff]/18 border border-[#0067c0]/30 dark:border-[#4cc2ff]/40 text-[#0067c0] dark:text-[#4cc2ff] font-semibold">
                              {inspectedItem.latest_version ?? "latest"}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Description */}
                    <div>
                      <h3 className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 mb-1.5">
                        {t.drawer.packageRef}
                      </h3>
                      <p className="text-xs text-slate-800 dark:text-neutral-100 leading-relaxed">
                        {inspectedItem.description}
                      </p>
                    </div>

                    {/* Risk Reason */}
                    <div className="rounded-xl bg-slate-900/[0.035] dark:bg-white/[0.05] border border-slate-900/[0.08] dark:border-white/[0.1] p-3.5 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-neutral-100">
                        {inspectedItem.risk === "locked" ? (
                          <Lock className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                        ) : inspectedItem.risk === "caution" ? (
                          <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        )}
                        <span>{t.drawer.riskAssessment}</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-neutral-300/85 leading-relaxed">
                        {inspectedItem.risk_reason}
                      </p>
                      {inspectedItem.risk === "locked" && (
                        <p className="text-[11px] text-rose-700 dark:text-rose-300 pt-1">
                          {t.drawer.lockedNotice}
                        </p>
                      )}
                    </div>

                    {/* Backup Hint */}
                    {inspectedItem.backup_hint && (
                      <div className="rounded-xl bg-amber-500/12 border border-amber-600/25 dark:border-amber-400/30 p-3.5 space-y-1">
                        <h3 className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                          {t.drawer.backupHint}
                        </h3>
                        <p className="text-xs text-slate-800 dark:text-neutral-100 font-mono break-all">
                          {inspectedItem.backup_hint}
                        </p>
                      </div>
                    )}

                    {/* Affected Projects */}
                    <div>
                      <h3 className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 mb-2">
                        {t.drawer.affectedProjects} ({inspectedItem.affected_projects.length})
                      </h3>
                      {inspectedItem.affected_projects.length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-neutral-400">
                          {t.drawer.noAffected}
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {inspectedItem.affected_projects.map((proj) => (
                            <span
                              key={proj}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-slate-900/[0.05] dark:bg-white/[0.07] border border-slate-900/[0.09] dark:border-white/[0.11] text-slate-800 dark:text-neutral-100"
                            >
                              <FolderGit2 className="w-3 h-3 text-[#0067c0] dark:text-[#4cc2ff]" />
                              {proj}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Smoke Command */}
                    {inspectedItem.smoke_cmd && (
                      <div>
                        <h3 className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 mb-1.5">
                          {t.drawer.smokeCmd}
                        </h3>
                        <div className="glass-well rounded-lg px-3 py-2 font-mono text-xs text-slate-800 dark:text-neutral-200 break-all">
                          $ {inspectedItem.smoke_cmd}
                        </div>
                      </div>
                    )}

                    {/* Homepage Link */}
                    {inspectedItem.homepage && (
                      <a
                        href={inspectedItem.homepage}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (inspectedItem.homepage) {
                            void openExternalUrl(inspectedItem.homepage);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0067c0] dark:text-[#4cc2ff] hover:underline cursor-pointer"
                      >
                        <span>{t.common.openLink}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  {/* Drawer Action Footer */}
                  <div className="px-5 py-3.5 border-t border-slate-900/[0.08] dark:border-white/[0.1] bg-slate-900/[0.03] dark:bg-black/25 flex items-center gap-2 flex-wrap">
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
                        <span>
                          {isBusy ? t.common.updating : t.drawer.directUpdateBtn}
                        </span>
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
                      <span>{t.common.aiHandoffBatch}</span>
                    </button>

                    {inspectedItem.smoke_cmd && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onSmokeTest(inspectedItem)}
                        className="glass-btn inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs disabled:opacity-55 cursor-pointer"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0067c0] dark:text-[#4cc2ff]" />
                        ) : (
                          <FlaskConical className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        )}
                        <span>{t.common.smokeTest}</span>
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
