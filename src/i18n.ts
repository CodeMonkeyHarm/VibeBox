import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type Language = "zh-CN" | "en";
export type ThemeMode = "system" | "light" | "dark";

const STORAGE_KEY = "vibebox.language";
const THEME_STORAGE_KEY = "vibebox.theme";

function detectInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "system" || saved === "light" || saved === "dark") return saved;
    return "system";
  } catch {
    return "system";
  }
}

function getSystemIsDark(): boolean {
  try {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}

function detectInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "zh-CN" || saved === "en") return saved;
    const nav = (navigator.language || "zh-CN").toLowerCase();
    return nav.startsWith("zh") ? "zh-CN" : "en";
  } catch {
    return "zh-CN";
  }
}

export const translations = {
  "zh-CN": {
    brandName: "灵匣",
    brandFull: "灵匣 — 开发者依赖防崩工具箱",
    searchPlaceholder: "搜索依赖、本地项目、GitHub Star 仓库...",
    nav: {
      overview: "首页总览",
      runtime: "系统运行环境",
      creative: "建模与创作",
      ai_cli: "AI CLI 与 MCP",
      projects: "本地项目护航",
      stars: "GitHub Star 雷达",
      nas: "NAS 服务",
      ledger: "更新账本",
      settings: "设置",
    },
    tabs: {
      runtimeTitle: "系统底层与运行环境",
      runtimeSubtitle: "白名单开发运行时与编译器体检，自动标注关联的本地项目红线",
      creativeTitle: "建模与创作工具链",
      creativeSubtitle: "Blender 宿主及扩展生态，跨次版本默认派单 AI 保持多版本并存",
      aiCliTitle: "AI CLI 与本地 MCP 插件",
      aiCliSubtitle: "Vibe Coding 高频工具链与本地 Git MCP 桥接仓库",
    },
    backdrop: {
      acrylic: "亚克力毛玻璃 (Acrylic)",
      mica: "云母透壁纸 (Mica)",
      tabbed: "柔和云母 (Tabbed)",
      switchTooltip: "点击切换玻璃材质",
      switched: "已切换材质：",
    },
    greetings: {
      morning: "早上好，欢迎回来",
      afternoon: "下午好，欢迎回来",
      evening: "晚上好，欢迎回来",
      lateNight: "夜深了，欢迎回来",
    },
    common: {
      rescan: "立即体检",
      scanning: "体检中...",
      aiHandoffAll: "一键派单 AI",
      aiHandoffBatch: "派单给 AI 安全处理",
      selectedPrefix: "已勾选",
      selectedSuffix: "项",
      cancel: "取消",
      update: "更新",
      updating: "更新中...",
      aiHandle: "派单 AI",
      smokeTest: "冒烟校验",
      details: "详情",
      close: "关闭",
      copy: "复制",
      copied: "已复制",
      refresh: "刷新",
      save: "保存设置",
      saving: "保存中...",
      all: "全部",
      hasUpdate: "有更新",
      upToDate: "最新",
      locked: "高危加锁",
      safePatch: "安全补丁",
      caution: "联动慎更",
      notInstalled: "未安装",
      error: "异常",
      noData: "暂无匹配项",
      openLink: "打开链接",
    },
    overview: {
      monitoredDeps: "已监控",
      depsUnit: "项依赖",
      guardedProjects: "个本地护航项目",
      lastScan: "上次体检",
      justNow: "刚刚",
      kpiSafe: "可安全补丁",
      kpiSafeDesc: "支持一键直更并记录回滚账本",
      kpiCaution: "需联动确认",
      kpiCautionDesc: "涉及插件或锁文件兼容性",
      kpiLocked: "高危加锁护航",
      kpiLockedDesc: "禁止盲更 · 仅限 AI 代理处理",
      kpiStars: "GitHub Star 动态",
      kpiStarsDesc: "追踪已标星仓库的新版本与提交",
      pillPending: "待更新",
      pillAllDeps: "全部依赖",
      pillStars: "GitHub Star",
      sectionPending: "待更新依赖",
      sectionAllDeps: "全部受管依赖",
      sectionStars: "GitHub Star 仓库动态",
      clickCardHint: "点击任意卡片展开右侧红线详情与冒烟校验",
      allCleanTitle: "当前宿主机依赖全部处于最新状态",
      allCleanDesc: "没有待处理更新，可切换查看全部依赖或 GitHub Star 雷达",
    },
    drawer: {
      title: "实时执行日志",
      clear: "清空",
      empty: "暂无执行日志。点击「更新」或「冒烟校验」后将在此实时输出。",
      inspectorTitle: "依赖详情与红线护航",
      currentVer: "当前版本",
      latestVer: "可用版本",
      provider: "来源引擎",
      packageRef: "目标标识",
      riskAssessment: "风险评估说明",
      affectedProjects: "关联受影响项目（只读感知）",
      noAffected: "暂未命中本地工作区红线项目",
      backupHint: "更新前备份建议",
      smokeCmd: "配套冒烟校验命令",
      directUpdateBtn: "直接执行安全更新",
      lockedNotice: "此依赖已触发高危加锁保护，已禁用本机一键盲升，请使用下方 AI 安全派单。",
    },
    projects: {
      title: "本地项目只读护航",
      subtitle: "自动静态扫描工作区构建清单，暴露宿主机更新爆炸半径",
      readonlyBanner:
        "只读护航原则：灵匣默认绝不修改任何项目的内部锁定依赖（能跑就不动），仅用于暴露宿主机更新影响面与按需运行只读冒烟体检。",
      filterAll: "全部项目",
      filterLocked: "高危混合编译",
      filterCaution: "中危耦合",
      filterSafe: "稳健",
      lockfile: "已锁版本",
      noLockfile: "无锁文件",
      redlines: "静态识别红线约束",
      smokeLabel: "只读冒烟体检命令",
      runSmoke: "只读冒烟体检",
      runningSmoke: "体检中...",
      internalEntry: "独立入口：派单 AI 评估内部依赖",
      emptyTitle: "暂未扫描到工作区项目",
      emptyDesc: "前往「设置」添加本地工作区根目录即可自动只读扫描",
    },
    stars: {
      title: "GitHub Star 雷达",
      subtitle: "聚合已标星开源项目的最新 Release 与默认分支提交，不错过工具迭代",
      filterAll: "全部",
      filterUnread: "未读新动态",
      filterLocal: "本机已部署",
      filterNas: "NAS 已部署",
      totalPrefix: "共追踪",
      totalSuffix: "个仓库",
      unreadPrefix: "未读",
      markRead: "标记已读",
      seen: "已读",
      deployNone: "仅关注",
      deployLocal: "本机部署",
      deployNas: "NAS 部署",
      aiAnalyze: "派单 AI 分析/更新",
      noRelease: "暂无正式 Release · 最新提交",
    },
    nas: {
      title: "NAS 服务看板",
      subtitle: "轻量化订阅 NAS 容器更新（兼容 Unraid / 飞牛 / 群晖 / 威联通 + WUD / Komodo / Argus）",
      feedPath: "当前订阅源路径",
      notConfigured: "未配置订阅源",
      goSettings: "前往设置配置",
      guideTitle: "如何接入你的 NAS（零侵入轻量协议）",
      guideDesc:
        "灵匣不绑定任何私有 NAS 系统 API，统一通过标准 JSON 订阅文件兼容 Unraid、飞牛 fnOS、群晖、威联通。只需在 NAS 上用 WUD / Komodo / Argus 导出 JSON 并经 Syncthing 或 SMB 共享到本机即可。",
      step1: "1. 在 NAS 部署 WUD / Komodo / Argus 监控 Docker 容器镜像",
      step2: "2. 定时输出标准 JSON 到共享目录或 Syncthing 同步目录",
      step3: "3. 在灵匣「设置」中填入该 JSON 路径即可聚合展示并一键派单 AI",
      sampleTitle: "标准 JSON 订阅源格式示例",
    },
    ledger: {
      title: "更新账本与回滚",
      subtitle: "记录每次直接更新、冒烟体检与 AI 派单历史，随时复制命令一键回滚",
      filterAll: "全部记录",
      filterUpdate: "直接更新",
      filterSmoke: "冒烟体检",
      filterHandoff: "AI 派单",
      success: "成功",
      failed: "失败",
      rollbackLabel: "快速回滚命令",
      copyRollback: "复制回滚命令",
      empty: "暂无更新与体检记录",
    },
    settings: {
      title: "设置",
      subtitle: "管理灵匣的视觉材质、语言、开机自启、扫描工作区与 AI 派单方式",
      sectionAppearance: "外观与语言",
      languageTitle: "界面语言 / Language",
      languageDesc: "中文模式首页显示「灵匣」，英文模式自动显示「VibeBox」",
      themeTitle: "色彩主题模式",
      themeDesc: "浅色模式采用明亮珍珠白毛玻璃，深色模式采用深邃曜石玻璃，支持自动跟随 Windows 11 系统主题",
      themeSystem: "跟随系统",
      themeLight: "浅色模式",
      themeDark: "深色模式",
      backdropTitle: "Windows 11 玻璃材质",
      backdropDesc: "实时切换窗口底层透明玻璃渲染材质（毛玻璃 / 云母）",
      fastModeTitle: "快速模式 (Fast Mode)",
      fastModeDesc: "禁用毛玻璃模糊滤镜与过渡动画，降低低功耗或核显设备的渲染开销",
      sectionStartup: "启动与 AI 派单",
      autostartTitle: "Windows 开机自启",
      autostartDesc: "开机自动静默体检一次并驻留系统托盘，不频繁打扰",
      handoffTitle: "AI Agent 派单模式",
      handoffDesc: "高危或联动更新一键打包上下文交给 AI 安全执行",
      modeAntigravity: "Antigravity 原生直连",
      modeClipboard: "生成通用 Prompt 并复制",
      modeCodex: "Codex / CLI 模式",
      sectionSources: "扫描目录与订阅源",
      workspacesTitle: "只读扫描工作区根目录",
      workspacesDesc: "仅静态读取项目配置文件以标记依赖红线，绝不修改项目文件",
      addWorkspacePlaceholder: "输入工作区路径，例如：C:\\Projects",
      add: "添加",
      npmTitle: "全局 npm AI CLI 监控列表",
      npmDesc: "使用逗号或换行分隔（如 pnpm, @openai/codex）",
      nasTitle: "NAS 订阅源（本地 JSON 路径或 WUD / Argus HTTP 地址）",
      nasPlaceholder: "例如：http://192.168.1.100:3000/api/containers 或 D:\\Sync\\nas.json",
      nasTestBtn: "测试连接",
      nasTesting: "连接测试中...",
      tokenTitle: "GitHub Token 备选填项（可选）",
      tokenDesc: "留空则默认优先复用本机已登录的 gh CLI 凭证",
      savedHint: "配置已保存至 ~/.vibebox/config.toml",
    },
    handoffModal: {
      title: "AI Agent 安全更新派单",
      generating: "正在生成结构化安全更新任务单...",
      dispatchedOk: "已直连唤醒 Antigravity 新会话接管处理",
      dispatchedClipboard: "已生成结构化安全更新任务单，点击下方按钮复制后发给任意 AI Agent",
      convId: "会话 ID",
      copyPrompt: "一键复制完整任务单 Prompt",
    },
    toasts: {
      scanFailed: "扫描失败：",
      updateDone: "更新完成",
      updateIncomplete: "更新未完成",
      smokePass: "冒烟校验通过",
      smokeFail: "冒烟校验未通过",
      projectSmokePass: "只读体检通过",
      projectSmokeFail: "只读体检失败",
      configSaved: "配置已保存到 ~/.vibebox/config.toml",
      autostartOn: "已开启 Windows 开机自启",
      autostartOff: "已关闭开机自启",
    },
  },
  en: {
    brandName: "VibeBox",
    brandFull: "VibeBox — Safe Developer Dependency Toolbox",
    searchPlaceholder: "Search dependencies, local projects, GitHub Stars...",
    nav: {
      overview: "Home",
      runtime: "Runtimes",
      creative: "Creative & 3D",
      ai_cli: "AI CLI & MCP",
      projects: "Project Guard",
      stars: "Star Radar",
      nas: "NAS Services",
      ledger: "Update Ledger",
      settings: "Settings",
    },
    tabs: {
      runtimeTitle: "System Runtimes & Toolchains",
      runtimeSubtitle: "Allowlisted host runtimes with read-only blast-radius project tags",
      creativeTitle: "Creative & 3D Toolchains",
      creativeSubtitle: "Blender host & extensions; cross-minor upgrades route to AI side-by-side workflow",
      aiCliTitle: "AI CLIs & Local MCP Servers",
      aiCliSubtitle: "Fast-moving Vibe Coding CLIs and locally cloned Git MCP bridges",
    },
    backdrop: {
      acrylic: "Acrylic Glass",
      mica: "Mica Backdrop",
      tabbed: "Mica Tabbed",
      switchTooltip: "Cycle glass material",
      switched: "Backdrop switched to: ",
    },
    greetings: {
      morning: "Good morning, welcome back",
      afternoon: "Good afternoon, welcome back",
      evening: "Good evening, welcome back",
      lateNight: "Working late, welcome back",
    },
    common: {
      rescan: "Scan Now",
      scanning: "Scanning...",
      aiHandoffAll: "Send to AI",
      aiHandoffBatch: "Hand Off to AI Safely",
      selectedPrefix: "Selected",
      selectedSuffix: "items",
      cancel: "Cancel",
      update: "Update",
      updating: "Updating...",
      aiHandle: "Ask AI",
      smokeTest: "Smoke Test",
      details: "Details",
      close: "Close",
      copy: "Copy",
      copied: "Copied",
      refresh: "Refresh",
      save: "Save Settings",
      saving: "Saving...",
      all: "All",
      hasUpdate: "Updates",
      upToDate: "Up to date",
      locked: "Locked",
      safePatch: "Safe Patch",
      caution: "Caution",
      notInstalled: "Not Installed",
      error: "Error",
      noData: "No matching items",
      openLink: "Open Link",
    },
    overview: {
      monitoredDeps: "Monitoring",
      depsUnit: "dependencies",
      guardedProjects: "guarded projects",
      lastScan: "Last scan",
      justNow: "Just now",
      kpiSafe: "Safe Patches",
      kpiSafeDesc: "One-click host patch with rollback ledger",
      kpiCaution: "Caution Updates",
      kpiCautionDesc: "Coupled plugins or lockfile compatibility",
      kpiLocked: "Locked Redlines",
      kpiLockedDesc: "Direct update blocked · AI handoff only",
      kpiStars: "GitHub Star Radar",
      kpiStarsDesc: "Track releases & commits across starred repos",
      pillPending: "Updates",
      pillAllDeps: "All Tools",
      pillStars: "GitHub Stars",
      sectionPending: "Pending Updates",
      sectionAllDeps: "All Managed Tools",
      sectionStars: "Starred Repositories",
      clickCardHint: "Click any card to inspect redlines, backups & smoke checks",
      allCleanTitle: "All host dependencies are up to date",
      allCleanDesc: "Switch tabs to browse all monitored tools or check your GitHub Star Radar",
    },
    drawer: {
      title: "Live Execution Log",
      clear: "Clear",
      empty: "No log lines yet. Run an update or smoke check to stream live output.",
      inspectorTitle: "Dependency Inspector & Redlines",
      currentVer: "Installed",
      latestVer: "Available",
      provider: "Provider",
      packageRef: "Target ID / Path",
      riskAssessment: "Risk Assessment",
      affectedProjects: "Affected Local Projects (Read-Only)",
      noAffected: "No workspace redline projects linked",
      backupHint: "Backup Recommendation",
      smokeCmd: "Smoke Check Command",
      directUpdateBtn: "Run Safe Direct Update",
      lockedNotice: "This target is locked against blind updates. Use AI Agent Handoff below.",
    },
    projects: {
      title: "Workspace Project Guard (Read-Only)",
      subtitle: "Static manifest inspection to surface host-runtime blast radius without touching project code",
      readonlyBanner:
        "Read-Only Guard Principle: VibeBox never mutates your project lockfiles or internal dependencies by default. It only reveals host impact and runs optional read-only build/smoke checks.",
      filterAll: "All Projects",
      filterLocked: "High-Risk Multi-Target",
      filterCaution: "Coupled",
      filterSafe: "Stable",
      lockfile: "Lockfile",
      noLockfile: "No Lockfile",
      redlines: "Detected Redline Constraints",
      smokeLabel: "Read-Only Smoke Command",
      runSmoke: "Run Smoke Check",
      runningSmoke: "Running...",
      internalEntry: "Separate Entry: Ask AI to Audit Internal Deps",
      emptyTitle: "No workspace projects detected yet",
      emptyDesc: "Add your workspace root folders in Settings for automatic read-only scanning",
    },
    stars: {
      title: "GitHub Star Radar",
      subtitle: "Aggregates latest Releases and default-branch commits from your starred repositories",
      filterAll: "All",
      filterUnread: "Unread",
      filterLocal: "Local",
      filterNas: "NAS",
      totalPrefix: "Tracking",
      totalSuffix: "repos",
      unreadPrefix: "Unread",
      markRead: "Mark Read",
      seen: "Seen",
      deployNone: "Watching",
      deployLocal: "Local",
      deployNas: "NAS",
      aiAnalyze: "Ask AI to Analyze",
      noRelease: "No formal release · Latest commit",
    },
    nas: {
      title: "NAS Services",
      subtitle: "Lightweight JSON feed compatible with Unraid, fnOS, Synology & QNAP via WUD / Komodo / Argus",
      feedPath: "Feed File Path",
      notConfigured: "Not configured",
      goSettings: "Configure in Settings",
      guideTitle: "Connect Any NAS via Lightweight JSON Feed",
      guideDesc:
        "Instead of coupling to proprietary NAS APIs, VibeBox reads a standard JSON feed exported by WUD, Komodo, or Argus over Syncthing or SMB — works seamlessly with Unraid, fnOS, Synology, and QNAP.",
      step1: "1. Run WUD / Komodo / Argus on your NAS to track Docker image updates",
      step2: "2. Export a standard JSON feed into a Syncthing or SMB shared folder",
      step3: "3. Point VibeBox Settings to that JSON path to monitor & hand off updates",
      sampleTitle: "Standard JSON Feed Schema",
    },
    ledger: {
      title: "Update Ledger & Rollback",
      subtitle: "Audit log of direct updates, smoke checks, and AI handoffs with one-click rollback commands",
      filterAll: "All Entries",
      filterUpdate: "Direct Updates",
      filterSmoke: "Smoke Checks",
      filterHandoff: "AI Handoffs",
      success: "Success",
      failed: "Failed",
      rollbackLabel: "Rollback Command",
      copyRollback: "Copy Rollback",
      empty: "No ledger records yet",
    },
    settings: {
      title: "Settings",
      subtitle: "Configure glass material, language, startup behavior, workspace roots, and AI handoff",
      sectionAppearance: "Appearance & Language",
      languageTitle: "Interface Language / 语言",
      languageDesc: "Displays 'VibeBox' in English mode and '灵匣' in Chinese mode",
      themeTitle: "Color Theme",
      themeDesc: "Luminous pearl glass in Light mode, obsidian glass in Dark mode, or follow Windows 11 automatically",
      themeSystem: "System",
      themeLight: "Light",
      themeDark: "Dark",
      backdropTitle: "Windows 11 Glass Material",
      backdropDesc: "Switch native window translucency live (Acrylic / Mica / Tabbed)",
      fastModeTitle: "Fast Mode",
      fastModeDesc: "Disable blur filters and transitions to minimize GPU and power usage",
      sectionStartup: "Startup & AI Handoff",
      autostartTitle: "Launch at Windows Startup",
      autostartDesc: "Perform one quiet startup check and stay in the system tray",
      handoffTitle: "AI Agent Handoff Mode",
      handoffDesc: "Package risky or coupled updates with full context for an AI coding agent",
      modeAntigravity: "Antigravity Direct",
      modeClipboard: "Copy Structured Prompt",
      modeCodex: "Codex / CLI",
      sectionSources: "Workspaces & Feeds",
      workspacesTitle: "Read-Only Workspace Roots",
      workspacesDesc: "Scanned statically to map runtime impact — never modified automatically",
      addWorkspacePlaceholder: "Enter folder path, e.g. C:\\Projects",
      add: "Add",
      npmTitle: "Global npm AI CLIs",
      npmDesc: "Comma or newline separated (e.g. pnpm, @openai/codex)",
      nasTitle: "NAS Feed (Local JSON Path or WUD / Argus HTTP URL)",
      nasPlaceholder: "e.g. http://192.168.1.100:3000/api/containers or D:\\Sync\\nas.json",
      nasTestBtn: "Test Connection",
      nasTesting: "Testing...",
      tokenTitle: "GitHub Token Fallback (Optional)",
      tokenDesc: "Leave blank to automatically use your authenticated gh CLI",
      savedHint: "Saved to ~/.vibebox/config.toml",
    },
    handoffModal: {
      title: "AI Agent Safe Update Handoff",
      generating: "Building structured safe-update task package...",
      dispatchedOk: "Directly dispatched a new Antigravity conversation",
      dispatchedClipboard: "Structured prompt ready — copy and paste into any AI coding agent",
      convId: "Conversation ID",
      copyPrompt: "Copy Full Handoff Prompt",
    },
    toasts: {
      scanFailed: "Scan failed: ",
      updateDone: "updated successfully",
      updateIncomplete: "update did not complete",
      smokePass: "smoke check passed",
      smokeFail: "smoke check failed",
      projectSmokePass: "read-only check passed",
      projectSmokeFail: "read-only check failed",
      configSaved: "Settings saved to ~/.vibebox/config.toml",
      autostartOn: "Windows autostart enabled",
      autostartOff: "Windows autostart disabled",
    },
  },
} as const;

export type TranslationBundle = (typeof translations)["zh-CN"] | (typeof translations)["en"];

interface I18nContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  toggleLang: () => void;
  themeMode: ThemeMode;
  resolvedTheme: "light" | "dark";
  setThemeMode: (next: ThemeMode) => void;
  cycleThemeMode: () => void;
  t: TranslationBundle;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(detectInitialLanguage);
  const [themeMode, setThemeModeState] = useState<ThemeMode>(detectInitialTheme);
  const [systemDark, setSystemDark] = useState<boolean>(getSystemIsDark);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  const resolvedTheme: "light" | "dark" =
    themeMode === "system" ? (systemDark ? "dark" : "light") : themeMode;

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === "zh-CN" ? "en" : "zh-CN");
  }, [lang, setLang]);

  const setThemeMode = useCallback((next: ThemeMode) => {
    setThemeModeState(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const cycleThemeMode = useCallback(() => {
    const order: ThemeMode[] = ["system", "light", "dark"];
    const next = order[(order.indexOf(themeMode) + 1) % order.length];
    setThemeMode(next);
  }, [setThemeMode, themeMode]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = translations[lang].brandName;
  }, [lang]);

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === "dark") {
      root.classList.add("dark");
      root.dataset.theme = "dark";
    } else {
      root.classList.remove("dark");
      root.dataset.theme = "light";
    }
  }, [resolvedTheme]);

  return React.createElement(
    I18nContext.Provider,
    {
      value: {
        lang,
        setLang,
        toggleLang,
        themeMode,
        resolvedTheme,
        setThemeMode,
        cycleThemeMode,
        t: translations[lang],
      },
    },
    children
  );
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within LanguageProvider");
  }
  return ctx;
}
