import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  ClipboardCopy,
  Eye,
  EyeOff,
  FolderPlus,
  Globe,
  KeyRound,
  Layers,
  Loader2,
  Monitor,
  Moon,
  Package,
  Palette,
  Plug,
  Power,
  RotateCcw,
  Save,
  Server,
  Sun,
  Terminal,
  Trash2,
  Zap,
} from "lucide-react";
import { testNasFeed } from "../api";
import { useI18n, type Language, type ThemeMode } from "../i18n";
import type { AppConfig } from "../types";

export interface SettingsPanelProps {
  config: AppConfig | null;
  saving: boolean;
  backdrop: "acrylic" | "mica" | "tabbed";
  fastMode: boolean;
  onChangeBackdrop: (m: "acrylic" | "mica" | "tabbed") => void;
  onToggleFastMode: (enabled: boolean) => void;
  onSave: (next: AppConfig) => void;
  onToggleAutostart: (enabled: boolean) => void;
}

const LANGUAGE_OPTIONS: { id: Language; label: string }[] = [
  { id: "zh-CN", label: "简体中文（灵匣）" },
  { id: "en", label: "English (VibeBox)" },
];

function parseNpmPackages(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const token of raw.split(/[\n,]+/)) {
    const trimmed = token.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      result.push(trimmed);
    }
  }
  return result;
}

function Win11Switch({
  checked,
  onClick,
  ariaLabel,
}: {
  checked: boolean;
  onClick: () => void;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onClick}
      className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
        checked
          ? "bg-[#0067c0] border-[#0067c0] dark:bg-[#4cc2ff] dark:border-[#4cc2ff]"
          : "border-slate-400 dark:border-white/30 bg-slate-900/[0.08] dark:bg-white/[0.1] hover:border-slate-500 dark:hover:border-white/45"
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full shadow transition-transform ${
          checked
            ? "translate-x-5 bg-white dark:bg-[#08121b]"
            : "translate-x-1 bg-slate-600 dark:bg-neutral-100"
        }`}
      />
    </button>
  );
}

export function SettingsPanel({
  config,
  saving,
  backdrop,
  fastMode,
  onChangeBackdrop,
  onToggleFastMode,
  onSave,
  onToggleAutostart,
}: SettingsPanelProps) {
  const { lang, setLang, themeMode, setThemeMode, t } = useI18n();
  const isZh = lang === "zh-CN";

  const [autostart, setAutostart] = useState(false);
  const [handoffMode, setHandoffMode] = useState<string>("antigravity");
  const [workspaceRoots, setWorkspaceRoots] = useState<string[]>([]);
  const [newRootInput, setNewRootInput] = useState("");
  const [npmRawText, setNpmRawText] = useState("");
  const [nasFeedPath, setNasFeedPath] = useState("");
  const [nasTesting, setNasTesting] = useState(false);
  const [nasTestFeedback, setNasTestFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [githubToken, setGithubToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const wasSavingRef = useRef(false);

  const themeOptions: { id: ThemeMode; label: string; icon: typeof Monitor }[] = [
    { id: "system", label: t.settings.themeSystem, icon: Monitor },
    { id: "light", label: t.settings.themeLight, icon: Sun },
    { id: "dark", label: t.settings.themeDark, icon: Moon },
  ];

  const backdropOptions: { id: "acrylic" | "mica" | "tabbed"; label: string }[] = [
    { id: "acrylic", label: t.backdrop.acrylic },
    { id: "mica", label: t.backdrop.mica },
    { id: "tabbed", label: t.backdrop.tabbed },
  ];

  const handoffModes: {
    id: "antigravity" | "clipboard" | "codex_cli";
    title: string;
    badge: string;
    description: string;
    icon: typeof Bot;
  }[] = [
    {
      id: "antigravity",
      title: t.settings.modeAntigravity,
      badge: isZh ? "推荐" : "Recommended",
      description: isZh
        ? "优先直连本机 Antigravity Agent 创建新会话并传入完整影响面与红线约束。"
        : "Directly launches a new Antigravity session with full blast-radius and redline context.",
      icon: Bot,
    },
    {
      id: "clipboard",
      title: t.settings.modeClipboard,
      badge: isZh ? "零依赖" : "Universal",
      description: isZh
        ? "生成结构化 Markdown 任务单并弹出预览，一键复制到任意 AI 助手。"
        : "Generates a structured Markdown prompt ready to copy into any AI coding assistant.",
      icon: ClipboardCopy,
    },
    {
      id: "codex_cli",
      title: t.settings.modeCodex,
      badge: isZh ? "终端流" : "Terminal",
      description: isZh
        ? "针对终端 Codex CLI 工作流生成任务单并尝试自动派发执行。"
        : "Packages tasks for Codex CLI workflows and attempts terminal handoff.",
      icon: Terminal,
    },
  ];

  useEffect(() => {
    if (!config) return;
    setAutostart(config.autostart_enabled);
    setHandoffMode(config.ai_handoff_mode || "antigravity");
    setWorkspaceRoots(config.workspace_roots ?? []);
    setNpmRawText((config.npm_global_packages ?? []).join("\n"));
    setNasFeedPath(config.nas_feed_path ?? "");
    setNasTestFeedback(null);
    setGithubToken(config.github_token ?? "");
  }, [config]);

  useEffect(() => {
    if (wasSavingRef.current && !saving) {
      setSavedNotice(true);
      const timer = window.setTimeout(() => setSavedNotice(false), 3000);
      return () => window.clearTimeout(timer);
    }
    wasSavingRef.current = saving;
  }, [saving]);

  const parsedNpmPackages = useMemo(() => parseNpmPackages(npmRawText), [npmRawText]);

  const handleAddWorkspaceRoot = () => {
    const trimmed = newRootInput.trim();
    if (!trimmed) return;
    if (!workspaceRoots.includes(trimmed)) {
      setWorkspaceRoots((prev) => [...prev, trimmed]);
    }
    setNewRootInput("");
  };

  const handleRemoveWorkspaceRoot = (pathToRemove: string) => {
    setWorkspaceRoots((prev) => prev.filter((p) => p !== pathToRemove));
  };

  const handleResetForm = () => {
    if (!config) return;
    setAutostart(config.autostart_enabled);
    setHandoffMode(config.ai_handoff_mode || "antigravity");
    setWorkspaceRoots(config.workspace_roots ?? []);
    setNpmRawText((config.npm_global_packages ?? []).join("\n"));
    setNasFeedPath(config.nas_feed_path ?? "");
    setNasTestFeedback(null);
    setGithubToken(config.github_token ?? "");
    setNewRootInput("");
  };

  const handleAutostartClick = () => {
    const next = !autostart;
    setAutostart(next);
    onToggleAutostart(next);
  };

  const handleTestNasConnection = async () => {
    const trimmed = nasFeedPath.trim();
    if (!trimmed) {
      setNasTestFeedback({
        ok: false,
        message: isZh
          ? "请先输入本地 JSON 路径或 WUD / Argus HTTP 地址"
          : "Please enter a local JSON path or WUD / Argus HTTP URL first",
      });
      return;
    }
    setNasTesting(true);
    setNasTestFeedback(null);
    try {
      const items = await testNasFeed(trimmed);
      const pendingCount = items.filter((item) => item.status === "update_available").length;
      setNasTestFeedback({
        ok: true,
        message: isZh
          ? `连接成功：已识别 ${items.length} 个 NAS 容器/服务${
              pendingCount > 0 ? `（其中 ${pendingCount} 项有可用更新）` : ""
            }`
          : `Connected: recognized ${items.length} NAS container/service item(s)${
              pendingCount > 0 ? ` (${pendingCount} update(s) available)` : ""
            }`,
      });
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : String(err);
      setNasTestFeedback({
        ok: false,
        message: isZh ? `连接失败：${rawMessage}` : `Connection failed: ${rawMessage}`,
      });
    } finally {
      setNasTesting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    const nextConfig: AppConfig = {
      ...config,
      autostart_enabled: autostart,
      ai_handoff_mode: handoffMode,
      workspace_roots: workspaceRoots,
      npm_global_packages: parsedNpmPackages,
      nas_feed_path: nasFeedPath.trim() ? nasFeedPath.trim() : null,
      github_token: githubToken.trim() ? githubToken.trim() : null,
    };
    onSave(nextConfig);
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-6 pb-4">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-0.5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-neutral-100">
            {t.settings.title}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-neutral-300/85">
            {t.settings.subtitle}
          </p>
        </div>

        {savedNotice && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/25 bg-emerald-500/12 px-3 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {t.settings.savedHint}
          </div>
        )}
      </div>

      {/* Section 1: 外观与语言 / Appearance & Language */}
      <section className="space-y-2.5">
        <h3 className="px-1 text-xs font-semibold tracking-wide text-slate-500 dark:text-neutral-400">
          {t.settings.sectionAppearance}
        </h3>

        {/* Interface Language / 界面语言 Row */}
        <div className="fluent-card flex flex-col justify-between gap-3 rounded-xl px-5 py-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-900/[0.08] bg-slate-900/[0.04] text-[#0067c0] dark:border-white/[0.12] dark:bg-white/[0.07] dark:text-[#4cc2ff]">
              <Globe className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-neutral-100">
                {t.settings.languageTitle}
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-neutral-300/85">
                {t.settings.languageDesc}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = lang === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLang(opt.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs ${
                    active ? "glass-pill-active" : "glass-pill"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Color Theme / 色彩主题模式 Row */}
        <div className="fluent-card flex flex-col justify-between gap-3 rounded-xl px-5 py-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-900/[0.08] bg-slate-900/[0.04] text-[#0067c0] dark:border-white/[0.12] dark:bg-white/[0.07] dark:text-[#4cc2ff]">
              <Palette className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-neutral-100">
                {t.settings.themeTitle}
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-neutral-300/85">
                {t.settings.themeDesc}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {themeOptions.map((opt) => {
              const Icon = opt.icon;
              const active = themeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setThemeMode(opt.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs ${
                    active ? "glass-pill-active" : "glass-pill"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Glass Material Row */}
        <div className="fluent-card flex flex-col justify-between gap-3 rounded-xl px-5 py-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-900/[0.08] bg-slate-900/[0.04] text-[#0067c0] dark:border-white/[0.12] dark:bg-white/[0.07] dark:text-[#4cc2ff]">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-neutral-100">
                {t.settings.backdropTitle}
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-neutral-300/85">
                {t.settings.backdropDesc}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {backdropOptions.map((opt) => {
              const active = backdrop === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeBackdrop(opt.id)}
                  className={`rounded-full px-3 py-1.5 text-xs ${
                    active ? "glass-pill-active" : "glass-pill"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Fast Mode Row */}
        <div className="fluent-card flex items-center justify-between gap-4 rounded-xl px-5 py-4">
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-900/[0.08] bg-slate-900/[0.04] text-amber-600 dark:border-white/[0.12] dark:bg-white/[0.07] dark:text-amber-300">
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-900 dark:text-neutral-100">
                  {t.settings.fastModeTitle}
                </span>
                {fastMode && (
                  <span className="rounded-full border border-[#0067c0]/25 bg-[#0067c0]/10 px-2 py-0.5 text-[10px] font-medium text-[#0067c0] dark:border-[#4cc2ff]/35 dark:bg-[#4cc2ff]/15 dark:text-[#4cc2ff]">
                    {isZh ? "已开启" : "Active"}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-neutral-300/85">
                {t.settings.fastModeDesc}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-xs text-slate-600 dark:text-neutral-300/85">
              {fastMode ? (isZh ? "开" : "On") : isZh ? "关" : "Off"}
            </span>
            <Win11Switch
              checked={fastMode}
              onClick={() => onToggleFastMode(!fastMode)}
              ariaLabel={t.settings.fastModeTitle}
            />
          </div>
        </div>
      </section>

      {!config ? (
        <div className="fluent-surface flex items-center justify-center gap-2.5 rounded-xl p-10 text-xs text-slate-600 dark:text-neutral-300/85">
          <Loader2 className="h-4 w-4 animate-spin text-[#0067c0] dark:text-[#4cc2ff]" />
          <span>
            {isZh
              ? "正在加载 ~/.vibebox/config.toml 配置..."
              : "Loading ~/.vibebox/config.toml..."}
          </span>
        </div>
      ) : (
        <>
          {/* Section 2: Startup & AI Handoff */}
          <section className="space-y-2.5">
            <h3 className="px-1 text-xs font-semibold tracking-wide text-slate-500 dark:text-neutral-400">
              {t.settings.sectionStartup}
            </h3>

            {/* Autostart Row */}
            <div className="fluent-card flex items-center justify-between gap-4 rounded-xl px-5 py-4">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-900/[0.08] bg-slate-900/[0.04] text-[#0067c0] dark:border-white/[0.12] dark:bg-white/[0.07] dark:text-[#4cc2ff]">
                  <Power className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-neutral-100">
                    {t.settings.autostartTitle}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-neutral-300/85">
                    {t.settings.autostartDesc}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="text-xs text-slate-600 dark:text-neutral-300/85">
                  {autostart ? (isZh ? "开" : "On") : isZh ? "关" : "Off"}
                </span>
                <Win11Switch
                  checked={autostart}
                  onClick={handleAutostartClick}
                  ariaLabel={t.settings.autostartTitle}
                />
              </div>
            </div>

            {/* AI Agent Handoff Mode Row */}
            <div className="fluent-card space-y-3.5 rounded-xl px-5 py-4">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-900/[0.08] bg-slate-900/[0.04] text-[#0067c0] dark:border-white/[0.12] dark:bg-white/[0.07] dark:text-[#4cc2ff]">
                  <Bot className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-neutral-100">
                    {t.settings.handoffTitle}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-neutral-300/85">
                    {t.settings.handoffDesc}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                {handoffModes.map((mode) => {
                  const Icon = mode.icon;
                  const selected = handoffMode === mode.id;
                  return (
                    <label
                      key={mode.id}
                      className={`cursor-pointer rounded-xl border p-3.5 transition ${
                        selected
                          ? "border-[#0067c0]/50 bg-[#0067c0]/[0.08] dark:border-[#4cc2ff]/60 dark:bg-[#4cc2ff]/15"
                          : "glass-well hover:border-slate-900/20 hover:bg-white/85 dark:hover:border-white/[0.22] dark:hover:bg-white/[0.06]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="ai_handoff_mode"
                        value={mode.id}
                        checked={selected}
                        onChange={() => setHandoffMode(mode.id)}
                        className="sr-only"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Icon
                            className={`h-4 w-4 ${
                              selected
                                ? "text-[#0067c0] dark:text-[#4cc2ff]"
                                : "text-slate-500 dark:text-neutral-300/85"
                            }`}
                          />
                          <span className="text-xs font-semibold text-slate-900 dark:text-neutral-100">
                            {mode.title}
                          </span>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            selected
                              ? "bg-[#0067c0]/15 text-[#0067c0] dark:bg-[#4cc2ff]/25 dark:text-[#4cc2ff]"
                              : "bg-slate-900/[0.06] text-slate-600 dark:bg-white/[0.08] dark:text-neutral-300/85"
                          }`}
                        >
                          {mode.badge}
                        </span>
                      </div>
                      <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-neutral-300/85">
                        {mode.description}
                      </p>
                    </label>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Section 3: Workspaces & Feeds */}
          <section className="space-y-2.5">
            <h3 className="px-1 text-xs font-semibold tracking-wide text-slate-500 dark:text-neutral-400">
              {t.settings.sectionSources}
            </h3>

            {/* Workspace Roots Row */}
            <div className="fluent-card space-y-3 rounded-xl px-5 py-4">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-900/[0.08] bg-slate-900/[0.04] text-[#0067c0] dark:border-white/[0.12] dark:bg-white/[0.07] dark:text-[#4cc2ff]">
                  <FolderPlus className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-neutral-100">
                    {t.settings.workspacesTitle}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-neutral-300/85">
                    {t.settings.workspacesDesc}
                  </p>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newRootInput}
                  onChange={(e) => setNewRootInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddWorkspaceRoot();
                    }
                  }}
                  placeholder={t.settings.addWorkspacePlaceholder}
                  className="glass-input min-w-0 flex-1 rounded-lg px-3 py-2 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddWorkspaceRoot}
                  className="glass-btn shrink-0 rounded-lg px-3.5 py-2 text-xs font-medium"
                >
                  {t.settings.add}
                </button>
              </div>

              {workspaceRoots.length > 0 ? (
                <ul className="space-y-1.5">
                  {workspaceRoots.map((root) => (
                    <li
                      key={root}
                      className="glass-well flex items-center justify-between gap-2 rounded-lg px-3 py-2"
                    >
                      <span
                        className="truncate font-mono text-xs text-slate-800 dark:text-neutral-100"
                        title={root}
                      >
                        {root}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveWorkspaceRoot(root)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] text-slate-600 transition hover:bg-rose-500/12 hover:text-rose-700 dark:text-neutral-300/85 dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {isZh ? "移除" : "Remove"}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-lg border border-dashed border-slate-900/[0.14] px-3 py-3 text-center text-xs text-slate-500 dark:border-white/[0.14] dark:text-neutral-400">
                  {isZh
                    ? "暂无配置的工作区目录，请在上方添加本地代码根目录。"
                    : "No workspace roots configured yet. Add a local project folder above."}
                </p>
              )}
            </div>

            {/* Global npm AI CLIs Row */}
            <div className="fluent-card space-y-3 rounded-xl px-5 py-4">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-900/[0.08] bg-slate-900/[0.04] text-emerald-600 dark:border-white/[0.12] dark:bg-white/[0.07] dark:text-emerald-300">
                  <Package className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-neutral-100">
                    {t.settings.npmTitle}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-neutral-300/85">
                    {t.settings.npmDesc}
                  </p>
                </div>
              </div>

              <textarea
                rows={3}
                value={npmRawText}
                onChange={(e) => setNpmRawText(e.target.value)}
                placeholder={"@openai/codex\n@anthropic-ai/claude-code\npnpm"}
                className="glass-input w-full rounded-lg p-3 font-mono text-xs leading-relaxed"
              />

              {parsedNpmPackages.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                    {isZh
                      ? `已识别 (${parsedNpmPackages.length})：`
                      : `Parsed (${parsedNpmPackages.length}):`}
                  </span>
                  {parsedNpmPackages.map((pkg) => (
                    <span
                      key={pkg}
                      className="rounded-md border border-emerald-600/25 bg-emerald-500/12 px-2 py-0.5 font-mono text-[11px] text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-300"
                    >
                      {pkg}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* NAS Feed Path / HTTP Endpoint + Test Connection Row */}
            <div className="fluent-card space-y-3 rounded-xl px-5 py-4">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-900/[0.08] bg-slate-900/[0.04] text-violet-600 dark:border-white/[0.12] dark:bg-white/[0.07] dark:text-violet-300">
                  <Server className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-neutral-100">
                    {t.settings.nasTitle}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-neutral-300/85">
                    {t.nas.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={nasFeedPath}
                  onChange={(e) => {
                    setNasFeedPath(e.target.value);
                    if (nasTestFeedback) setNasTestFeedback(null);
                  }}
                  placeholder={t.settings.nasPlaceholder}
                  className="glass-input min-w-0 flex-1 rounded-lg px-3 py-2 font-mono text-xs"
                />
                <button
                  type="button"
                  disabled={nasTesting}
                  onClick={() => void handleTestNasConnection()}
                  className="glass-btn inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {nasTesting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0067c0] dark:text-[#4cc2ff]" />
                  ) : (
                    <Plug className="h-3.5 w-3.5 text-[#0067c0] dark:text-[#4cc2ff]" />
                  )}
                  <span>{nasTesting ? t.settings.nasTesting : t.settings.nasTestBtn}</span>
                </button>
              </div>

              {nasTestFeedback && (
                <div
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                    nasTestFeedback.ok
                      ? "border-emerald-600/25 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-300"
                      : "border-rose-600/25 bg-rose-500/12 text-rose-700 dark:border-rose-400/30 dark:text-rose-300"
                  }`}
                >
                  {nasTestFeedback.ok ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="leading-relaxed">{nasTestFeedback.message}</span>
                </div>
              )}
            </div>

            {/* GitHub Token Fallback Row */}
            <div className="fluent-card flex flex-col justify-between gap-3 rounded-xl px-5 py-4 lg:flex-row lg:items-center">
              <div className="flex items-start gap-3.5 lg:max-w-md">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-900/[0.08] bg-slate-900/[0.04] text-amber-600 dark:border-white/[0.12] dark:bg-white/[0.07] dark:text-amber-300">
                  <KeyRound className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-neutral-100">
                    {t.settings.tokenTitle}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-neutral-300/85">
                    {t.settings.tokenDesc}
                  </p>
                </div>
              </div>

              <div className="relative w-full lg:w-80">
                <input
                  type={showToken ? "text" : "password"}
                  value={githubToken}
                  onChange={(e) => setGithubToken(e.target.value)}
                  placeholder={
                    isZh ? "ghp_... / github_pat_...（可选）" : "ghp_... / github_pat_... (optional)"
                  }
                  className="glass-input w-full rounded-lg py-2 pl-3 pr-9 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((prev) => !prev)}
                  aria-label={
                    showToken
                      ? isZh
                        ? "隐藏 Token"
                        : "Hide token"
                      : isZh
                        ? "显示 Token"
                        : "Show token"
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 transition hover:text-slate-900 dark:text-neutral-400 dark:hover:text-neutral-100"
                >
                  {showToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          </section>

          {/* Bottom Save Bar */}
          <div className="fluent-surface flex flex-wrap items-center justify-between gap-3 rounded-xl px-5 py-3.5">
            <div className="text-xs text-slate-600 dark:text-neutral-300/85">
              {savedNotice ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  {t.settings.savedHint}
                </span>
              ) : (
                <span>
                  {isZh
                    ? "修改配置项后点击右侧按钮持久化保存至 ~/.vibebox/config.toml。"
                    : "Click Save Settings to persist your changes to ~/.vibebox/config.toml."}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={handleResetForm}
                className="glass-btn inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium disabled:opacity-45"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {isZh ? "还原修改" : "Reset"}
              </button>

              <button
                type="submit"
                disabled={saving}
                className="glass-btn-accent inline-flex items-center gap-1.5 rounded-lg px-5 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-55"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                {saving ? t.common.saving : t.common.save}
              </button>
            </div>
          </div>
        </>
      )}
    </form>
  );
}

export default SettingsPanel;
