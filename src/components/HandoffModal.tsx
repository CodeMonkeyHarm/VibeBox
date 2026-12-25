import { useEffect, useState } from "react";
import {
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Info,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { useI18n } from "../i18n";
import type { HandoffResult } from "../types";

export interface HandoffModalProps {
  result: HandoffResult | null;
  loading: boolean;
  onClose: () => void;
}

export function HandoffModal({ result, loading, onClose }: HandoffModalProps) {
  const { lang, t } = useI18n();
  const isZh = lang === "zh-CN";
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedConvId, setCopiedConvId] = useState(false);

  useEffect(() => {
    setCopiedPrompt(false);
    setCopiedConvId(false);
  }, [result]);

  useEffect(() => {
    if (!loading && !result) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [loading, result, onClose]);

  if (!loading && !result) {
    return null;
  }

  const modeLabels: Record<string, string> = {
    antigravity: t.settings.modeAntigravity,
    clipboard: t.settings.modeClipboard,
    codex_cli: t.settings.modeCodex,
  };

  const handleCopyPrompt = async () => {
    if (!result?.prompt) return;
    try {
      await navigator.clipboard.writeText(result.prompt);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2200);
    } catch {
      // Clipboard API fallback ignored if blocked
    }
  };

  const handleCopyConvId = async () => {
    if (!result?.conversation_id) return;
    try {
      await navigator.clipboard.writeText(result.conversation_id);
      setCopiedConvId(true);
      window.setTimeout(() => setCopiedConvId(false), 1800);
    } catch {
      // ignore
    }
  };

  const modeLabel = result ? (modeLabels[result.mode] ?? result.mode) : "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-sm dark:bg-black/60"
      onClick={() => {
        if (!loading) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.handoffModal.title}
        onClick={(e) => e.stopPropagation()}
        className="fluent-surface flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl"
      >
        {/* ContentDialog Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-900/[0.08] px-5 py-4 dark:border-white/[0.1]">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#0067c0]/25 bg-[#0067c0]/10 text-[#0067c0] dark:border-[#4cc2ff]/35 dark:bg-[#4cc2ff]/15 dark:text-[#4cc2ff]">
              <Bot className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                  {t.handoffModal.title}
                </h2>
                {result && (
                  <span className="rounded-full border border-[#0067c0]/25 bg-[#0067c0]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#0067c0] dark:border-white/[0.14] dark:bg-white/[0.08] dark:text-[#4cc2ff]">
                    {modeLabel}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] text-slate-600 dark:text-neutral-300/85">
                {isZh
                  ? "已自动汇编版本差异、项目红线约束、备份提示与只读冒烟命令"
                  : "Assembled version diffs, project redlines, backup hints, and read-only smoke checks"}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            aria-label={t.common.close}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-900/[0.06] hover:text-slate-900 disabled:opacity-40 dark:text-neutral-300/85 dark:hover:bg-white/[0.1] dark:hover:text-neutral-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ContentDialog Body */}
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#0067c0]/25 bg-[#0067c0]/10 text-[#0067c0] dark:border-[#4cc2ff]/35 dark:bg-[#4cc2ff]/15 dark:text-[#4cc2ff]">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
            <p className="text-sm font-medium text-slate-900 dark:text-neutral-100">
              {t.handoffModal.generating}
            </p>
            <p className="text-xs text-slate-600 dark:text-neutral-300/85">
              {isZh
                ? "正在聚合受影响工作区红线、版本信息与回滚策略，请稍候。"
                : "Aggregating affected workspace redlines, versions, and rollback steps..."}
            </p>
          </div>
        ) : (
          result && (
            <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-hidden p-5">
              {/* Dispatch Status Banner */}
              {result.dispatched && result.conversation_id ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-600/25 bg-emerald-500/12 px-4 py-3 dark:border-emerald-400/30">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" />
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-semibold text-slate-900 dark:text-neutral-100">
                        {t.handoffModal.dispatchedOk}
                      </p>
                      <p className="text-xs text-emerald-800 dark:text-emerald-200">
                        {result.message}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyConvId}
                    title={isZh ? "点击复制会话 ID" : "Click to copy Conversation ID"}
                    className="glass-well inline-flex items-center gap-1.5 rounded-lg border-emerald-600/30 px-2.5 py-1 font-mono text-[11px] font-medium text-emerald-700 transition hover:bg-emerald-500/15 dark:border-emerald-400/35 dark:text-emerald-300"
                  >
                    <Sparkles className="h-3 w-3 text-emerald-600 dark:text-emerald-300" />
                    <span>
                      {t.handoffModal.convId}: {result.conversation_id}
                    </span>
                    {copiedConvId ? (
                      <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-300" />
                    ) : (
                      <Copy className="h-3 w-3 opacity-80" />
                    )}
                  </button>
                </div>
              ) : (
                <div
                  className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 ${
                    result.dispatched
                      ? "border-emerald-600/25 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/30 dark:text-emerald-200"
                      : "border-[#0067c0]/25 bg-[#0067c0]/[0.08] text-slate-700 dark:border-[#4cc2ff]/30 dark:bg-[#4cc2ff]/12 dark:text-neutral-200"
                  }`}
                >
                  {result.dispatched ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" />
                  ) : (
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0067c0] dark:text-[#4cc2ff]" />
                  )}
                  <div className="min-w-0 space-y-0.5 text-xs">
                    <p className="font-semibold text-slate-900 dark:text-neutral-100">
                      {result.dispatched
                        ? t.handoffModal.dispatchedOk
                        : t.handoffModal.dispatchedClipboard}
                    </p>
                    <p className="leading-relaxed text-slate-600 dark:text-neutral-300/85">
                      {result.message}
                    </p>
                  </div>
                </div>
              )}

              {/* Formatted Markdown Prompt Container */}
              <div className="glass-well flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl">
                <div className="flex items-center justify-between border-b border-slate-900/[0.08] bg-slate-900/[0.03] px-3.5 py-2 text-[11px] text-slate-500 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-neutral-400">
                  <span className="font-medium text-slate-900 dark:text-neutral-100">
                    {isZh ? "完整 Markdown 任务单内容" : "Structured Markdown Handoff Prompt"}
                  </span>
                  <span className="font-mono">
                    {result.prompt.length} {isZh ? "字符" : "chars"}
                  </span>
                </div>
                <pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-xs leading-relaxed text-slate-800 dark:text-neutral-100">
                  {result.prompt}
                </pre>
              </div>
            </div>
          )
        )}

        {/* ContentDialog Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-900/[0.08] bg-slate-900/[0.03] px-5 py-3.5 dark:border-white/[0.1] dark:bg-black/35">
          <span className="text-[11px] text-slate-500 dark:text-neutral-400">
            {isZh ? (
              <>
                按{" "}
                <kbd className="glass-well rounded px-1.5 py-0.5 font-mono text-slate-700 dark:text-neutral-100">
                  Esc
                </kbd>{" "}
                可快速关闭
              </>
            ) : (
              <>
                Press{" "}
                <kbd className="glass-well rounded px-1.5 py-0.5 font-mono text-slate-700 dark:text-neutral-100">
                  Esc
                </kbd>{" "}
                to close
              </>
            )}
          </span>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={onClose}
              className="glass-btn rounded-lg px-4 py-2 text-xs font-medium disabled:opacity-40"
            >
              {t.common.close}
            </button>

            {result && (
              <button
                type="button"
                onClick={handleCopyPrompt}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs transition ${
                  copiedPrompt
                    ? "border border-emerald-600/25 bg-emerald-500/12 font-semibold text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-300"
                    : "glass-btn-accent"
                }`}
              >
                {copiedPrompt ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    {t.common.copied}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    {t.handoffModal.copyPrompt}
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default HandoffModal;
