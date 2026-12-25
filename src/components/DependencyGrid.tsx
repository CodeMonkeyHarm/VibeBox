import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Bot,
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
  Info,
  Layers,
  Loader2,
  Lock,
  Palette,
  SearchX,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Terminal,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import type { DependencyItem, RiskLevel } from "../types";
import { useI18n, type TranslationBundle } from "../i18n";

export interface DependencyGridProps {
  title: string;
  subtitle: string;
  items: DependencyItem[];
  searchQuery: string;
  selectedIds: Set<string>;
  busyIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onDirectUpdate: (item: DependencyItem) => void;
  onSmokeTest: (item: DependencyItem) => void;
  onHandoffSingle: (item: DependencyItem) => void;
}

type StatusFilter = "all" | "update_available" | "up_to_date" | "locked";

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
      boxClass: "bg-orange-500/15 border-orange-400/30",
      iconClass: "text-orange-400",
    };
  }
  if (key.includes("node") || key.includes("pnpm") || key.includes("npm")) {
    return {
      icon: Layers,
      boxClass: "bg-emerald-500/15 border-emerald-400/30",
      iconClass: "text-emerald-400",
    };
  }
  if (key.includes("dotnet") || key.includes(".net")) {
    return {
      icon: Code2,
      boxClass: "bg-violet-500/15 border-violet-400/30",
      iconClass: "text-violet-400",
    };
  }
  if (key.includes("rust") || key.includes("cargo")) {
    return {
      icon: Wrench,
      boxClass: "bg-amber-500/15 border-amber-400/30",
      iconClass: "text-amber-400",
    };
  }
  if (key.includes("python") || key.includes("uv")) {
    return {
      icon: Terminal,
      boxClass: "bg-sky-500/15 border-sky-400/30",
      iconClass: "text-sky-400",
    };
  }
  if (key.includes("blender")) {
    return {
      icon: Palette,
      boxClass: "bg-orange-500/15 border-orange-400/30",
      iconClass: "text-orange-300",
    };
  }
  if (key.includes("ffmpeg") || key.includes("comfy")) {
    return {
      icon: Clapperboard,
      boxClass: "bg-pink-500/15 border-pink-400/30",
      iconClass: "text-pink-400",
    };
  }
  if (key.includes("codex") || key.includes("claude") || key.includes("mcp")) {
    return {
      icon: Bot,
      boxClass: "bg-indigo-500/15 border-indigo-400/30",
      iconClass: "text-indigo-300",
    };
  }
  if (item.category === "nas" || key.includes("docker")) {
    return {
      icon: Container,
      boxClass: "bg-cyan-500/15 border-cyan-400/30",
      iconClass: "text-cyan-400",
    };
  }
  if (item.category === "creative") {
    return {
      icon: Palette,
      boxClass: "bg-amber-500/15 border-amber-400/30",
      iconClass: "text-amber-400",
    };
  }
  if (item.category === "ai_cli") {
    return {
      icon: Bot,
      boxClass: "bg-violet-500/15 border-violet-400/30",
      iconClass: "text-violet-400",
    };
  }
  return {
    icon: Cpu,
    boxClass: "bg-sky-500/15 border-sky-400/30",
    iconClass: "text-[#4cc2ff]",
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
        dot: "bg-emerald-400",
        badgeClass: "bg-emerald-500/18 text-emerald-200 border-emerald-400/30",
      };
    case "caution":
      return {
        label: t.common.caution,
        dot: "bg-amber-400",
        badgeClass: "bg-amber-500/18 text-amber-200 border-amber-400/30",
      };
    case "locked":
      return {
        label: t.common.locked,
        dot: "bg-rose-400",
        badgeClass: "bg-rose-500/18 text-rose-200 border-rose-400/30",
      };
  }
}

export const DependencyGrid: React.FC<DependencyGridProps> = ({
  title,
  subtitle,
  items,
  searchQuery,
  selectedIds,
  busyIds,
  onToggleSelect,
  onDirectUpdate,
  onSmokeTest,
  onHandoffSingle,
}) => {
  const { t } = useI18n();
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [inspectedId, setInspectedId] = useState<string | null>(null);

  const inspectedItem = useMemo(
    () => items.find((i) => i.id === inspectedId) ?? null,
    [items, inspectedId]
  );

  useEffect(() => {
    if (!inspectedId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setInspectedId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inspectedId]);

  const filterCounts = useMemo(
    () => ({
      all: items.length,
      update_available: items.filter((i) => i.status === "update_available").length,
      up_to_date: items.filter((i) => i.status === "up_to_date").length,
      locked: items.filter((i) => i.risk === "locked").length,
    }),
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === "update_available" && item.status !== "update_available") {
        return false;
      }
      if (filter === "up_to_date" && item.status !== "up_to_date") {
        return false;
      }
      if (filter === "locked" && item.risk !== "locked") {
        return false;
      }
      if (!q) return true;
      const haystack = [
        item.name,
        item.provider,
        item.package_ref,
        item.description,
        item.risk_reason,
        ...item.affected_projects,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, filter, searchQuery]);

  const filterTabs: { id: StatusFilter; label: string; count: number }[] = [
    { id: "all", label: t.common.all, count: filterCounts.all },
    {
      id: "update_available",
      label: t.common.hasUpdate,
      count: filterCounts.update_available,
    },
    { id: "up_to_date", label: t.common.upToDate, count: filterCounts.up_to_date },
    { id: "locked", label: t.common.locked, count: filterCounts.locked },
  ];

  return (
    <div className="space-y-5 pb-6">
      {/* Section Header & WinUI 3 Filter Pills */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-light tracking-tight text-white">
            {title}
          </h1>
          <p className="text-xs text-neutral-300/85 mt-1">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={[
                  "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs cursor-pointer",
                  active ? "glass-pill-active" : "glass-pill",
                ].join(" ")}
              >
                <span>{tab.label}</span>
                <span className="tabular-nums opacity-85">{tab.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Symmetrical 3-Column Compact Glass Card Grid */}
      {filteredItems.length === 0 ? (
        <div className="fluent-card rounded-xl py-14 px-6 flex flex-col items-center justify-center text-center">
          <SearchX className="w-9 h-9 text-neutral-300/75 mb-3" />
          <p className="text-sm font-semibold text-neutral-100">
            {t.common.noData}
          </p>
          <p className="text-xs text-neutral-300/80 mt-1">
            {t.overview.clickCardHint}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filteredItems.map((item) => {
            const visual = getToolVisual(item);
            const Icon = visual.icon;
            const riskMeta = getRiskMeta(item.risk, t);
            const isSelected = selectedIds.has(item.id);
            const isBusy = busyIds.has(item.id);
            const hasUpdate = item.status === "update_available";
            const canSafeDirectUpdate =
              item.risk === "safe" && item.can_direct_update && hasUpdate;

            return (
              <article
                key={item.id}
                onClick={() => setInspectedId(item.id)}
                className={[
                  "fluent-card rounded-xl p-3.5 flex flex-col justify-between gap-2.5 cursor-pointer select-none",
                  isSelected ? "!border-[#4cc2ff]/60 !bg-[#4cc2ff]/[0.09]" : "",
                  inspectedId === item.id ? "ring-1 ring-[#4cc2ff]/70" : "",
                ].join(" ")}
              >
                {/* Top Content: 40x40 Icon + Title/Version/Description + Checkbox */}
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${visual.boxClass}`}
                  >
                    <Icon className={`w-5 h-5 ${visual.iconClass}`} />
                  </div>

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
                        aria-label={item.name}
                        className="text-neutral-300/75 hover:text-[#4cc2ff] transition-colors shrink-0 cursor-pointer"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-[#4cc2ff]" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    {/* Version Line */}
                    <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] min-w-0">
                      {hasUpdate ? (
                        <span className="inline-flex items-center gap-1 text-[#4cc2ff] truncate">
                          <span className="text-neutral-300/85">
                            {item.current_version ?? "?"}
                          </span>
                          <ArrowRight className="w-2.5 h-2.5 shrink-0" />
                          <span className="font-semibold">
                            {item.latest_version ?? "latest"}
                          </span>
                        </span>
                      ) : item.status === "up_to_date" ? (
                        <span className="text-neutral-300/85 truncate">
                          {item.current_version ?? t.common.upToDate}
                        </span>
                      ) : item.status === "not_installed" ? (
                        <span className="text-neutral-300/75 truncate">
                          {t.common.notInstalled}
                        </span>
                      ) : (
                        <span className="text-rose-300 truncate">
                          {t.common.error}
                        </span>
                      )}
                    </div>

                    {/* Concise 2-Line Description */}
                    <p className="mt-1.5 text-[11px] text-neutral-300/80 leading-relaxed line-clamp-2">
                      {item.description}
                    </p>
                  </div>
                </div>

                {/* Clean Bottom Row: Affected Project Chip + Single Crisp Action + Inspector Trigger */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {item.affected_projects.length > 0 ? (
                      <span className="inline-flex items-center gap-1 text-[10px] text-neutral-200 bg-white/[0.08] border border-white/[0.11] px-1.5 py-0.5 rounded truncate max-w-[145px]">
                        <FolderGit2 className="w-2.5 h-2.5 text-[#4cc2ff] shrink-0" />
                        <span className="truncate">
                          {item.affected_projects[0]}
                          {item.affected_projects.length > 1
                            ? ` +${item.affected_projects.length - 1}`
                            : ""}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono text-neutral-300/80 truncate">
                        {item.provider}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {canSafeDirectUpdate ? (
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
                          onHandoffSingle(item);
                        }}
                        className="glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] disabled:opacity-55 cursor-pointer"
                      >
                        {item.risk === "locked" ? (
                          <Lock className="w-3 h-3 text-rose-400" />
                        ) : (
                          <Sparkles className="w-3 h-3 text-amber-300" />
                        )}
                        <span>{t.common.aiHandle}</span>
                      </button>
                    ) : item.status === "not_installed" ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={(e) => {
                          e.stopPropagation();
                          onHandoffSingle(item);
                        }}
                        className="glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3 text-[#4cc2ff]" />
                        <span>{t.common.aiHandle}</span>
                      </button>
                    ) : (
                      <span className="text-[10px] text-emerald-300 inline-flex items-center gap-1 px-1">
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
                      className="w-6 h-6 rounded-md flex items-center justify-center text-neutral-300/85 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
                    >
                      <Info className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Sleek Right Frosted Glass Detail Inspector Drawer */}
      {inspectedItem && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div
            className="flex-1 bg-black/45 backdrop-blur-[2px]"
            onClick={() => setInspectedId(null)}
          />
          <aside className="fluent-surface w-full max-w-[400px] h-full border-l border-white/[0.14] flex flex-col overflow-hidden">
            {(() => {
              const visual = getToolVisual(inspectedItem);
              const Icon = visual.icon;
              const riskMeta = getRiskMeta(inspectedItem.risk, t);
              const isBusy = busyIds.has(inspectedItem.id);
              const hasUpdate = inspectedItem.status === "update_available";
              const canSafeDirectUpdate =
                inspectedItem.risk === "safe" &&
                inspectedItem.can_direct_update &&
                hasUpdate;

              return (
                <>
                  {/* Header */}
                  <div className="px-5 py-4 border-b border-white/[0.09] flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${visual.boxClass}`}
                      >
                        <Icon className={`w-5 h-5 ${visual.iconClass}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-neutral-300/75">
                          {t.drawer.inspectorTitle}
                        </p>
                        <h2 className="text-[15px] font-semibold text-white truncate">
                          {inspectedItem.name}
                        </h2>
                        <p className="text-[11px] font-mono text-neutral-300/80 truncate mt-0.5">
                          {inspectedItem.provider} · {inspectedItem.package_ref}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setInspectedId(null)}
                      aria-label={t.common.close}
                      title={t.common.close}
                      className="w-7 h-7 rounded-md flex items-center justify-center text-neutral-200 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Body */}
                  <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                    {/* Version & Risk */}
                    <div className="rounded-xl bg-white/[0.05] border border-white/[0.1] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-neutral-300/85">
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
                        <span className="px-2 py-1 rounded bg-black/35 border border-white/[0.1] text-neutral-100">
                          {inspectedItem.current_version ?? t.common.notInstalled}
                        </span>
                        {hasUpdate && (
                          <>
                            <ArrowRight className="w-3.5 h-3.5 text-[#4cc2ff]" />
                            <span className="px-2 py-1 rounded bg-[#4cc2ff]/18 border border-[#4cc2ff]/40 text-[#70d1ff] font-semibold">
                              {inspectedItem.latest_version ?? "latest"}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Description */}
                    <div>
                      <h3 className="text-[11px] font-medium text-neutral-300/85 mb-1.5">
                        {t.drawer.packageRef}
                      </h3>
                      <p className="text-xs text-neutral-100 leading-relaxed">
                        {inspectedItem.description}
                      </p>
                    </div>

                    {/* Full Risk Reason */}
                    <div className="rounded-xl bg-white/[0.05] border border-white/[0.1] p-3.5 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-100">
                        {inspectedItem.risk === "locked" ? (
                          <Lock className="w-3.5 h-3.5 text-rose-400" />
                        ) : inspectedItem.risk === "caution" ? (
                          <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                        <span>{t.drawer.riskAssessment}</span>
                      </div>
                      <p className="text-xs text-neutral-200/90 leading-relaxed">
                        {inspectedItem.risk_reason}
                      </p>
                      {inspectedItem.risk === "locked" && (
                        <p className="text-[11px] text-rose-300 pt-1">
                          {t.drawer.lockedNotice}
                        </p>
                      )}
                    </div>

                    {/* Backup Hint */}
                    {inspectedItem.backup_hint && (
                      <div className="rounded-xl bg-amber-500/[0.09] border border-amber-400/25 p-3.5 space-y-1">
                        <h3 className="text-[11px] font-semibold text-amber-200">
                          {t.drawer.backupHint}
                        </h3>
                        <p className="text-xs text-neutral-100 font-mono break-all">
                          {inspectedItem.backup_hint}
                        </p>
                      </div>
                    )}

                    {/* Affected Projects */}
                    <div>
                      <h3 className="text-[11px] font-medium text-neutral-300/85 mb-2">
                        {t.drawer.affectedProjects} ({inspectedItem.affected_projects.length})
                      </h3>
                      {inspectedItem.affected_projects.length === 0 ? (
                        <p className="text-xs text-neutral-300/75">
                          {t.drawer.noAffected}
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {inspectedItem.affected_projects.map((proj) => (
                            <span
                              key={proj}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-white/[0.08] border border-white/[0.12] text-neutral-100"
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
                        <h3 className="text-[11px] font-medium text-neutral-300/85 mb-1.5">
                          {t.drawer.smokeCmd}
                        </h3>
                        <div className="rounded-lg bg-black/40 border border-white/[0.1] px-3 py-2 font-mono text-xs text-neutral-100 break-all">
                          $ {inspectedItem.smoke_cmd}
                        </div>
                      </div>
                    )}

                    {inspectedItem.homepage && (
                      <a
                        href={inspectedItem.homepage}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs text-[#4cc2ff] hover:underline"
                      >
                        <span>{t.common.openLink}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  {/* Action Footer */}
                  <div className="px-5 py-3.5 border-t border-white/[0.09] bg-black/25 flex items-center gap-2 flex-wrap">
                    {canSafeDirectUpdate && (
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
                      onClick={() => onHandoffSingle(inspectedItem)}
                      className={[
                        canSafeDirectUpdate ? "glass-btn" : "glass-btn-accent flex-1",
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
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4cc2ff]" />
                        ) : (
                          <FlaskConical className="w-3.5 h-3.5 text-emerald-400" />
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

export default DependencyGrid;
