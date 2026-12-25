import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  CheckCircle2,
  ClipboardCopy,
  Eye,
  EyeOff,
  FolderPlus,
  KeyRound,
  Layers,
  Loader2,
  Package,
  Power,
  RotateCcw,
  Save,
  Server,
  Terminal,
  Trash2,
  Zap,
} from "lucide-react";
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

const BACKDROP_OPTIONS: {
  id: "acrylic" | "mica" | "tabbed";
  label: string;
}[] = [
  { id: "acrylic", label: "亚克力毛玻璃 Acrylic" },
  { id: "mica", label: "云母 Mica" },
  { id: "tabbed", label: "柔和云母 Tabbed" },
];

const HANDOFF_MODES: {
  id: "antigravity" | "clipboard" | "codex_cli";
  title: string;
  badge: string;
  description: string;
  icon: typeof Bot;
}[] = [
  {
    id: "antigravity",
    title: "Antigravity 原生直连",
    badge: "推荐",
    description: "优先直连本机 Antigravity Agent 创建新会话并传入完整影响面与红线约束。",
    icon: Bot,
  },
  {
    id: "clipboard",
    title: "复制 Prompt",
    badge: "零依赖",
    description: "生成结构化 Markdown 任务单并弹出预览，一键复制到任意 AI 助手。",
    icon: ClipboardCopy,
  },
  {
    id: "codex_cli",
    title: "Codex CLI",
    badge: "终端流",
    description: "针对终端 Codex CLI 工作流生成任务单并尝试自动派发执行。",
    icon: Terminal,
  },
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
          ? "border-[#4cc2ff] bg-[#4cc2ff]"
          : "border-white/25 bg-white/[0.08] hover:border-white/40"
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full shadow transition-transform ${
          checked
            ? "translate-x-5 bg-[#09131c]"
            : "translate-x-1 bg-neutral-200"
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
  const [autostart, setAutostart] = useState(false);
  const [handoffMode, setHandoffMode] = useState<string>("antigravity");
  const [workspaceRoots, setWorkspaceRoots] = useState<string[]>([]);
  const [newRootInput, setNewRootInput] = useState("");
  const [npmRawText, setNpmRawText] = useState("");
  const [nasFeedPath, setNasFeedPath] = useState("");
  const [githubToken, setGithubToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const wasSavingRef = useRef(false);

  useEffect(() => {
    if (!config) return;
    setAutostart(config.autostart_enabled);
    setHandoffMode(config.ai_handoff_mode || "antigravity");
    setWorkspaceRoots(config.workspace_roots ?? []);
    setNpmRawText((config.npm_global_packages ?? []).join("\n"));
    setNasFeedPath(config.nas_feed_path ?? "");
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
    setGithubToken(config.github_token ?? "");
    setNewRootInput("");
  };

  const handleAutostartClick = () => {
    const next = !autostart;
    setAutostart(next);
    onToggleAutostart(next);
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
          <h2 className="text-lg font-semibold text-neutral-100">设置</h2>
          <p className="mt-0.5 font-mono text-xs text-neutral-400">
            配置文件：~/.vibebox/config.toml
          </p>
        </div>

        {savedNotice && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/12 px-3 py-1 text-xs font-medium text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            配置已保存
          </div>
        )}
      </div>

      {/* Section 1: 外观与玻璃材质 */}
      <section className="space-y-2">
        <h3 className="px-1 text-xs font-semibold tracking-wide text-neutral-400">
          外观与玻璃材质
        </h3>

        {/* 窗口材质 Row */}
        <div className="fluent-card flex flex-col justify-between gap-3 rounded-xl px-5 py-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.06] text-[#4cc2ff]">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-medium text-neutral-100">窗口材质</div>
              <p className="mt-0.5 text-xs text-neutral-400">
                实时切换 Windows 11 原生透明窗口背景材质，立即生效无需重启。
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {BACKDROP_OPTIONS.map((opt) => {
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

        {/* 快速模式 Row */}
        <div className="fluent-card flex items-center justify-between gap-4 rounded-xl px-5 py-4">
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.06] text-amber-300">
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-neutral-100">快速模式 (Fast Mode)</span>
                {fastMode && (
                  <span className="rounded-full border border-[#4cc2ff]/30 bg-[#4cc2ff]/12 px-2 py-0.5 text-[10px] font-medium text-[#7cd4ff]">
                    已开启
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-neutral-400">
                禁用毛玻璃模糊滤镜与过渡动画，降低 GPU 合成开销以获得极致响应速度。
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-xs text-neutral-400">{fastMode ? "开" : "关"}</span>
            <Win11Switch
              checked={fastMode}
              onClick={() => onToggleFastMode(!fastMode)}
              ariaLabel="切换快速模式"
            />
          </div>
        </div>
      </section>

      {!config ? (
        <div className="fluent-surface flex items-center justify-center gap-2.5 rounded-xl p-10 text-xs text-neutral-400">
          <Loader2 className="h-4 w-4 animate-spin text-[#4cc2ff]" />
          <span>正在加载 ~/.vibebox/config.toml 配置...</span>
        </div>
      ) : (
        <>
          {/* Section 2: 启动与派单 */}
          <section className="space-y-2">
            <h3 className="px-1 text-xs font-semibold tracking-wide text-neutral-400">
              启动与派单
            </h3>

            {/* 开机自启 Row */}
            <div className="fluent-card flex items-center justify-between gap-4 rounded-xl px-5 py-4">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.06] text-[#4cc2ff]">
                  <Power className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-neutral-100">开机自启</div>
                  <p className="mt-0.5 text-xs text-neutral-400">
                    登录 Windows 时自动启动 VibeBox，第一时间掌握开发环境与 Star 雷达动态。
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="text-xs text-neutral-400">{autostart ? "开" : "关"}</span>
                <Win11Switch
                  checked={autostart}
                  onClick={handleAutostartClick}
                  ariaLabel="切换开机自启"
                />
              </div>
            </div>

            {/* AI Agent 派单模式 Row */}
            <div className="fluent-card space-y-3.5 rounded-xl px-5 py-4">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.06] text-[#4cc2ff]">
                  <Bot className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-neutral-100">AI Agent 派单模式</div>
                  <p className="mt-0.5 text-xs text-neutral-400">
                    选择处理高危依赖、项目红线或 Star 仓库分析时的默认派发方式。
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                {HANDOFF_MODES.map((mode) => {
                  const Icon = mode.icon;
                  const selected = handoffMode === mode.id;
                  return (
                    <label
                      key={mode.id}
                      className={`cursor-pointer rounded-xl border p-3.5 transition ${
                        selected
                          ? "border-[#4cc2ff]/55 bg-[#4cc2ff]/12"
                          : "border-white/[0.08] bg-black/25 hover:border-white/[0.16] hover:bg-white/[0.04]"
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
                            className={`h-4 w-4 ${selected ? "text-[#4cc2ff]" : "text-neutral-400"}`}
                          />
                          <span className="text-xs font-semibold text-neutral-100">
                            {mode.title}
                          </span>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            selected
                              ? "bg-[#4cc2ff]/20 text-[#7cd4ff]"
                              : "bg-white/[0.07] text-neutral-400"
                          }`}
                        >
                          {mode.badge}
                        </span>
                      </div>
                      <p className="mt-2 text-[11px] leading-relaxed text-neutral-400">
                        {mode.description}
                      </p>
                    </label>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Section 3: 扫描与订阅源 */}
          <section className="space-y-2">
            <h3 className="px-1 text-xs font-semibold tracking-wide text-neutral-400">
              扫描与订阅源
            </h3>

            {/* 工作区只读目录列表 Row */}
            <div className="fluent-card space-y-3 rounded-xl px-5 py-4">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.06] text-[#4cc2ff]">
                  <FolderPlus className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-neutral-100">工作区只读目录列表</div>
                  <p className="mt-0.5 text-xs text-neutral-400">
                    仅以只读方式扫描这些目录下的项目配置文件，绝不会修改项目内部依赖。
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
                  placeholder="例如：C:\Projects\my-app"
                  className="min-w-0 flex-1 rounded-lg border border-white/[0.1] bg-black/30 px-3 py-2 font-mono text-xs text-neutral-100 placeholder-neutral-500 focus:border-[#4cc2ff]/70 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddWorkspaceRoot}
                  className="glass-btn shrink-0 rounded-lg px-3.5 py-2 text-xs font-medium"
                >
                  添加路径
                </button>
              </div>

              {workspaceRoots.length > 0 ? (
                <ul className="space-y-1.5">
                  {workspaceRoots.map((root) => (
                    <li
                      key={root}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-black/25 px-3 py-2"
                    >
                      <span className="truncate font-mono text-xs text-neutral-200" title={root}>
                        {root}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveWorkspaceRoot(root)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] text-neutral-400 transition hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        移除
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-lg border border-dashed border-white/[0.1] px-3 py-3 text-center text-xs text-neutral-500">
                  暂无配置的工作区目录，请在上方添加本地代码根目录。
                </p>
              )}
            </div>

            {/* 全局 npm CLI 列表 Row */}
            <div className="fluent-card space-y-3 rounded-xl px-5 py-4">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.06] text-emerald-300">
                  <Package className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-neutral-100">全局 npm CLI 列表</div>
                  <p className="mt-0.5 text-xs text-neutral-400">
                    使用换行或英文逗号分隔需要追踪的全局 npm 包名。
                  </p>
                </div>
              </div>

              <textarea
                rows={3}
                value={npmRawText}
                onChange={(e) => setNpmRawText(e.target.value)}
                placeholder={"@openai/codex\n@anthropic-ai/claude-code\npnpm"}
                className="w-full rounded-lg border border-white/[0.1] bg-black/30 p-3 font-mono text-xs leading-relaxed text-neutral-100 placeholder-neutral-500 focus:border-[#4cc2ff]/70 focus:outline-none"
              />

              {parsedNpmPackages.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-neutral-500">
                    已识别 ({parsedNpmPackages.length})：
                  </span>
                  {parsedNpmPackages.map((pkg) => (
                    <span
                      key={pkg}
                      className="rounded-md border border-white/[0.08] bg-white/[0.05] px-2 py-0.5 font-mono text-[11px] text-emerald-300"
                    >
                      {pkg}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* NAS JSON 订阅源路径 Row */}
            <div className="fluent-card flex flex-col justify-between gap-3 rounded-xl px-5 py-4 lg:flex-row lg:items-center">
              <div className="flex items-start gap-3.5 lg:max-w-md">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.06] text-violet-300">
                  <Server className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-neutral-100">NAS JSON 订阅源路径</div>
                  <p className="mt-0.5 text-xs text-neutral-400">
                    指向 Syncthing 或 SMB 同步的{" "}
                    <code className="text-[#7cd4ff]">vibebox-nas-feed.json</code> 文件。
                  </p>
                </div>
              </div>

              <input
                type="text"
                value={nasFeedPath}
                onChange={(e) => setNasFeedPath(e.target.value)}
                placeholder="例如：C:\Projects\my-app\vibebox-nas-feed.json"
                className="w-full rounded-lg border border-white/[0.1] bg-black/30 px-3 py-2 font-mono text-xs text-neutral-100 placeholder-neutral-500 focus:border-[#4cc2ff]/70 focus:outline-none lg:w-80"
              />
            </div>

            {/* GitHub Token 备选填项 Row */}
            <div className="fluent-card flex flex-col justify-between gap-3 rounded-xl px-5 py-4 lg:flex-row lg:items-center">
              <div className="flex items-start gap-3.5 lg:max-w-md">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.06] text-amber-300">
                  <KeyRound className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-neutral-100">GitHub Token（备选）</div>
                  <p className="mt-0.5 text-xs text-neutral-400">
                    默认优先使用本机已登录的 <code className="text-[#7cd4ff]">gh</code>{" "}
                    CLI；留空即可，仅在未登录时作为备选。
                  </p>
                </div>
              </div>

              <div className="relative w-full lg:w-80">
                <input
                  type={showToken ? "text" : "password"}
                  value={githubToken}
                  onChange={(e) => setGithubToken(e.target.value)}
                  placeholder="ghp_... / github_pat_...（可选）"
                  className="w-full rounded-lg border border-white/[0.1] bg-black/30 py-2 pl-3 pr-9 font-mono text-xs text-neutral-100 placeholder-neutral-500 focus:border-[#4cc2ff]/70 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((prev) => !prev)}
                  aria-label={showToken ? "隐藏 Token" : "显示 Token"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-400 transition hover:text-neutral-100"
                >
                  {showToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          </section>

          {/* Bottom Save Bar */}
          <div className="fluent-surface flex flex-wrap items-center justify-between gap-3 rounded-xl px-5 py-3.5">
            <div className="text-xs text-neutral-400">
              {savedNotice ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  已成功写入 ~/.vibebox/config.toml
                </span>
              ) : (
                <span>修改配置项后点击右侧按钮持久化保存。</span>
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
                还原修改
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
                {saving ? "正在保存..." : "保存配置"}
              </button>
            </div>
          </div>
        </>
      )}
    </form>
  );
}

export default SettingsPanel;
