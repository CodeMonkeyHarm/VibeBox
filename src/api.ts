import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  disable as autostartDisable,
  enable as autostartEnable,
  isEnabled as autostartIsEnabled,
} from "@tauri-apps/plugin-autostart";
import type {
  AppConfig,
  CommandResult,
  DependencyItem,
  FullScanReport,
  HandoffRequestItem,
  HandoffResult,
  LedgerEntry,
  LogEvent,
  StarredRepo,
  WorkspaceProject,
} from "./types";

export type GlassBackdrop = "acrylic" | "mica" | "tabbed";
export type ThemePreference = "system" | "light" | "dark";

export function isTauriEnv(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function setWindowBackdrop(
  material: GlassBackdrop,
  theme?: ThemePreference
): Promise<string> {
  if (!isTauriEnv()) {
    return material;
  }
  return invoke<string>("set_window_backdrop", { material, theme: theme ?? null });
}

export async function openExternalUrl(url: string): Promise<void> {
  if (!url) return;
  if (!isTauriEnv()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  await invoke<void>("open_external_url", { url });
}

export async function testNasFeed(source: string): Promise<DependencyItem[]> {
  if (!isTauriEnv()) {
    return [];
  }
  return invoke<DependencyItem[]>("test_nas_feed", { source });
}

export async function minimizeWindow(): Promise<void> {
  if (!isTauriEnv()) return;
  await getCurrentWindow().minimize();
}

export async function toggleMaximizeWindow(): Promise<void> {
  if (!isTauriEnv()) return;
  await getCurrentWindow().toggleMaximize();
}

export async function closeWindow(): Promise<void> {
  if (!isTauriEnv()) return;
  await getCurrentWindow().close();
}

// ---------------------------------------------------------------------------
// Browser preview fallback state (used only when running outside Tauri)
// ---------------------------------------------------------------------------

const previewLogSubscribers = new Set<(ev: LogEvent) => void>();

function emitPreviewLog(
  run_id: string,
  target_id: string,
  level: LogEvent["level"],
  message: string
): void {
  const ev: LogEvent = {
    run_id,
    target_id,
    level,
    message,
    timestamp: new Date().toISOString(),
  };
  previewLogSubscribers.forEach((cb) => cb(ev));
}

function nowIso(offsetMinutes = 0): string {
  return new Date(Date.now() - offsetMinutes * 60_000).toISOString();
}

const mockDependencies: DependencyItem[] = [
  {
    id: "winget-git",
    name: "Git for Windows",
    category: "runtime",
    provider: "winget",
    package_ref: "Git.Git",
    current_version: "2.47.1",
    latest_version: "2.48.1",
    status: "update_available",
    risk: "safe",
    risk_reason: "补丁级升级，不破坏本地仓库配置与 SSH 密钥",
    description: "分布式版本控制核心工具，支撑所有本地工作区与自动化脚本。",
    affected_projects: ["VibeBox", "MyDotNetApp"],
    can_direct_update: true,
    backup_hint: null,
    smoke_cmd: "git --version",
    homepage: "https://git-scm.com/",
    last_checked: nowIso(2),
  },
  {
    id: "winget-node",
    name: "Node.js LTS",
    category: "runtime",
    provider: "winget",
    package_ref: "OpenJS.NodeJS.LTS",
    current_version: "22.13.1",
    latest_version: "22.14.0",
    status: "update_available",
    risk: "caution",
    risk_reason: "次版本升级可能触发原生插件 ABI 重编译，建议核对锁文件并冒烟测试",
    description: "前端构建链、Vite 与 MCP Server 运行时底座。",
    affected_projects: ["VibeBox", "MyWebStudio"],
    can_direct_update: false,
    backup_hint: "升级前记录 npm list -g --depth=0",
    smoke_cmd: "node -v && npm -v",
    homepage: "https://nodejs.org/",
    last_checked: nowIso(2),
  },
  {
    id: "winget-dotnet",
    name: ".NET 9 SDK",
    category: "runtime",
    provider: "winget",
    package_ref: "Microsoft.DotNet.SDK.9",
    current_version: "9.0.102",
    latest_version: "9.0.200",
    status: "update_available",
    risk: "caution",
    risk_reason: "SDK 功能段更新可能调整 MSBuild 分析器规则，建议执行 dotnet test 验证",
    description: "跨平台 C# / WinUI 3 / ASP.NET Core 编译与运行时 SDK。",
    affected_projects: ["MyDotNetApp"],
    can_direct_update: false,
    backup_hint: "保留现有 global.json 中的 SDK 版本锁定",
    smoke_cmd: "dotnet --info",
    homepage: "https://dotnet.microsoft.com/",
    last_checked: nowIso(2),
  },
  {
    id: "winget-python",
    name: "Python 3.11",
    category: "runtime",
    provider: "winget",
    package_ref: "Python.Python.3.11",
    current_version: "3.11.9",
    latest_version: "3.11.9",
    status: "up_to_date",
    risk: "caution",
    risk_reason: "多项目虚拟环境依赖 3.11 ABI，切勿跨大版本覆盖",
    description: "AI 脚本、数据处理与自动化任务核心解释器。",
    affected_projects: ["OpenVisionLab"],
    can_direct_update: false,
    backup_hint: "保留现有 .venv 与 requirements.lock",
    smoke_cmd: "python --version",
    homepage: "https://www.python.org/",
    last_checked: nowIso(2),
  },
  {
    id: "winget-rust",
    name: "Rustup / Cargo",
    category: "runtime",
    provider: "rustup",
    package_ref: "stable-x86_64-pc-windows-msvc",
    current_version: "1.84.1",
    latest_version: "1.85.0",
    status: "update_available",
    risk: "safe",
    risk_reason: "Rustup 工具链平滑升级，可随时通过 rustup default 回切版本",
    description: "Tauri 2 桌面端后端与高性能 CLI 工具编译链。",
    affected_projects: ["VibeBox"],
    can_direct_update: true,
    backup_hint: null,
    smoke_cmd: "rustc --version && cargo --version",
    homepage: "https://www.rust-lang.org/",
    last_checked: nowIso(2),
  },
  {
    id: "winget-blender",
    name: "Blender",
    category: "creative",
    provider: "winget",
    package_ref: "BlenderFoundation.Blender",
    current_version: "4.2.3",
    latest_version: "4.3.2",
    status: "update_available",
    risk: "locked",
    risk_reason: "跨次版本升级会导致现有插件、Grease Pencil 节点与几何节点材质失效，已红线加锁",
    description: "3D 建模、渲染与自动化场景脚本宿主软件。",
    affected_projects: ["RenderLabDemo"],
    can_direct_update: false,
    backup_hint: "升级前备份 %APPDATA%\\Blender Foundation\\Blender\\4.2 配置目录",
    smoke_cmd: "blender --version",
    homepage: "https://www.blender.org/",
    last_checked: nowIso(3),
  },
  {
    id: "git-comfyui",
    name: "ComfyUI Portable",
    category: "creative",
    provider: "git",
    package_ref: "C:\\Tools\\ComfyUI",
    current_version: "v0.3.14",
    latest_version: "v0.3.18",
    status: "update_available",
    risk: "locked",
    risk_reason: "直接拉取可能破坏 Custom Nodes 与 PyTorch CUDA 版本匹配，禁止一键覆盖",
    description: "节点式生成式图像与视频工作流引擎。",
    affected_projects: ["OpenVisionLab"],
    can_direct_update: false,
    backup_hint: "先导出 workflow JSON 并记录 git rev-parse HEAD",
    smoke_cmd: null,
    homepage: "https://github.com/comfyanonymous/ComfyUI",
    last_checked: nowIso(3),
  },
  {
    id: "winget-ffmpeg",
    name: "FFmpeg",
    category: "creative",
    provider: "winget",
    package_ref: "Gyan.FFmpeg",
    current_version: "7.1",
    latest_version: "7.1.1",
    status: "update_available",
    risk: "safe",
    risk_reason: "小版本修复安全与编解码器缺陷，命令行参数完全兼容",
    description: "音视频转码、抽帧与多媒体批处理底层引擎。",
    affected_projects: ["MyWebStudio", "OpenVisionLab"],
    can_direct_update: true,
    backup_hint: null,
    smoke_cmd: "ffmpeg -version",
    homepage: "https://ffmpeg.org/",
    last_checked: nowIso(3),
  },
  {
    id: "npm-codex-cli",
    name: "OpenAI Codex CLI",
    category: "ai_cli",
    provider: "npm",
    package_ref: "@openai/codex",
    current_version: "0.1.2504",
    latest_version: "0.1.2512",
    status: "update_available",
    risk: "safe",
    risk_reason: "全局 CLI 补丁更新，配置存储在用户目录独立文件中",
    description: "终端原生 AI 编程协作代理，支持本地沙箱补丁审查。",
    affected_projects: ["VibeBox", "MyWebStudio"],
    can_direct_update: true,
    backup_hint: null,
    smoke_cmd: "codex --version",
    homepage: "https://github.com/openai/codex",
    last_checked: nowIso(1),
  },
  {
    id: "npm-claude-code",
    name: "Claude Code CLI",
    category: "ai_cli",
    provider: "npm",
    package_ref: "@anthropic-ai/claude-code",
    current_version: "1.0.24",
    latest_version: "1.0.29",
    status: "update_available",
    risk: "caution",
    risk_reason: "近期存在 MCP 权限配置字段调整，建议由 AI 代理备份 settings.json 后平滑升级",
    description: "终端多文件重构与 MCP 工具编排助手。",
    affected_projects: ["VibeBox"],
    can_direct_update: false,
    backup_hint: "备份 ~/.claude/settings.json",
    smoke_cmd: "claude --version",
    homepage: "https://docs.anthropic.com/",
    last_checked: nowIso(1),
  },
  {
    id: "npm-mcp-devtools",
    name: "MCP Chrome DevTools",
    category: "ai_cli",
    provider: "npm",
    package_ref: "chrome-devtools-mcp",
    current_version: "0.9.4",
    latest_version: "0.9.4",
    status: "up_to_date",
    risk: "safe",
    risk_reason: "标准 MCP 工具服务，无状态运行",
    description: "面向前端调试、LCP 性能排查与 DOM 诊断的 MCP 协议服务。",
    affected_projects: ["VibeBox", "MyWebStudio"],
    can_direct_update: true,
    backup_hint: null,
    smoke_cmd: null,
    homepage: "https://github.com/ChromeDevTools/chrome-devtools-mcp",
    last_checked: nowIso(1),
  },
  {
    id: "nas-immich",
    name: "Immich Server",
    category: "nas",
    provider: "docker-nas",
    package_ref: "ghcr.io/immich-app/immich-server",
    current_version: "v1.125.7",
    latest_version: "v1.128.0",
    status: "update_available",
    risk: "caution",
    risk_reason: "含 PostgreSQL pgvector 迁移步骤，需核对 docker-compose.yml 变更日志",
    description: "NAS 自托管 AI 智能相册与媒体索引服务。",
    affected_projects: ["HomeLab-NAS"],
    can_direct_update: false,
    backup_hint: "先执行 pg_dump 备份 Immich 数据库",
    smoke_cmd: null,
    homepage: "https://immich.app/",
    last_checked: nowIso(5),
  },
  {
    id: "nas-alist",
    name: "OpenList / AList",
    category: "nas",
    provider: "docker-nas",
    package_ref: "xhofe/alist:latest",
    current_version: "v3.42.0",
    latest_version: "v3.42.0",
    status: "up_to_date",
    risk: "safe",
    risk_reason: "容器镜像无破坏性数据结构变更",
    description: "多网盘挂载与 WebDAV 聚合访问网关。",
    affected_projects: ["HomeLab-NAS"],
    can_direct_update: false,
    backup_hint: null,
    smoke_cmd: null,
    homepage: "https://alist.nn.ci/",
    last_checked: nowIso(5),
  },
];

const mockProjects: WorkspaceProject[] = [
  {
    id: "proj-vibebox",
    name: "VibeBox",
    path: "C:\\Projects\\VibeBox",
    workspace_root: "C:\\Projects",
    stack: ["Tauri 2", "React 19", "TypeScript", "Rust"],
    risk: "safe",
    constraints: ["Node >= 20", "Rust stable"],
    linked_runtime_ids: ["winget-node", "winget-rust", "winget-git"],
    smoke_cmd: "npm run build",
    has_lockfile: true,
    is_git_repo: true,
  },
  {
    id: "proj-mydotnetapp",
    name: "MyDotNetApp",
    path: "C:\\Projects\\MyDotNetApp",
    workspace_root: "C:\\Projects",
    stack: [".NET 9", "WinUI 3", "C#"],
    risk: "caution",
    constraints: ["锁定 .NET 9.0.x SDK", "升级前需验证 XAML 编译通过"],
    linked_runtime_ids: ["winget-dotnet", "winget-git"],
    smoke_cmd: "dotnet test --nologo",
    has_lockfile: true,
    is_git_repo: true,
  },
  {
    id: "proj-mywebstudio",
    name: "MyWebStudio",
    path: "C:\\Projects\\MyWebStudio",
    workspace_root: "C:\\Projects",
    stack: ["Vite", "TypeScript", "Tailwind CSS"],
    risk: "safe",
    constraints: ["Node 22 LTS", "保持 pnpm-lock.yaml 一致"],
    linked_runtime_ids: ["winget-node", "winget-ffmpeg", "winget-git"],
    smoke_cmd: "npm run build",
    has_lockfile: true,
    is_git_repo: true,
  },
  {
    id: "proj-renderlab",
    name: "RenderLabDemo",
    path: "C:\\Projects\\RenderLabDemo",
    workspace_root: "C:\\Projects",
    stack: ["Blender 4.2", "Python 3.11"],
    risk: "locked",
    constraints: ["锁定 Blender 4.2 LTS API", "严禁跨次版本覆盖宿主环境"],
    linked_runtime_ids: ["winget-blender", "winget-python"],
    smoke_cmd: null,
    has_lockfile: false,
    is_git_repo: true,
  },
];

let mockStars: StarredRepo[] = [
  {
    full_name: "astral-sh/uv",
    description: "An extremely fast Python package and project manager, written in Rust.",
    url: "https://github.com/astral-sh/uv",
    stars: 52400,
    language: "Rust",
    pushed_at: nowIso(45),
    latest_release_tag: "0.13.15",
    latest_release_name: "uv 0.13.15",
    latest_release_url: "https://github.com/astral-sh/uv/releases/tag/0.13.15",
    latest_release_at: nowIso(60),
    latest_commit_sha: "4beab08",
    latest_commit_msg: "perf: improve lockfile resolution speed on Windows",
    has_unread_update: true,
    seen_version: "0.13.12",
    deployment_tag: "local",
    local_path: null,
  },
  {
    full_name: "tauri-apps/tauri",
    description: "Build smaller, faster, and more secure desktop and mobile applications with a web frontend.",
    url: "https://github.com/tauri-apps/tauri",
    stars: 91240,
    language: "Rust",
    pushed_at: nowIso(120),
    latest_release_tag: "tauri-v2.3.1",
    latest_release_name: "Tauri v2.3.1 Patch Release",
    latest_release_url: "https://github.com/tauri-apps/tauri/releases/tag/tauri-v2.3.1",
    latest_release_at: nowIso(140),
    latest_commit_sha: "e40b18d",
    latest_commit_msg: "fix(windows): improve acrylic backdrop resize stability",
    has_unread_update: true,
    seen_version: "tauri-v2.2.5",
    deployment_tag: "local",
    local_path: "C:\\Projects\\VibeBox",
  },
  {
    full_name: "immich-app/immich",
    description: "High performance self-hosted photo and video management solution.",
    url: "https://github.com/immich-app/immich",
    stars: 62500,
    language: "TypeScript",
    pushed_at: nowIso(260),
    latest_release_tag: "v1.128.0",
    latest_release_name: "v1.128.0 — Smart Search & Vector Index Boost",
    latest_release_url: "https://github.com/immich-app/immich/releases/tag/v1.128.0",
    latest_release_at: nowIso(290),
    latest_commit_sha: "7c21f0a",
    latest_commit_msg: "perf(ml): reduce CLIP inference memory footprint by 22%",
    has_unread_update: true,
    seen_version: "v1.125.7",
    deployment_tag: "nas",
    local_path: "\\\\NAS\\docker\\immich",
  },
  {
    full_name: "modelcontextprotocol/servers",
    description: "Model Context Protocol Reference Servers for AI coding assistants.",
    url: "https://github.com/modelcontextprotocol/servers",
    stars: 34800,
    language: "TypeScript",
    pushed_at: nowIso(420),
    latest_release_tag: "2025.3.12",
    latest_release_name: "MCP Reference Servers 2025.3.12",
    latest_release_url: "https://github.com/modelcontextprotocol/servers/releases",
    latest_release_at: nowIso(500),
    latest_commit_sha: "51d9ab8",
    latest_commit_msg: "feat(filesystem): support symlink allowlist validation",
    has_unread_update: false,
    seen_version: "2025.3.12",
    deployment_tag: "none",
    local_path: null,
  },
  {
    full_name: "comfyanonymous/ComfyUI",
    description: "The most powerful and modular diffusion model GUI, api and backend.",
    url: "https://github.com/comfyanonymous/ComfyUI",
    stars: 71900,
    language: "Python",
    pushed_at: nowIso(520),
    latest_release_tag: "v0.3.18",
    latest_release_name: "v0.3.18",
    latest_release_url: "https://github.com/comfyanonymous/ComfyUI/releases/tag/v0.3.18",
    latest_release_at: nowIso(530),
    latest_commit_sha: "9f18de1",
    latest_commit_msg: "fix: torch 2.6 weights_only compatibility guard",
    has_unread_update: true,
    seen_version: "v0.3.14",
    deployment_tag: "local",
    local_path: "C:\\Tools\\ComfyUI",
  },
];

let mockLedger: LedgerEntry[] = [
  {
    id: "led-001",
    timestamp: nowIso(95),
    target_id: "winget-ffmpeg",
    target_name: "FFmpeg",
    action: "smoke_test",
    from_version: "7.1",
    to_version: "7.1",
    success: true,
    summary: "冒烟校验通过 (exit 0): ffmpeg version 7.1-essentials_build",
    rollback_cmd: null,
  },
  {
    id: "led-002",
    timestamp: nowIso(340),
    target_id: "winget-blender",
    target_name: "Blender",
    action: "ai_handoff",
    from_version: "4.2.3",
    to_version: "4.3.2",
    success: true,
    summary: "高危加锁项已生成 AI 护航升级单并派发至 Antigravity",
    rollback_cmd: "winget install --id BlenderFoundation.Blender --version 4.2.3 --force",
  },
  {
    id: "led-003",
    timestamp: nowIso(1440),
    target_id: "winget-git",
    target_name: "Git for Windows",
    action: "direct_update",
    from_version: "2.47.0",
    to_version: "2.47.1",
    success: true,
    summary: "直接补丁更新完成并自动通过 git --version 校验",
    rollback_cmd: "winget install --id Git.Git --version 2.47.0 --force",
  },
];

let mockConfig: AppConfig = {
  workspace_roots: ["C:\\Projects"],
  winget_targets: [],
  npm_global_packages: ["@openai/codex", "@anthropic-ai/claude-code", "chrome-devtools-mcp"],
  git_tool_repos: [],
  nas_feed_path: "\\\\NAS\\ops\\vibebox-nas-feed.json",
  github_token: null,
  ai_handoff_mode: "antigravity",
  autostart_enabled: false,
  project_smoke_overrides: {
    MyDotNetApp: "dotnet test --nologo",
    MyWebStudio: "npm run build",
  },
};

function computePreviewReport(): FullScanReport {
  const updates = mockDependencies.filter((d) => d.status === "update_available");
  return {
    dependencies: mockDependencies.map((d) => ({ ...d })),
    projects: mockProjects.map((p) => ({ ...p })),
    scanned_at: new Date().toISOString(),
    summary: {
      total_dependencies: mockDependencies.length,
      safe_updates: updates.filter((d) => d.risk === "safe").length,
      caution_updates: updates.filter((d) => d.risk === "caution").length,
      locked_updates: updates.filter((d) => d.risk === "locked").length,
      up_to_date: mockDependencies.filter((d) => d.status === "up_to_date").length,
      projects_scanned: mockProjects.length,
      high_risk_projects: mockProjects.filter((p) => p.risk === "locked").length,
    },
  };
}

// ---------------------------------------------------------------------------
// Exported Tauri API Wrappers
// ---------------------------------------------------------------------------

export async function scanAll(): Promise<FullScanReport> {
  if (!isTauriEnv()) {
    const runId = `preview-scan-${Date.now()}`;
    emitPreviewLog(runId, "scanner", "info", "浏览器预览模式：正在执行本地环境与依赖模拟体检...");
    await new Promise((r) => setTimeout(r, 320));
    emitPreviewLog(
      runId,
      "scanner",
      "success",
      `体检完成：已扫描 ${mockDependencies.length} 项依赖、${mockProjects.length} 个本地项目。`
    );
    return computePreviewReport();
  }
  return invoke<FullScanReport>("scan_all");
}

export async function fetchStars(): Promise<StarredRepo[]> {
  if (!isTauriEnv()) {
    await new Promise((r) => setTimeout(r, 180));
    return mockStars.map((s) => ({ ...s }));
  }
  return invoke<StarredRepo[]>("fetch_stars");
}

export async function markStarSeen(fullName: string, version: string): Promise<void> {
  if (!isTauriEnv()) {
    mockStars = mockStars.map((s) =>
      s.full_name === fullName
        ? { ...s, has_unread_update: false, seen_version: version }
        : s
    );
    return;
  }
  return invoke<void>("mark_star_seen", { fullName, version });
}

export async function setStarDeployment(
  fullName: string,
  tag: string,
  localPath: string | null
): Promise<void> {
  if (!isTauriEnv()) {
    mockStars = mockStars.map((s) =>
      s.full_name === fullName
        ? { ...s, deployment_tag: tag, local_path: localPath }
        : s
    );
    return;
  }
  return invoke<void>("set_star_deployment", { fullName, tag, localPath });
}

export async function runDirectUpdate(item: DependencyItem): Promise<CommandResult> {
  if (!isTauriEnv()) {
    const runId = `preview-upd-${Date.now()}`;
    emitPreviewLog(
      runId,
      item.id,
      "info",
      `[预览] 开始直接更新 ${item.name} (${item.current_version ?? "?"} -> ${item.latest_version ?? "latest"})`
    );
    emitPreviewLog(runId, item.id, "stdout", `> ${item.provider} upgrade ${item.package_ref}`);
    await new Promise((r) => setTimeout(r, 450));

    const prevVer = item.current_version;
    const nextVer = item.latest_version ?? item.current_version;
    const idx = mockDependencies.findIndex((d) => d.id === item.id);
    if (idx >= 0) {
      mockDependencies[idx] = {
        ...mockDependencies[idx],
        current_version: nextVer,
        status: "up_to_date",
        last_checked: new Date().toISOString(),
      };
    }

    const rollbackCmd =
      item.provider === "winget" && prevVer
        ? `winget install --id ${item.package_ref} --version ${prevVer} --force`
        : null;

    mockLedger = [
      {
        id: `led-${Date.now()}`,
        timestamp: new Date().toISOString(),
        target_id: item.id,
        target_name: item.name,
        action: "direct_update",
        from_version: prevVer,
        to_version: nextVer,
        success: true,
        summary: `[预览] 已更新至 ${nextVer ?? "最新版本"}`,
        rollback_cmd: rollbackCmd,
      },
      ...mockLedger,
    ];

    emitPreviewLog(runId, item.id, "success", `[预览] ${item.name} 更新成功 (${nextVer ?? "latest"})`);
    return {
      run_id: runId,
      target_id: item.id,
      success: true,
      exit_code: 0,
      summary: `${item.name} 已平滑升级至 ${nextVer ?? "最新版本"}`,
      rollback_cmd: rollbackCmd,
    };
  }
  return invoke<CommandResult>("run_direct_update", { item });
}

export async function runSmokeTest(
  targetId: string,
  targetName: string,
  cwd: string | null,
  command: string
): Promise<CommandResult> {
  if (!isTauriEnv()) {
    const runId = `preview-smoke-${Date.now()}`;
    emitPreviewLog(runId, targetId, "info", `[预览] 执行冒烟校验 (${targetName}): ${command}`);
    if (cwd) {
      emitPreviewLog(runId, targetId, "stdout", `cwd: ${cwd}`);
    }
    await new Promise((r) => setTimeout(r, 300));
    emitPreviewLog(runId, targetId, "stdout", `OK — ${targetName} 校验命令返回码 0`);
    emitPreviewLog(runId, targetId, "success", `[预览] ${targetName} 冒烟校验通过`);

    mockLedger = [
      {
        id: `led-${Date.now()}`,
        timestamp: new Date().toISOString(),
        target_id: targetId,
        target_name: targetName,
        action: "smoke_test",
        from_version: null,
        to_version: null,
        success: true,
        summary: `[预览] 冒烟校验通过: ${command}`,
        rollback_cmd: null,
      },
      ...mockLedger,
    ];

    return {
      run_id: runId,
      target_id: targetId,
      success: true,
      exit_code: 0,
      summary: `冒烟校验通过: ${command}`,
      rollback_cmd: null,
    };
  }
  return invoke<CommandResult>("run_smoke_test", {
    targetId,
    targetName,
    cwd,
    command,
  });
}

export async function dispatchAiHandoff(
  items: HandoffRequestItem[],
  projects: WorkspaceProject[],
  extraNote: string | null
): Promise<HandoffResult> {
  if (!isTauriEnv()) {
    const runId = `preview-handoff-${Date.now()}`;
    const names = items
      .map((i) => `${i.name} (${i.current_version ?? "?"} → ${i.latest_version ?? "?"})`)
      .join("、");
    const prompt = [
      "你是 VibeBox 派单接管的升级护航 AI 工程师。请严格遵守项目红线约束，按备份 → 升级 → 冒烟测试 → 回滚预案的顺序处理：",
      "",
      "## 待处理依赖项",
      ...items.map(
        (i) =>
          `- [${i.risk.toUpperCase()}] ${i.name} (${i.provider}: ${i.package_ref}) ${i.current_version ?? "未安装"} -> ${i.latest_version ?? "latest"} | 风险说明: ${i.risk_reason} | 关联项目: ${i.affected_projects.join(", ") || "无"}`
      ),
      "",
      "## 关联本地项目",
      ...projects.map(
        (p) =>
          `- ${p.name} (${p.path}) | 栈: ${p.stack.join(", ")} | 红线: ${p.constraints.join("; ") || "无"}`
      ),
      extraNote ? `\n## 补充说明\n${extraNote}` : "",
    ].join("\n");

    emitPreviewLog(runId, "ai_handoff", "info", `[预览] 已生成 AI 护航升级单，包含 ${items.length} 项依赖：${names}`);
    emitPreviewLog(runId, "ai_handoff", "success", `[预览] 派单模式 (${mockConfig.ai_handoff_mode}) 准备就绪`);

    mockLedger = [
      {
        id: `led-${Date.now()}`,
        timestamp: new Date().toISOString(),
        target_id: items[0]?.id ?? "ai_handoff",
        target_name:
          items.length === 1 ? items[0].name : `${items[0]?.name ?? "批量"} 等 ${items.length} 项`,
        action: "ai_handoff",
        from_version: items[0]?.current_version ?? null,
        to_version: items[0]?.latest_version ?? null,
        success: true,
        summary: `[预览] 已派单给 AI (${mockConfig.ai_handoff_mode}) 安全处理`,
        rollback_cmd: null,
      },
      ...mockLedger,
    ];

    return {
      mode: mockConfig.ai_handoff_mode,
      dispatched: true,
      prompt,
      conversation_id: null,
      message: `预览模式：已生成 ${items.length} 项依赖的 AI 安全升级工单`,
    };
  }
  return invoke<HandoffResult>("dispatch_ai_handoff", {
    items,
    projects,
    extraNote,
  });
}

export async function getLedger(): Promise<LedgerEntry[]> {
  if (!isTauriEnv()) {
    return mockLedger.map((e) => ({ ...e }));
  }
  return invoke<LedgerEntry[]>("get_ledger");
}

export async function getConfig(): Promise<AppConfig> {
  if (!isTauriEnv()) {
    return { ...mockConfig, project_smoke_overrides: { ...mockConfig.project_smoke_overrides } };
  }
  return invoke<AppConfig>("get_config");
}

export async function saveConfig(config: AppConfig): Promise<void> {
  if (!isTauriEnv()) {
    mockConfig = {
      ...config,
      project_smoke_overrides: { ...config.project_smoke_overrides },
    };
    return;
  }
  return invoke<void>("save_config", { config });
}

export async function isAutostartEnabled(): Promise<boolean> {
  if (!isTauriEnv()) {
    return mockConfig.autostart_enabled;
  }
  try {
    return await autostartIsEnabled();
  } catch {
    const cfg = await getConfig();
    return cfg.autostart_enabled;
  }
}

export async function setAutostart(enabled: boolean): Promise<boolean> {
  if (!isTauriEnv()) {
    mockConfig = { ...mockConfig, autostart_enabled: enabled };
    return enabled;
  }
  try {
    return await invoke<boolean>("set_autostart", { enabled });
  } catch {
    if (enabled) {
      await autostartEnable();
    } else {
      await autostartDisable();
    }
    return autostartIsEnabled();
  }
}

export async function onLogEvent(cb: (ev: LogEvent) => void): Promise<() => void> {
  if (!isTauriEnv()) {
    previewLogSubscribers.add(cb);
    return () => {
      previewLogSubscribers.delete(cb);
    };
  }
  const unlisten = await listen<LogEvent>("vibebox://log", (event) => {
    cb(event.payload);
  });
  return unlisten;
}
