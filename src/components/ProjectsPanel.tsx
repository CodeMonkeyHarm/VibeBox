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
import type { RiskLevel, WorkspaceProject } from "../types";

export interface ProjectsPanelProps {
  projects: WorkspaceProject[];
  searchQuery: string;
  busyIds: Set<string>;
  onRunSmoke: (project: WorkspaceProject) => void;
  onHandoffProjectInternal: (project: WorkspaceProject) => void;
}

type RiskFilter = "all" | RiskLevel;

const RISK_META: Record<
  RiskLevel,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
    dotClass: string;
    order: number;
  }
> = {
  locked: {
    label: "高危混合编译",
    shortLabel: "高危",
    badgeClass: "bg-rose-500/12 text-rose-300 border-rose-400/25",
    dotClass: "bg-rose-400",
    order: 0,
  },
  caution: {
    label: "中危耦合",
    shortLabel: "中危",
    badgeClass: "bg-amber-500/12 text-amber-300 border-amber-400/25",
    dotClass: "bg-amber-400",
    order: 1,
  },
  safe: {
    label: "稳健",
    shortLabel: "稳健",
    badgeClass: "bg-emerald-500/12 text-emerald-300 border-emerald-400/25",
    dotClass: "bg-emerald-400",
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
  const [riskFilter, setRiskFilter] = useState<RiskFilter>("all");
  const [editingCmdId, setEditingCmdId] = useState<string | null>(null);
  const [customSmokeCmds, setCustomSmokeCmds] = useState<Record<string, string>>({});
  const [draftCmd, setDraftCmd] = useState("");
  const [expandedConstraints, setExpandedConstraints] = useState<Record<string, boolean>>({});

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
        const diff = RISK_META[a.risk].order - RISK_META[b.risk].order;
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
      {/* Subtle Frosted Top Read-Only Notice Banner */}
      <div className="fluent-surface flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#4cc2ff]/30 bg-[#4cc2ff]/12 text-[#4cc2ff]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <p className="text-xs leading-relaxed text-neutral-200">
            <span className="font-semibold text-neutral-100">只读护航原则：</span>
            默认不改动任何项目内部锁定依赖，仅用于暴露宿主机更新影响面与按需执行只读冒烟体检。
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
          零侵入保护
        </span>
      </div>

      {/* WinUI 3 Filter Pills & Count Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-0.5">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: `全部项目 · ${projects.length}` },
              { id: "locked", label: `高危混合编译 · ${counts.locked}`, dot: "bg-rose-400" },
              { id: "caution", label: `中危耦合 · ${counts.caution}`, dot: "bg-amber-400" },
              { id: "safe", label: `稳健 · ${counts.safe}`, dot: "bg-emerald-400" },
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
                      active ? "bg-[#0b141c]" : tab.dot
                    }`}
                  />
                )}
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 text-xs text-neutral-400">
          <Layers className="h-3.5 w-3.5 text-[#4cc2ff]" />
          <span>
            显示 <strong className="font-medium text-neutral-100">{filteredProjects.length}</strong>{" "}
            / {projects.length} 个工作区项目
          </span>
        </div>
      </div>

      {/* Project Cards Grid */}
      {filteredProjects.length === 0 ? (
        <div className="fluent-surface flex flex-col items-center justify-center rounded-xl px-6 py-14 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.05] text-neutral-400">
            <FolderOpen className="h-5 w-5" />
          </div>
          <h3 className="text-sm font-semibold text-neutral-100">未匹配到工作区项目</h3>
          <p className="mt-1 max-w-md text-xs text-neutral-400">
            {projects.length === 0
              ? "尚未扫描到任何工作区项目，请检查「设置」中的工作区只读目录配置并重新扫描。"
              : "尝试清空顶部搜索关键词或切换风险等级筛选条件。"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
          {filteredProjects.map((project) => {
            const riskMeta = RISK_META[project.risk];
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
                        <h3 className="truncate text-[15px] font-semibold text-neutral-100">
                          {project.name}
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${riskMeta.badgeClass}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${riskMeta.dotClass}`} />
                          {riskMeta.label}
                        </span>
                      </div>
                      <p
                        className="mt-0.5 truncate font-mono text-[11px] text-neutral-400"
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
                            ? "检测到 Lockfile，内部依赖已锁定"
                            : "未检测到标准 Lockfile"
                        }
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          project.has_lockfile
                            ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-300"
                            : "border-white/[0.08] bg-white/[0.04] text-neutral-400"
                        }`}
                      >
                        <Lock className="h-3 w-3" />
                        {project.has_lockfile ? "锁定" : "无锁"}
                      </span>
                      <span
                        title={project.is_git_repo ? "Git 版本受控仓库" : "非 Git 仓库"}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          project.is_git_repo
                            ? "border-[#4cc2ff]/25 bg-[#4cc2ff]/10 text-[#7cd4ff]"
                            : "border-white/[0.08] bg-white/[0.04] text-neutral-400"
                        }`}
                      >
                        {project.is_git_repo ? (
                          <GitBranch className="h-3 w-3" />
                        ) : (
                          <FolderGit2 className="h-3 w-3" />
                        )}
                        {project.is_git_repo ? "Git" : "本地"}
                      </span>
                    </div>
                  </div>

                  {/* Stack Badges */}
                  {project.stack.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {project.stack.map((tech) => (
                        <span
                          key={tech}
                          className="rounded-md border border-white/[0.08] bg-white/[0.05] px-2 py-0.5 text-[11px] font-medium text-neutral-200"
                        >
                          {tech}
                        </span>
                      ))}
                      {project.linked_runtime_ids.length > 0 && (
                        <span className="ml-auto text-[11px] text-neutral-500">
                          关联组件 {project.linked_runtime_ids.length}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Concise / Expandable Redline Constraints */}
                  <div className="rounded-lg border border-white/[0.07] bg-black/25 px-3 py-2.5">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-300">
                        {project.risk === "locked" ? (
                          <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                        )}
                        <span>红线约束</span>
                      </div>
                      {hasExtraConstraints && (
                        <button
                          type="button"
                          onClick={() => toggleExpandConstraints(project.id)}
                          className="inline-flex items-center gap-0.5 text-[11px] text-[#4cc2ff] transition hover:text-[#7cd4ff]"
                        >
                          {isExpanded ? (
                            <>
                              收起
                              <ChevronUp className="h-3 w-3" />
                            </>
                          ) : (
                            <>
                              展开全部 ({project.constraints.length})
                              <ChevronDown className="h-3 w-3" />
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    {visibleConstraints.length > 0 ? (
                      <ul className="space-y-1 text-xs text-neutral-300">
                        {visibleConstraints.map((constraint, idx) => (
                          <li key={idx} className="flex items-start gap-2 leading-relaxed">
                            <span
                              className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${riskMeta.dotClass}`}
                            />
                            <span>{constraint}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-neutral-400">
                        未检测到特殊原生/混合编译红线，仍遵循只读锁定原则。
                      </p>
                    )}
                  </div>

                  {/* Editable Smoke Command */}
                  <div className="rounded-lg border border-white/[0.07] bg-black/30 px-3 py-2.5">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-400">
                        <Terminal className="h-3.5 w-3.5 text-[#4cc2ff]" />
                        <span>只读冒烟命令</span>
                        {hasOverride && (
                          <span className="rounded border border-[#4cc2ff]/30 bg-[#4cc2ff]/12 px-1.5 py-0.5 text-[10px] text-[#7cd4ff]">
                            已编辑
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        {hasOverride && (
                          <button
                            type="button"
                            onClick={() => resetCustomCmd(project.id)}
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-neutral-400 transition hover:bg-white/[0.08] hover:text-neutral-100"
                            title="恢复默认冒烟命令"
                          >
                            <RotateCcw className="h-3 w-3" />
                            恢复
                          </button>
                        )}
                        {!isEditing ? (
                          <button
                            type="button"
                            onClick={() => startEditCmd(project)}
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-neutral-400 transition hover:bg-white/[0.08] hover:text-[#4cc2ff]"
                          >
                            <Edit3 className="h-3 w-3" />
                            编辑
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => commitEditCmd(project.id)}
                            className="inline-flex items-center gap-1 rounded border border-[#4cc2ff]/40 bg-[#4cc2ff]/15 px-2 py-0.5 text-[11px] font-medium text-[#7cd4ff] transition hover:bg-[#4cc2ff]/25"
                          >
                            <Check className="h-3 w-3" />
                            应用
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
                        placeholder="例如：cargo check 或 npm run build -- --dry-run"
                        className="w-full rounded-md border border-[#4cc2ff]/50 bg-black/45 px-2.5 py-1.5 font-mono text-xs text-neutral-100 placeholder-neutral-500 focus:border-[#4cc2ff] focus:outline-none"
                        autoFocus
                      />
                    ) : effectiveSmokeCmd ? (
                      <code className="block overflow-x-auto whitespace-nowrap font-mono text-xs text-neutral-200">
                        <span className="text-[#4cc2ff]">$</span> {effectiveSmokeCmd}
                      </code>
                    ) : (
                      <span className="text-xs text-neutral-500">
                        未配置默认命令，可点击「编辑」临时输入只读冒烟命令。
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.07] pt-3">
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
                    {isBusy ? "体检运行中..." : "只读冒烟体检"}
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onHandoffProjectInternal(project)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-400 transition hover:bg-white/[0.06] hover:text-neutral-100 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Bot className="h-3.5 w-3.5 text-amber-300/90" />
                    <span>独立入口：AI 评估内部依赖</span>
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
