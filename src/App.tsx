import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import type {
  AppConfig,
  DependencyItem,
  FullScanReport,
  HandoffRequestItem,
  HandoffResult,
  LedgerEntry,
  LogEvent,
  NavTab,
  StarredRepo,
  WorkspaceProject,
} from "./types";
import * as api from "./api";
import type { GlassBackdrop } from "./api";
import { TitleBar } from "./components/TitleBar";
import { Sidebar } from "./components/Sidebar";
import { OverviewPanel } from "./components/OverviewPanel";
import { DependencyGrid } from "./components/DependencyGrid";
import { ProjectsPanel } from "./components/ProjectsPanel";
import { StarRadarPanel } from "./components/StarRadarPanel";
import { NasPanel } from "./components/NasPanel";
import { LedgerPanel } from "./components/LedgerPanel";
import { SettingsPanel } from "./components/SettingsPanel";
import { LogDrawer } from "./components/LogDrawer";
import { HandoffModal } from "./components/HandoffModal";

function depToHandoff(item: DependencyItem): HandoffRequestItem {
  return {
    id: item.id,
    name: item.name,
    provider: item.provider,
    package_ref: item.package_ref,
    current_version: item.current_version,
    latest_version: item.latest_version,
    risk: item.risk,
    risk_reason: item.risk_reason,
    affected_projects: item.affected_projects,
    backup_hint: item.backup_hint,
    smoke_cmd: item.smoke_cmd,
  };
}

const BACKDROP_ORDER: GlassBackdrop[] = ["acrylic", "mica", "tabbed"];
const BACKDROP_LABELS: Record<GlassBackdrop, string> = {
  acrylic: "亚克力毛玻璃 (Acrylic)",
  mica: "云母透壁纸 (Mica)",
  tabbed: "柔和云母 (Tabbed)",
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [backdrop, setBackdrop] = useState<GlassBackdrop>("acrylic");
  const [fastMode, setFastMode] = useState(false);

  const [report, setReport] = useState<FullScanReport | null>(null);
  const [stars, setStars] = useState<StarredRepo[]>([]);
  const [starsLoading, setStarsLoading] = useState(false);
  const [starsError, setStarsError] = useState<string | null>(null);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [configSaving, setConfigSaving] = useState(false);

  const [scanning, setScanning] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());

  const [logs, setLogs] = useState<LogEvent[]>([]);
  const [logOpen, setLogOpen] = useState(false);

  const [handoffResult, setHandoffResult] = useState<HandoffResult | null>(null);
  const [handoffLoading, setHandoffLoading] = useState(false);
  const [handoffOpen, setHandoffOpen] = useState(false);

  const [toast, setToast] = useState<{ text: string; kind: "ok" | "err" } | null>(null);

  const showToast = useCallback((text: string, kind: "ok" | "err" = "ok") => {
    setToast({ text, kind });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  }, []);

  const handleChangeBackdrop = useCallback(
    async (material: GlassBackdrop) => {
      setBackdrop(material);
      try {
        await api.setWindowBackdrop(material);
        showToast(`已切换材质：${BACKDROP_LABELS[material]}`, "ok");
      } catch (err) {
        showToast(`材质切换失败: ${String(err)}`, "err");
      }
    },
    [showToast]
  );

  const handleCycleBackdrop = useCallback(() => {
    const idx = BACKDROP_ORDER.indexOf(backdrop);
    const next = BACKDROP_ORDER[(idx + 1) % BACKDROP_ORDER.length];
    void handleChangeBackdrop(next);
  }, [backdrop, handleChangeBackdrop]);

  const refreshScan = useCallback(async () => {
    setScanning(true);
    try {
      const data = await api.scanAll();
      setReport(data);
    } catch (err) {
      showToast(`扫描失败: ${String(err)}`, "err");
    } finally {
      setScanning(false);
    }
  }, [showToast]);

  const refreshStars = useCallback(async () => {
    setStarsLoading(true);
    setStarsError(null);
    try {
      const data = await api.fetchStars();
      setStars(data);
    } catch (err) {
      setStarsError(String(err));
    } finally {
      setStarsLoading(false);
    }
  }, []);

  const refreshLedger = useCallback(async () => {
    try {
      const entries = await api.getLedger();
      setLedger(entries);
    } catch {
      // ignore empty ledger
    }
  }, []);

  const refreshConfig = useCallback(async () => {
    try {
      const cfg = await api.getConfig();
      setConfig(cfg);
    } catch (err) {
      showToast(`加载配置失败: ${String(err)}`, "err");
    }
  }, [showToast]);

  useEffect(() => {
    void refreshConfig();
    void refreshScan();
    void refreshStars();
    void refreshLedger();
  }, [refreshConfig, refreshScan, refreshStars, refreshLedger]);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void api
      .onLogEvent((ev) => {
        setLogs((prev) => [...prev.slice(-400), ev]);
      })
      .then((fn) => {
        unlisten = fn;
      });
    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const setBusy = useCallback((id: string, active: boolean) => {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (active) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const handleDirectUpdate = useCallback(
    async (item: DependencyItem) => {
      setBusy(item.id, true);
      setLogOpen(true);
      try {
        const res = await api.runDirectUpdate(item);
        if (res.success) {
          showToast(`${item.name} 更新完成`, "ok");
          await refreshScan();
        } else {
          showToast(res.summary || `${item.name} 更新未完成`, "err");
        }
        await refreshLedger();
      } catch (err) {
        showToast(`更新异常: ${String(err)}`, "err");
      } finally {
        setBusy(item.id, false);
      }
    },
    [refreshLedger, refreshScan, setBusy, showToast]
  );

  const handleSmokeDependency = useCallback(
    async (item: DependencyItem) => {
      if (!item.smoke_cmd) return;
      setBusy(item.id, true);
      setLogOpen(true);
      try {
        const cwd = item.provider === "git_repo" ? item.package_ref : null;
        const res = await api.runSmokeTest(item.id, item.name, cwd, item.smoke_cmd);
        showToast(
          res.success ? `${item.name} 冒烟校验通过` : `${item.name} 冒烟校验未通过`,
          res.success ? "ok" : "err"
        );
        await refreshLedger();
      } catch (err) {
        showToast(`冒烟执行异常: ${String(err)}`, "err");
      } finally {
        setBusy(item.id, false);
      }
    },
    [refreshLedger, setBusy, showToast]
  );

  const handleSmokeProject = useCallback(
    async (project: WorkspaceProject) => {
      if (!project.smoke_cmd) return;
      setBusy(project.id, true);
      setLogOpen(true);
      try {
        const res = await api.runSmokeTest(
          project.id,
          project.name,
          project.path,
          project.smoke_cmd
        );
        showToast(
          res.success ? `${project.name} 只读体检通过` : `${project.name} 只读体检失败`,
          res.success ? "ok" : "err"
        );
        await refreshLedger();
      } catch (err) {
        showToast(`体检异常: ${String(err)}`, "err");
      } finally {
        setBusy(project.id, false);
      }
    },
    [refreshLedger, setBusy, showToast]
  );

  const triggerHandoff = useCallback(
    async (items: HandoffRequestItem[], extraNote: string | null = null) => {
      if (items.length === 0) return;
      setHandoffOpen(true);
      setHandoffLoading(true);
      setHandoffResult(null);
      try {
        const res = await api.dispatchAiHandoff(
          items,
          report?.projects ?? [],
          extraNote
        );
        setHandoffResult(res);
        await refreshLedger();
      } catch (err) {
        setHandoffResult({
          mode: config?.ai_handoff_mode ?? "clipboard",
          dispatched: false,
          prompt: "",
          conversation_id: null,
          message: `派单失败: ${String(err)}`,
        });
      } finally {
        setHandoffLoading(false);
      }
    },
    [config?.ai_handoff_mode, refreshLedger, report?.projects]
  );

  const handleHandoffDependencies = useCallback(
    (items: DependencyItem[]) => {
      void triggerHandoff(items.map(depToHandoff));
    },
    [triggerHandoff]
  );

  const handleHandoffProjectInternal = useCallback(
    (project: WorkspaceProject) => {
      const req: HandoffRequestItem = {
        id: `project-internal-${project.id}`,
        name: `${project.name}（项目内部依赖评估）`,
        provider: "project_internal",
        package_ref: project.path,
        current_version: project.stack.join(" / "),
        latest_version: "隔离分支评估",
        risk: project.risk,
        risk_reason:
          project.constraints.join("；") ||
          "项目内部封装依赖默认不改动，请仅在独立 Git Worktree 中评估与测试",
        affected_projects: [project.name],
        backup_hint: "严禁直接修改主分支，务必创建独立 Git Worktree 沙盒分支",
        smoke_cmd: project.smoke_cmd,
      };
      void triggerHandoff(
        [req],
        `这是用户从「高级独立入口」发起的项目内部依赖升级评估请求。请严格遵守：先建隔离 Git Worktree，绝对不要直接污染主工作区 ${project.path}。`
      );
    },
    [triggerHandoff]
  );

  const handleHandoffStar = useCallback(
    (repo: StarredRepo) => {
      const ver = repo.latest_release_tag ?? repo.latest_commit_sha ?? "latest";
      const req: HandoffRequestItem = {
        id: `star-${repo.full_name}`,
        name: repo.full_name,
        provider: "github_star",
        package_ref: repo.local_path ?? repo.url,
        current_version: repo.seen_version ?? "未记录",
        latest_version: ver,
        risk: repo.deployment_tag === "none" ? "safe" : "caution",
        risk_reason:
          repo.deployment_tag === "local"
            ? `已标记为本机部署 (${repo.local_path ?? "本地"})，请先阅读最新 Release Notes / Diff 评估兼容性再更新`
            : repo.deployment_tag === "nas"
            ? "已标记为 NAS 部署，请分析最新 Release 变更并给出安全的 Docker/Compose 更新步骤"
            : "GitHub Star 关注项目，请总结最新 Release 变化并评估是否值得本地试用或升级",
        affected_projects: [],
        backup_hint: repo.local_path ? `建议先检查 ${repo.local_path} 的 git status` : null,
        smoke_cmd: null,
      };
      void triggerHandoff([req], `仓库地址：${repo.url}`);
    },
    [triggerHandoff]
  );

  const handleMarkStarSeen = useCallback(
    async (repo: StarredRepo) => {
      const version = repo.latest_release_tag ?? repo.latest_commit_sha ?? repo.pushed_at;
      try {
        await api.markStarSeen(repo.full_name, version);
        setStars((prev) =>
          prev.map((s) =>
            s.full_name === repo.full_name
              ? { ...s, has_unread_update: false, seen_version: version }
              : s
          )
        );
      } catch (err) {
        showToast(`标记已读失败: ${String(err)}`, "err");
      }
    },
    [showToast]
  );

  const handleSetStarDeployment = useCallback(
    async (repo: StarredRepo, tag: string) => {
      try {
        await api.setStarDeployment(repo.full_name, tag, repo.local_path);
        setStars((prev) =>
          prev.map((s) =>
            s.full_name === repo.full_name ? { ...s, deployment_tag: tag } : s
          )
        );
      } catch (err) {
        showToast(`更新部署标签失败: ${String(err)}`, "err");
      }
    },
    [showToast]
  );

  const handleSaveConfig = useCallback(
    async (next: AppConfig) => {
      setConfigSaving(true);
      try {
        await api.saveConfig(next);
        setConfig(next);
        showToast("配置已保存到 ~/.vibebox/config.toml", "ok");
        await refreshScan();
      } catch (err) {
        showToast(`保存配置失败: ${String(err)}`, "err");
      } finally {
        setConfigSaving(false);
      }
    },
    [refreshScan, showToast]
  );

  const handleToggleAutostart = useCallback(
    async (enabled: boolean) => {
      try {
        const state = await api.setAutostart(enabled);
        setConfig((prev) => (prev ? { ...prev, autostart_enabled: state } : prev));
        showToast(state ? "已开启 Windows 开机自启" : "已关闭开机自启", "ok");
      } catch (err) {
        showToast(`切换开机自启失败: ${String(err)}`, "err");
      }
    },
    [showToast]
  );

  const dependencies = report?.dependencies ?? [];
  const projects = report?.projects ?? [];

  const updateCounts = useMemo(() => {
    const counts: Record<string, number> = {
      overview: 0,
      runtime: 0,
      creative: 0,
      ai_cli: 0,
      nas: 0,
    };
    for (const d of dependencies) {
      if (d.status === "update_available") {
        counts.overview += 1;
        counts[d.category] = (counts[d.category] ?? 0) + 1;
      }
    }
    return counts;
  }, [dependencies]);

  const unreadStars = useMemo(
    () => stars.filter((s) => s.has_unread_update).length,
    [stars]
  );

  const selectedItems = useMemo(
    () => dependencies.filter((d) => selectedIds.has(d.id)),
    [dependencies, selectedIds]
  );

  const runtimeItems = useMemo(
    () => dependencies.filter((d) => d.category === "runtime"),
    [dependencies]
  );
  const creativeItems = useMemo(
    () => dependencies.filter((d) => d.category === "creative"),
    [dependencies]
  );
  const aiCliItems = useMemo(
    () => dependencies.filter((d) => d.category === "ai_cli"),
    [dependencies]
  );
  const nasItems = useMemo(
    () => dependencies.filter((d) => d.category === "nas"),
    [dependencies]
  );

  const shellClasses = [
    "flex flex-col h-screen w-screen overflow-hidden text-neutral-100 select-none",
    api.isTauriEnv() ? "glass-shell" : "browser-glass-fallback",
    fastMode ? "fast-mode" : "",
  ].join(" ");

  return (
    <div className={shellClasses}>
      <TitleBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={() => setSidebarCollapsed((v) => !v)}
        backdrop={backdrop}
        onCycleBackdrop={handleCycleBackdrop}
        scanning={scanning}
        onRescan={() => {
          void refreshScan();
          void refreshStars();
        }}
        logCount={logs.length}
        logOpen={logOpen}
        onToggleLog={() => setLogOpen((v) => !v)}
      />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          collapsed={sidebarCollapsed}
          updateCounts={updateCounts}
          unreadStars={unreadStars}
        />

        <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative glass-canvas rounded-tl-xl">
          <main className="flex-1 overflow-y-auto px-6 py-5 pb-24 select-text">
            {activeTab === "overview" && (
              <OverviewPanel
                report={report}
                stars={stars}
                scanning={scanning}
                searchQuery={searchQuery}
                selectedIds={selectedIds}
                busyIds={busyIds}
                onToggleSelect={toggleSelect}
                onDirectUpdate={handleDirectUpdate}
                onSmokeTest={handleSmokeDependency}
                onHandoffItems={handleHandoffDependencies}
                onHandoffStar={handleHandoffStar}
                onMarkStarSeen={(r) => void handleMarkStarSeen(r)}
                onNavigate={setActiveTab}
                onRescan={() => {
                  void refreshScan();
                  void refreshStars();
                }}
              />
            )}

            {activeTab === "runtime" && (
              <DependencyGrid
                title="系统底层与运行环境"
                subtitle="白名单开发运行时与编译器体检，自动标注关联的本地项目红线"
                items={runtimeItems}
                searchQuery={searchQuery}
                selectedIds={selectedIds}
                busyIds={busyIds}
                onToggleSelect={toggleSelect}
                onDirectUpdate={handleDirectUpdate}
                onSmokeTest={handleSmokeDependency}
                onHandoffSingle={(item) => handleHandoffDependencies([item])}
              />
            )}

            {activeTab === "creative" && (
              <DependencyGrid
                title="建模与创作工具链"
                subtitle="Blender 宿主及扩展生态，跨次版本默认派单 AI 保持多版本并存"
                items={creativeItems}
                searchQuery={searchQuery}
                selectedIds={selectedIds}
                busyIds={busyIds}
                onToggleSelect={toggleSelect}
                onDirectUpdate={handleDirectUpdate}
                onSmokeTest={handleSmokeDependency}
                onHandoffSingle={(item) => handleHandoffDependencies([item])}
              />
            )}

            {activeTab === "ai_cli" && (
              <DependencyGrid
                title="AI CLI 与本地 MCP 插件"
                subtitle="Vibe Coding 高频工具链与本地 Git MCP 桥接仓库"
                items={aiCliItems}
                searchQuery={searchQuery}
                selectedIds={selectedIds}
                busyIds={busyIds}
                onToggleSelect={toggleSelect}
                onDirectUpdate={handleDirectUpdate}
                onSmokeTest={handleSmokeDependency}
                onHandoffSingle={(item) => handleHandoffDependencies([item])}
              />
            )}

            {activeTab === "projects" && (
              <ProjectsPanel
                projects={projects}
                searchQuery={searchQuery}
                busyIds={busyIds}
                onRunSmoke={handleSmokeProject}
                onHandoffProjectInternal={handleHandoffProjectInternal}
              />
            )}

            {activeTab === "stars" && (
              <StarRadarPanel
                stars={stars}
                loading={starsLoading}
                error={starsError}
                searchQuery={searchQuery}
                onRefresh={() => void refreshStars()}
                onMarkSeen={(r) => void handleMarkStarSeen(r)}
                onSetDeployment={(r, tag) => void handleSetStarDeployment(r, tag)}
                onHandoffStar={handleHandoffStar}
              />
            )}

            {activeTab === "nas" && (
              <NasPanel
                items={nasItems}
                nasFeedPath={config?.nas_feed_path ?? null}
                onHandoffItem={(item) => handleHandoffDependencies([item])}
                onOpenSettings={() => setActiveTab("settings")}
              />
            )}

            {activeTab === "ledger" && (
              <LedgerPanel
                entries={ledger}
                onRefresh={() => void refreshLedger()}
              />
            )}

            {activeTab === "settings" && (
              <SettingsPanel
                config={config}
                saving={configSaving}
                backdrop={backdrop}
                fastMode={fastMode}
                onChangeBackdrop={(m) => void handleChangeBackdrop(m)}
                onToggleFastMode={setFastMode}
                onSave={(next) => void handleSaveConfig(next)}
                onToggleAutostart={(en) => void handleToggleAutostart(en)}
              />
            )}
          </main>

          {/* Floating Batch AI Handoff Bar */}
          {selectedItems.length > 0 && (
            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-4 py-2 rounded-full fluent-surface shadow-2xl">
              <span className="text-xs text-neutral-200 font-medium pl-1">
                已勾选 <span className="text-[#4cc2ff] font-bold">{selectedItems.length}</span> 项
              </span>
              <button
                onClick={() => handleHandoffDependencies(selectedItems)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full glass-btn-accent text-xs"
              >
                <Sparkles className="w-3.5 h-3.5" />
                派单给 AI 安全处理
              </button>
              <button
                onClick={() => setSelectedIds(new Set())}
                className="text-xs text-neutral-400 hover:text-white px-2 py-1"
              >
                取消
              </button>
            </div>
          )}

          {/* Toast */}
          {toast && (
            <div
              className={`fixed top-14 right-5 z-50 px-3.5 py-2 rounded-xl text-xs font-medium fluent-surface ${
                toast.kind === "ok"
                  ? "border-emerald-400/35 text-emerald-200"
                  : "border-rose-400/35 text-rose-200"
              }`}
            >
              {toast.text}
            </div>
          )}

          <LogDrawer
            logs={logs}
            open={logOpen}
            onToggle={() => setLogOpen((v) => !v)}
            onClear={() => setLogs([])}
          />

          {handoffOpen && (
            <HandoffModal
              result={handoffResult}
              loading={handoffLoading}
              onClose={() => setHandoffOpen(false)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
