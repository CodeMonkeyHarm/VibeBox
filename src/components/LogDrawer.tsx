import React, { useEffect, useRef } from "react";
import { ChevronDown, ChevronUp, Terminal, Trash2 } from "lucide-react";
import type { LogEvent } from "../types";
import { useI18n } from "../i18n";

export interface LogDrawerProps {
  logs: LogEvent[];
  open: boolean;
  onToggle: () => void;
  onClear: () => void;
}

function formatLogTime(iso: string, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 8);
  return d.toLocaleTimeString(locale, {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getLevelStyle(level: LogEvent["level"]): {
  badge: string;
  text: string;
  dot: string;
} {
  switch (level) {
    case "success":
      return {
        badge:
          "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-600/25 dark:border-emerald-400/30",
        text: "text-emerald-700 dark:text-emerald-300",
        dot: "bg-emerald-500 dark:bg-emerald-400",
      };
    case "error":
      return {
        badge:
          "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-600/25 dark:border-rose-400/30",
        text: "text-rose-700 dark:text-rose-300",
        dot: "bg-rose-500 dark:bg-rose-400",
      };
    case "stderr":
      return {
        badge:
          "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-600/25 dark:border-rose-400/30",
        text: "text-rose-700 dark:text-rose-300",
        dot: "bg-rose-500 dark:bg-rose-400",
      };
    case "info":
      return {
        badge:
          "bg-[#0067c0]/12 dark:bg-[#4cc2ff]/20 text-[#0067c0] dark:text-[#70d1ff] border-[#0067c0]/25 dark:border-[#4cc2ff]/35",
        text: "text-slate-800 dark:text-neutral-200",
        dot: "bg-[#0067c0] dark:bg-[#4cc2ff]",
      };
    case "stdout":
    default:
      return {
        badge:
          "bg-slate-900/[0.05] dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 border-slate-900/[0.09] dark:border-white/[0.12]",
        text: "text-slate-800 dark:text-neutral-200",
        dot: "bg-slate-400 dark:bg-neutral-300",
      };
  }
}

export const LogDrawer: React.FC<LogDrawerProps> = ({
  logs,
  open,
  onToggle,
  onClear,
}) => {
  const { lang, t } = useI18n();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const latestLog = logs.length > 0 ? logs[logs.length - 1] : null;
  const latestStyle = latestLog ? getLevelStyle(latestLog.level) : null;

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs.length, open]);

  const toggleTooltip = open
    ? lang === "en"
      ? "Collapse live log"
      : "收起实时日志"
    : lang === "en"
      ? "Expand live log"
      : "展开实时日志";

  return (
    <section
      className={[
        "shrink-0 flex flex-col transition-[height] duration-200 ease-out text-slate-900 dark:text-neutral-100",
        open
          ? "fluent-surface !border-x-0 !border-b-0 h-56"
          : "glass-footer h-9",
      ].join(" ")}
    >
      {/* Header / Toggle Bar */}
      <div className="h-9 px-4 flex items-center justify-between gap-3 shrink-0 select-none">
        <button
          type="button"
          onClick={onToggle}
          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer group"
        >
          <Terminal className="w-3.5 h-3.5 text-[#0067c0] dark:text-[#4cc2ff] shrink-0" />
          <span className="text-[12px] font-medium text-slate-900 dark:text-neutral-100 shrink-0">
            {t.drawer.title}
          </span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-900/[0.05] dark:bg-white/[0.09] text-slate-700 dark:text-neutral-200 border border-slate-900/[0.09] dark:border-white/[0.12] tabular-nums leading-none shrink-0">
            {logs.length}
          </span>

          {!open && latestLog && latestStyle && (
            <div className="hidden sm:flex items-center gap-1.5 min-w-0 ml-2 text-[11px] font-mono text-slate-600 dark:text-neutral-300/85 truncate">
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${latestStyle.dot}`} />
              <span className="text-slate-500 dark:text-neutral-400 shrink-0">
                [{latestLog.target_id}]
              </span>
              <span className={`truncate ${latestStyle.text}`}>
                {latestLog.message}
              </span>
            </div>
          )}
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {logs.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              title={t.drawer.clear}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-slate-600 dark:text-neutral-300 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span className="hidden sm:inline">{t.drawer.clear}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggle}
            title={toggleTooltip}
            aria-label={toggleTooltip}
            className="w-6 h-6 rounded-md flex items-center justify-center text-slate-600 dark:text-neutral-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
          >
            {open ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Streamed Log Output */}
      {open && (
        <div
          ref={scrollRef}
          className="glass-well !rounded-none !border-x-0 !border-b-0 flex-1 overflow-y-auto px-4 py-2.5 font-mono text-[11.5px] leading-relaxed space-y-1"
        >
          {logs.length === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-500 dark:text-neutral-400 text-xs text-center px-4">
              {t.drawer.empty}
            </div>
          ) : (
            logs.map((ev, index) => {
              const style = getLevelStyle(ev.level);
              return (
                <div
                  key={`${ev.run_id}-${ev.timestamp}-${index}`}
                  className="flex items-start gap-2 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05] px-1.5 py-0.5 rounded"
                >
                  <span className="text-slate-500 dark:text-neutral-400 shrink-0 select-none tabular-nums">
                    {formatLogTime(ev.timestamp, lang)}
                  </span>
                  <span
                    className={`px-1.5 py-0 rounded text-[10px] uppercase border shrink-0 select-none ${style.badge}`}
                  >
                    {ev.level}
                  </span>
                  <span className="text-[#0067c0] dark:text-[#4cc2ff] shrink-0 select-none">
                    [{ev.target_id}]
                  </span>
                  <span className={`whitespace-pre-wrap break-all ${style.text}`}>
                    {ev.message}
                  </span>
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
};

export default LogDrawer;
