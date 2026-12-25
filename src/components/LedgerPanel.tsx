import { useMemo, useState } from "react";
import {
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  FlaskConical,
  RefreshCw,
  RotateCcw,
  Terminal,
  Wrench,
  XCircle,
} from "lucide-react";
import type { LedgerEntry } from "../types";

export interface LedgerPanelProps {
  entries: LedgerEntry[];
  onRefresh: () => void;
}

type ActionFilter = "all" | "direct_update" | "smoke_test" | "ai_handoff";

function getActionMeta(action: string): {
  label: string;
  badgeClass: string;
  icon: typeof Wrench;
} {
  switch (action) {
    case "direct_update":
      return {
        label: "直接更新",
        badgeClass: "border-[#4cc2ff]/30 bg-[#4cc2ff]/12 text-[#7cd4ff]",
        icon: Wrench,
      };
    case "smoke_test":
      return {
        label: "冒烟体检",
        badgeClass: "border-emerald-400/25 bg-emerald-500/12 text-emerald-300",
        icon: FlaskConical,
      };
    case "ai_handoff":
      return {
        label: "AI 派单",
        badgeClass: "border-violet-400/25 bg-violet-500/12 text-violet-300",
        icon: Bot,
      };
    default:
      return {
        label: action,
        badgeClass: "border-white/[0.1] bg-white/[0.06] text-neutral-300",
        icon: Terminal,
      };
  }
}

function formatTimestamp(ts: string): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  return d.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function LedgerPanel({ entries, onRefresh }: LedgerPanelProps) {
  const [filter, setFilter] = useState<ActionFilter>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const stats = useMemo(() => {
    let success = 0;
    let failed = 0;
    for (const e of entries) {
      if (e.success) success += 1;
      else failed += 1;
    }
    return { total: entries.length, success, failed };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const list =
      filter === "all" ? entries : entries.filter((entry) => entry.action === filter);
    return [...list].sort((a, b) => {
      const ta = new Date(a.timestamp).getTime() || 0;
      const tb = new Date(b.timestamp).getTime() || 0;
      return tb - ta;
    });
  }, [entries, filter]);

  const handleCopyRollback = async (entry: LedgerEntry) => {
    if (!entry.rollback_cmd) return;
    try {
      await navigator.clipboard.writeText(entry.rollback_cmd);
      setCopiedId(entry.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === entry.id ? null : prev));
      }, 2000);
    } catch {
      // Clipboard API fallback ignored if blocked
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Filter Pills & Refresh Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-0.5">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: `全部记录 · ${entries.length}` },
              { id: "direct_update", label: "直接更新" },
              { id: "smoke_test", label: "冒烟体检" },
              { id: "ai_handoff", label: "AI 派单" },
            ] as { id: ActionFilter; label: string }[]
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs ${
                  active ? "glass-pill-active" : "glass-pill"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 text-xs sm:flex">
            <span className="text-emerald-300">成功 {stats.success}</span>
            <span className="text-neutral-600">·</span>
            <span className="text-rose-300">失败 {stats.failed}</span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="glass-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#4cc2ff]" />
            刷新台账
          </button>
        </div>
      </div>

      {/* Timeline List */}
      {filteredEntries.length === 0 ? (
        <div className="fluent-surface flex flex-col items-center justify-center rounded-xl px-6 py-14 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.05] text-neutral-400">
            <ClipboardList className="h-5 w-5" />
          </div>
          <h3 className="text-sm font-semibold text-neutral-100">暂无变更与体检台账记录</h3>
          <p className="mt-1 max-w-md text-xs text-neutral-400">
            当您执行直接更新、运行只读冒烟体检或发起 AI Agent
            派单时，每一步变更详情与可复现的回滚命令都将自动归档于此。
          </p>
        </div>
      ) : (
        <div className="relative space-y-3 pl-0.5 sm:pl-2">
          {/* Vertical Timeline Spine */}
          <div className="pointer-events-none absolute bottom-4 left-[13px] top-4 hidden w-px bg-white/[0.09] sm:block" />

          {filteredEntries.map((entry) => {
            const actionMeta = getActionMeta(entry.action);
            const ActionIcon = actionMeta.icon;
            const hasVersions = Boolean(entry.from_version || entry.to_version);
            const isCopied = copiedId === entry.id;

            return (
              <div key={entry.id} className="relative flex gap-3 sm:pl-7">
                {/* Timeline Status Dot */}
                <span
                  className={`absolute left-[9px] top-5 hidden h-2.5 w-2.5 rounded-full ring-4 ring-neutral-900/80 sm:block ${
                    entry.success ? "bg-emerald-400" : "bg-rose-400"
                  }`}
                />

                <div className="fluent-card w-full rounded-xl p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${actionMeta.badgeClass}`}
                      >
                        <ActionIcon className="h-3 w-3" />
                        {actionMeta.label}
                      </span>

                      <span className="text-sm font-semibold text-neutral-100">
                        {entry.target_name}
                      </span>

                      {hasVersions && (
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-black/25 px-2 py-0.5 font-mono text-[11px] text-neutral-300">
                          <span>{entry.from_version || "—"}</span>
                          <ArrowRight className="h-3 w-3 text-[#4cc2ff]" />
                          <span className="text-[#7cd4ff]">{entry.to_version || "—"}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          entry.success
                            ? "border-emerald-400/25 bg-emerald-500/12 text-emerald-300"
                            : "border-rose-400/25 bg-rose-500/12 text-rose-300"
                        }`}
                      >
                        {entry.success ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <XCircle className="h-3 w-3" />
                        )}
                        {entry.success ? "成功" : "失败"}
                      </span>

                      <span className="font-mono text-[11px] text-neutral-400">
                        {formatTimestamp(entry.timestamp)}
                      </span>
                    </div>
                  </div>

                  {/* Summary */}
                  <p className="mt-2 text-xs leading-relaxed text-neutral-300">{entry.summary}</p>

                  {/* Rollback Command Box */}
                  {entry.rollback_cmd && (
                    <div className="mt-3 flex flex-col gap-2 rounded-lg border border-amber-400/20 bg-black/30 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <RotateCcw className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                        <code className="overflow-x-auto whitespace-nowrap font-mono text-xs text-amber-200/95">
                          {entry.rollback_cmd}
                        </code>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopyRollback(entry)}
                        className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium transition ${
                          isCopied
                            ? "border border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                            : "glass-pill"
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3 w-3" />
                            已复制回滚
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            复制回滚命令
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default LedgerPanel;
