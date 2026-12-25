import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  FolderGit2,
  FolderOpen,
  GitBranch,
  Layers,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { useI18n } from "../i18n";
import type { RiskLevel, WorkspaceProject } from "../types";

export interface ProjectsPanelProps {
  projects: WorkspaceProject[];
  searchQuery: string;
  busyIds: Set<string>;
  onRunSmoke: (project: WorkspaceProject) => void;
  onHandoffProjectInternal: (project: WorkspaceProject) => void;
}

type RiskFilter = "all" | RiskLevel;

const RISK_STYLE: Record<
  RiskLevel,
  {
    badgeClass: string;
    dotClass: string;
    order: number;
  }
> = {
  locked: {
    badgeClass:
      "text-rose-700 dark:text-rose-300 bg-rose-500/12 border-rose-600/25 dark:border-rose-400/30",
    dotClass: "bg-rose-600 dark:bg-rose-400",
    order: 0,
  },
  caution: {
    badgeClass:
      "text-amber-700 dark:text-amber-300 bg-amber-500/12 border-amber-600/25 dark:border-amber-400/30",
    dotClass: "bg-amber-600 dark:bg-amber-400",
    order: 1,
  },
  safe: {
    badgeClass:
      "text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border-emerald-600/25 dark:border-emerald-400/30",
    dotClass: "bg-emerald-600 dark:bg-emerald-400",
    order: 2,
  },
};

export function ProjectsPanel({
  projects,
  searchQuery,
  busyIds,
  onRunSmoke,
  onHandoffProjectInternal,
}: ProjectsPanelProps) {
  const { lang, t } = useI18n();
  const isZh = lang === "zh-CN";

  const [riskFilter, setRiskFilter] = useState<RiskFilter>("all");
  const [editingCmdId, setEditingCmdId] = useState<string | null>(null);
  const [customSmokeCmds, setCustomSmokeCmds] = useState<Record<string, string>>({});
  const [draftCmd, setDraftCmd] = useState("");
  const [expandedConstraints, setExpandedConstraints] = useState<Record<string, boolean>>({});

  const riskLabelMap: Record<RiskLevel, string> = {
    locked: t.projects.filterLocked,
    caution: t.projects.filterCaution,
    safe: t.projects.filterSafe,
  };

  const counts = useMemo(() => {
    return projects.reduce(
      (acc, p) => {
        acc[p.risk] += 1;
        return acc;
      },
      { locked: 0, caution: 0, safe: 0 } as Record<RiskLevel, number>,
    );
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...projects]
      .filter((p) => {
        if (riskFilter !== "all" && p.risk !== riskFilter) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.path.toLowerCase().includes(q) ||
          p.workspace_root.toLowerCase().includes(q) ||
          p.stack.some((s) => s.toLowerCase().includes(q)) ||
          p.constraints.some((c) => c.toLowerCase().includes(q)) ||
          (p.smoke_cmd?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        const diff = RISK_STYLE[a.risk].order - RISK_STYLE[b.risk].order;
        if (diff !== 0) return diff;
        return a.name.localeCompare(b.name);
      });
  }, [projects, riskFilter, searchQuery]);

  const startEditCmd = (project: WorkspaceProject) => {
    const current = customSmokeCmds[project.id] ?? project.smoke_cmd ?? "";
    setDraftCmd(current);
    setEditingCmdId(project.id);
  };

  const commitEditCmd = (projectId: string) => {
    setCustomSmokeCmds((prev) => ({
      ...prev,
      [projectId]: draftCmd.trim(),
    }));
    setEditingCmdId(null);
  };

  const resetCustomCmd = (projectId: string) => {
    setCustomSmokeCmds((prev) => {
      const next = { ...prev };
      delete next[projectId];
      return next;
    });
    if (editingCmdId === projectId) {
      setEditingCmdId(null);
    }
  };

  const toggleExpandConstraints = (projectId: string) => {
    setExpandedConstraints((prev) => ({
      ...prev,
      [projectId]: !prev[projectId],
    }));
  };

  return (
    <div className="space-y-4">
      {/* Frosted Read-Only Notice Banner */}
      <div className="fluent-surface flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#0067c0]/25 bg-[#0067c0]/10 text-[#0067c0] dark:border-[#4cc2ff]/35 dark:bg-[#4cc2ff]/15 dark:text-[#4cc2ff]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <p className="text-xs leading-relaxed text-slate-900 dark:text-neutral-100">
            {t.projects.readonlyBanner}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-emerald-600/25 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-300">
          {isZh ? "零侵入保护" : "Zero-Mutation Guard"}
        </span>
      </div>

      {/* WinUI 3 Filter Pills & Count Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-0.5">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: `${t.projects.filterAll} · ${projects.length}` },
              {
                id: "locked",
                label: `${t.projects.filterLocked} · ${counts.locked}`,
                dot: "bg-rose-600 dark:bg-rose-400",
              },
              {
                id: "caution",
                label: `${t.projects.filterCaution} · ${counts.caution}`,
                dot: "bg-amber-600 dark:bg-amber-400",
              },
              {
                id: "safe",
                label: `${t.projects.filterSafe} · ${counts.safe}`,
                dot: "bg-emerald-600 dark:bg-emerald-400",
              },
            ] as { id: RiskFilter; label: string; dot?: string }[]
          ).map((tab) => {
            const active = riskFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRiskFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs ${
                  active ? "glass-pill-active" : "glass-pill"
                }`}
              >
                {tab.dot && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      active ? "bg-white dark:bg-[#08121b]" : tab.dot
                    }`}
                  />
                )}
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-neutral-300/85">
          <Layers className="h-3.5 w-3.5 text-[#0067c0] dark:text-[#4cc2ff]" />
          <span>
            {isZh ? (
              <>
                显示{" "}
                <strong className="font-semibold text-slate-900 dark:text-neutral-100">
                  {filteredProjects.length}
                </strong>{" "}
                / {projects.length} 个工作区项目
              </>
            ) : (
              <>
                Showing{" "}
                <strong className="font-semibold text-slate-900 dark:text-neutral-100">
                  {filteredProjects.length}
                </strong>{" "}
                / {projects.length} projects
              </>
            )}
          </span>
        </div>
      </div>

      {/* Project Cards Grid */}
      {filteredProjects.length === 0 ? (
        <div className="fluent-surface flex flex-col items-center justify-center rounded-xl px-6 py-14 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-slate-900/[0.08] bg-slate-900/[0.04] text-slate-500 dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-neutral-300">
            <FolderOpen className="h-5 w-5" />
          </div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
            {projects.length === 0
              ? t.projects.emptyTitle
              : isZh
                ? "未匹配到工作区项目"
                : t.common.noData}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-600 dark:text-neutral-300/85">
            {projects.length === 0
              ? t.projects.emptyDesc
              : isZh
                ? "尝试清空顶部搜索关键词或切换风险等级筛选条件。"
                : "Try clearing the search query or switching the risk filter."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
          {filteredProjects.map((project) => {
            const riskStyle = RISK_STYLE[project.risk];
            const isBusy = busyIds.has(project.id);
            const hasOverride = project.id in customSmokeCmds;
            const effectiveSmokeCmd = (
              hasOverride ? customSmokeCmds[project.id] : (project.smoke_cmd ?? "")
            ).trim();
            const isEditing = editingCmdId === project.id;
            const isExpanded = Boolean(expandedConstraints[project.id]);
            const hasExtraConstraints = project.constraints.length > 2;
            const visibleConstraints = isExpanded
              ? project.constraints
              : project.constraints.slice(0, 2);

            return (
              <div
                key={project.id}
                className="fluent-card flex flex-col justify-between rounded-xl p-4"
              >
                <div className="space-y-3">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-[15px] font-semibold text-slate-900 dark:text-neutral-100">
                          {project.name}
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${riskStyle.badgeClass}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${riskStyle.dotClass}`} />
                          {riskLabelMap[project.risk]}
                        </span>
                      </div>
                      <p
                        className="mt-0.5 truncate font-mono text-[11px] text-slate-500 dark:text-neutral-400"
                        title={project.path}
                      >
                        {project.path}
                      </p>
                    </div>

                    {/* Lockfile & Git Badges */}
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        title={
                          project.has_lockfile
                            ? isZh
                              ? "检测到 Lockfile，内部依赖已锁定"
                              : "Lockfile detected — internal dependencies are pinned"
                            : isZh
                              ? "未检测到标准 Lockfile"
                              : "No standard lockfile detected"
                        }
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          project.has_lockfile
                            ? "border-emerald-600/25 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-300"
                            : "border-slate-900/[0.08] bg-slate-900/[0.04] text-slate-500 dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-neutral-400"
                        }`}
                      >
                        <Lock className="h-3 w-3" />
                        {project.has_lockfile ? t.projects.lockfile : t.projects.noLockfile}
                      </span>
                      <span
                        title={
                          project.is_git_repo
                            ? isZh
                              ? "Git 版本受控仓库"
                              : "Git version-controlled repository"
                            : isZh
                              ? "非 Git 仓库"
                              : "Non-Git local folder"
                        }
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          project.is_git_repo
                            ? "border-[#0067c0]/25 bg-[#0067c0]/10 text-[#0067c0] dark:border-[#4cc2ff]/30 dark:bg-[#4cc2ff]/15 dark:text-[#4cc2ff]"
                            : "border-slate-900/[0.08] bg-slate-900/[0.04] text-slate-500 dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-neutral-400"
                        }`}
                      >
                        {project.is_git_repo ? (
                          <GitBranch className="h-3 w-3" />
                        ) : (
                          <FolderGit2 className="h-3 w-3" />
                        )}
                        {project.is_git_repo ? "Git" : isZh ? "本地" : "Local"}
                      </span>
                    </div>
                  </div>

                  {/* Stack Badges */}
                  {project.stack.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {project.stack.map((tech) => (
                        <span
                          key={tech}
                          className="rounded-md border border-slate-900/[0.08] bg-slate-900/[0.04] px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-white/[0.12] dark:bg-white/[0.07] dark:text-neutral-100"
                        >
                          {tech}
                        </span>
                      ))}
                      {project.linked_runtime_ids.length > 0 && (
                        <span className="ml-auto text-[11px] text-slate-500 dark:text-neutral-400">
                          {isZh
                            ? `关联组件 ${project.linked_runtime_ids.length}`
                            : `${project.linked_runtime_ids.length} linked runtimes`}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Concise / Expandable Redline Constraints */}
                  <div className="glass-well rounded-lg px-3 py-2.5">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-neutral-200">
                        {project.risk === "locked" ? (
                          <ShieldAlert className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                        )}
                        <span>{t.projects.redlines}</span>
                      </div>
                      {hasExtraConstraints && (
                        <button
                          type="button"
                          onClick={() => toggleExpandConstraints(project.id)}
                          className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#0067c0] transition hover:underline dark:text-[#4cc2ff]"
                        >
                          {isExpanded ? (
                            <>
                              {isZh ? "收起" : "Collapse"}
                              <ChevronUp className="h-3 w-3" />
                            </>
                          ) : (
                            <>
                              {isZh
                                ? `展开全部 (${project.constraints.length})`
                                : `Show all (${project.constraints.length})`}
                              <ChevronDown className="h-3 w-3" />
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    {visibleConstraints.length > 0 ? (
                      <ul className="space-y-1 text-xs text-slate-700 dark:text-neutral-200">
                        {visibleConstraints.map((constraint, idx) => (
                          <li key={idx} className="flex items-start gap-2 leading-relaxed">
                            <span
                              className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${riskStyle.dotClass}`}
                            />
                            <span>{constraint}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-slate-600 dark:text-neutral-300/85">
                        {isZh
                          ? "未检测到特殊原生/混合编译红线，仍遵循只读锁定原则。"
                          : "No special native/hybrid build redlines detected; read-only guard remains active."}
                      </p>
                    )}
                  </div>

                  {/* Editable Smoke Command */}
                  <div className="glass-well rounded-lg px-3 py-2.5">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-neutral-300/85">
                        <Terminal className="h-3.5 w-3.5 text-[#0067c0] dark:text-[#4cc2ff]" />
                        <span>{t.projects.smokeLabel}</span>
                        {hasOverride && (
                          <span className="rounded border border-[#0067c0]/25 bg-[#0067c0]/10 px-1.5 py-0.5 text-[10px] text-[#0067c0] dark:border-[#4cc2ff]/35 dark:bg-[#4cc2ff]/15 dark:text-[#4cc2ff]">
                            {isZh ? "已编辑" : "Edited"}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        {hasOverride && (
                          <button
                            type="button"
                            onClick={() => resetCustomCmd(project.id)}
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-slate-600 transition hover:bg-slate-900/[0.06] hover:text-slate-900 dark:text-neutral-300/85 dark:hover:bg-white/[0.1] dark:hover:text-neutral-100"
                            title={isZh ? "恢复默认冒烟命令" : "Reset to default smoke command"}
                          >
                            <RotateCcw className="h-3 w-3" />
                            {isZh ? "恢复" : "Reset"}
                          </button>
                        )}
                        {!isEditing ? (
                          <button
                            type="button"
                            onClick={() => startEditCmd(project)}
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-slate-600 transition hover:bg-slate-900/[0.06] hover:text-[#0067c0] dark:text-neutral-300/85 dark:hover:bg-white/[0.1] dark:hover:text-[#4cc2ff]"
                          >
                            <Edit3 className="h-3 w-3" />
                            {isZh ? "编辑" : "Edit"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => commitEditCmd(project.id)}
                            className="inline-flex items-center gap-1 rounded border border-[#0067c0]/35 bg-[#0067c0]/12 px-2 py-0.5 text-[11px] font-medium text-[#0067c0] transition hover:bg-[#0067c0]/20 dark:border-[#4cc2ff]/45 dark:bg-[#4cc2ff]/20 dark:text-[#4cc2ff] dark:hover:bg-[#4cc2ff]/30"
                          >
                            <Check className="h-3 w-3" />
                            {isZh ? "应用" : "Apply"}
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditing ? (
                      <input
                        type="text"
                        value={draftCmd}
                        onChange={(e) => setDraftCmd(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitEditCmd(project.id);
                          if (e.key === "Escape") setEditingCmdId(null);
                        }}
                        placeholder={
                          isZh
                            ? "例如：cargo check 或 npm run build -- --dry-run"
                            : "e.g. cargo check or npm run build -- --dry-run"
                        }
                        className="glass-input w-full rounded-md px-2.5 py-1.5 font-mono text-xs"
                        autoFocus
                      />
                    ) : effectiveSmokeCmd ? (
                      <code className="block overflow-x-auto whitespace-nowrap font-mono text-xs text-slate-800 dark:text-neutral-100">
                        <span className="text-[#0067c0] dark:text-[#4cc2ff]">$</span>{" "}
                        {effectiveSmokeCmd}
                      </code>
                    ) : (
                      <span className="text-xs text-slate-500 dark:text-neutral-400">
                        {isZh
                          ? "未配置默认命令，可点击「编辑」临时输入只读冒烟命令。"
                          : "No default smoke command configured. Click Edit to enter a temporary command."}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-900/[0.08] pt-3 dark:border-white/[0.1]">
                  <button
                    type="button"
                    disabled={isBusy || !effectiveSmokeCmd}
                    onClick={() => {
                      if (!effectiveSmokeCmd) return;
                      onRunSmoke({
                        ...project,
                        smoke_cmd: effectiveSmokeCmd,
                      });
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-45 ${
                      effectiveSmokeCmd ? "glass-btn-accent" : "glass-btn"
                    }`}
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5 fill-current" />
                    )}
                    {isBusy ? t.projects.runningSmoke : t.projects.runSmoke}
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onHandoffProjectInternal(project)}
                    className="glass-btn inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Bot className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
                    <span>{t.projects.internalEntry}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default ProjectsPanel;
