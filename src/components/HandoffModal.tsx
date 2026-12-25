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
import type { HandoffResult } from "../types";

export interface HandoffModalProps {
  result: HandoffResult | null;
  loading: boolean;
  onClose: () => void;
}

const MODE_LABELS: Record<string, string> = {
  antigravity: "Antigravity 原生直连",
  clipboard: "通用 Prompt 剪贴板",
  codex_cli: "Codex CLI",
};

export function HandoffModal({ result, loading, onClose }: HandoffModalProps) {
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

  const modeLabel = result ? (MODE_LABELS[result.mode] ?? result.mode) : "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={() => {
        if (!loading) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI Agent 派单任务单"
        onClick={(e) => e.stopPropagation()}
        className="fluent-surface flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl"
      >
        {/* ContentDialog Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#4cc2ff]/30 bg-[#4cc2ff]/12 text-[#4cc2ff]">
              <Bot className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-neutral-100">AI Agent 结构化任务单</h2>
                {result && (
                  <span className="rounded-full border border-white/[0.1] bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-[#7cd4ff]">
                    {modeLabel}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] text-neutral-400">
                已自动汇编版本差异、项目红线约束、备份提示与只读冒烟命令
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            aria-label="关闭窗口"
            className="rounded-lg p-1.5 text-neutral-400 transition hover:bg-white/[0.08] hover:text-neutral-100 disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ContentDialog Body */}
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#4cc2ff]/30 bg-[#4cc2ff]/12 text-[#4cc2ff]">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
            <p className="text-sm font-medium text-neutral-100">
              正在编排结构化 AI 任务单并尝试派发...
            </p>
            <p className="text-xs text-neutral-400">
              正在聚合受影响工作区红线、版本信息与回滚策略，请稍候。
            </p>
          </div>
        ) : (
          result && (
            <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-hidden p-5">
              {/* Dispatch Status Banner */}
              {result.dispatched && result.conversation_id ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-semibold text-emerald-200">
                        已成功直连派发至 Antigravity 会话
                      </p>
                      <p className="text-xs text-emerald-100/80">{result.message}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyConvId}
                    title="点击复制 Conversation ID"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-black/30 px-2.5 py-1 font-mono text-[11px] font-medium text-emerald-200 transition hover:bg-black/45"
                  >
                    <Sparkles className="h-3 w-3 text-emerald-400" />
                    <span>ID: {result.conversation_id}</span>
                    {copiedConvId ? (
                      <Check className="h-3 w-3 text-emerald-300" />
                    ) : (
                      <Copy className="h-3 w-3 opacity-75" />
                    )}
                  </button>
                </div>
              ) : (
                <div
                  className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 ${
                    result.dispatched
                      ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-200"
                      : "border-[#4cc2ff]/25 bg-[#4cc2ff]/10 text-neutral-100"
                  }`}
                >
                  {result.dispatched ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#4cc2ff]" />
                  )}
                  <div className="min-w-0 space-y-0.5 text-xs">
                    <p className="font-semibold">
                      {result.dispatched ? "任务单已派发" : "任务单已就绪（请手动复制使用）"}
                    </p>
                    <p className="leading-relaxed text-neutral-300">{result.message}</p>
                  </div>
                </div>
              )}

              {/* Formatted Markdown Prompt Container */}
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-black/35">
                <div className="flex items-center justify-between border-b border-white/[0.07] bg-white/[0.03] px-3.5 py-2 text-[11px] text-neutral-400">
                  <span className="font-medium text-neutral-200">完整 Markdown 任务单内容</span>
                  <span className="font-mono">{result.prompt.length} 字符</span>
                </div>
                <pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-xs leading-relaxed text-neutral-200">
                  {result.prompt}
                </pre>
              </div>
            </div>
          )
        )}

        {/* ContentDialog Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-black/20 px-5 py-3.5">
          <span className="text-[11px] text-neutral-400">
            按{" "}
            <kbd className="rounded border border-white/[0.12] bg-white/[0.07] px-1.5 py-0.5 font-mono text-neutral-200">
              Esc
            </kbd>{" "}
            可快速关闭
          </span>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={onClose}
              className="glass-btn rounded-lg px-4 py-2 text-xs font-medium disabled:opacity-40"
            >
              关闭
            </button>

            {result && (
              <button
                type="button"
                onClick={handleCopyPrompt}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs transition ${
                  copiedPrompt
                    ? "border border-emerald-400/40 bg-emerald-500/20 font-semibold text-emerald-200"
                    : "glass-btn-accent"
                }`}
              >
                {copiedPrompt ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    已复制完整任务单 Prompt
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    一键复制完整任务单 Prompt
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
