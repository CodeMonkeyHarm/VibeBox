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
import { useI18n } from "./i18n";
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

export default function App() {
  const { t, lang, themeMode, resolvedTheme } = useI18n();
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
        await api.setWindowBackdrop(material, themeMode);
        showToast(`${t.backdrop.switched}${t.backdrop[material]}`, "ok");
      } catch (err) {
        showToast(`${String(err)}`, "err");
      }
    },
    [showToast, t.backdrop, themeMode]
  );

  useEffect(() => {
    void api.setWindowBackdrop(backdrop, resolvedTheme).catch(() => {});
  }, [backdrop, resolvedTheme]);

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
      showToast(`${t.toasts.scanFailed}${String(err)}`, "err");
    } finally {
      setScanning(false);
    }
  }, [showToast, t.toasts.scanFailed]);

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
      showToast(String(err), "err");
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
          showToast(`${item.name} ${t.toasts.updateDone}`, "ok");
          await refreshScan();
        } else {
          showToast(res.summary || `${item.name} ${t.toasts.updateIncomplete}`, "err");
        }
        await refreshLedger();
      } catch (err) {
        showToast(String(err), "err");
      } finally {
        setBusy(item.id, false);
      }
    },
    [refreshLedger, refreshScan, setBusy, showToast, t.toasts.updateDone, t.toasts.updateIncomplete]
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
          `${item.name} ${res.success ? t.toasts.smokePass : t.toasts.smokeFail}`,
          res.success ? "ok" : "err"
        );
        await refreshLedger();
      } catch (err) {
        showToast(String(err), "err");
      } finally {
        setBusy(item.id, false);
      }
    },
    [refreshLedger, setBusy, showToast, t.toasts.smokeFail, t.toasts.smokePass]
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
          `${project.name} ${res.success ? t.toasts.projectSmokePass : t.toasts.projectSmokeFail}`,
          res.success ? "ok" : "err"
        );
        await refreshLedger();
      } catch (err) {
        showToast(String(err), "err");
      } finally {
        setBusy(project.id, false);
      }
    },
    [refreshLedger, setBusy, showToast, t.toasts.projectSmokeFail, t.toasts.projectSmokePass]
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
          message: String(err),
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
        name: lang === "en" ? `${project.name} (Internal Deps Audit)` : `${project.name}（项目内部依赖评估）`,
        provider: "project_internal",
        package_ref: project.path,
        current_version: project.stack.join(" / "),
        latest_version: lang === "en" ? "Isolated Branch Audit" : "隔离分支评估",
        risk: project.risk,
        risk_reason:
          project.constraints.join("; ") ||
          (lang === "en"
            ? "Evaluate internal dependencies strictly inside an isolated Git Worktree."
            : "项目内部封装依赖默认不改动，请仅在独立 Git Worktree 中评估与测试"),
        affected_projects: [project.name],
        backup_hint:
          lang === "en"
            ? "Never modify the main branch directly; use an isolated Git Worktree."
            : "严禁直接修改主分支，务必创建独立 Git Worktree 沙盒分支",
        smoke_cmd: project.smoke_cmd,
      };
      void triggerHandoff(
        [req],
        lang === "en"
          ? `Explicit user request to audit internal dependencies in an isolated Git Worktree without touching ${project.path}.`
          : `这是用户从「高级独立入口」发起的项目内部依赖升级评估请求。请严格遵守：先建隔离 Git Worktree，绝对不要直接污染主工作区 ${project.path}。`
      );
    },
    [lang, triggerHandoff]
  );

  const handleHandoffStar = useCallback(
    (repo: StarredRepo) => {
      const ver = repo.latest_release_tag ?? repo.latest_commit_sha ?? "latest";
      const req: HandoffRequestItem = {
        id: `star-${repo.full_name}`,
        name: repo.full_name,
        provider: "github_star",
        package_ref: repo.local_path ?? repo.url,
        current_version: repo.seen_version ?? (lang === "en" ? "Unseen" : "未记录"),
        latest_version: ver,
        risk: repo.deployment_tag === "none" ? "safe" : "caution",
        risk_reason:
          repo.deployment_tag === "local"
            ? lang === "en"
              ? `Deployed locally (${repo.local_path ?? "local"}). Review release notes/diff before updating.`
              : `已标记为本机部署 (${repo.local_path ?? "本地"})，请先阅读最新 Release Notes / Diff 评估兼容性再更新`
            : repo.deployment_tag === "nas"
            ? lang === "en"
              ? "Deployed on NAS. Summarize breaking changes and provide safe Docker/Compose upgrade steps."
              : "已标记为 NAS 部署，请分析最新 Release 变更并给出安全的 Docker/Compose 更新步骤"
            : lang === "en"
            ? "Starred repo update. Summarize latest release highlights."
            : "GitHub Star 关注项目，请总结最新 Release 变化并评估是否值得本地试用或升级",
        affected_projects: [],
        backup_hint: repo.local_path ? `git status: ${repo.local_path}` : null,
        smoke_cmd: null,
      };
      void triggerHandoff([req], `Repo URL: ${repo.url}`);
    },
    [lang, triggerHandoff]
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
        showToast(String(err), "err");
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
        showToast(String(err), "err");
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
        showToast(t.toasts.configSaved, "ok");
        await refreshScan();
      } catch (err) {
        showToast(String(err), "err");
      } finally {
        setConfigSaving(false);
      }
    },
    [refreshScan, showToast, t.toasts.configSaved]
  );

  const handleToggleAutostart = useCallback(
    async (enabled: boolean) => {
      try {
        const state = await api.setAutostart(enabled);
        setConfig((prev) => (prev ? { ...prev, autostart_enabled: state } : prev));
        showToast(state ? t.toasts.autostartOn : t.toasts.autostartOff, "ok");
      } catch (err) {
        showToast(String(err), "err");
      }
    },
    [showToast, t.toasts.autostartOff, t.toasts.autostartOn]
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
    "flex flex-col h-screen w-screen overflow-hidden text-slate-900 dark:text-neutral-100 select-none",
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
          <main className="flex-1 overflow-y-auto px-6 py-5 pb-20 select-text">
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
                title={t.tabs.runtimeTitle}
                subtitle={t.tabs.runtimeSubtitle}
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
                title={t.tabs.creativeTitle}
                subtitle={t.tabs.creativeSubtitle}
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
                title={t.tabs.aiCliTitle}
                subtitle={t.tabs.aiCliSubtitle}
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
              <span className="text-xs text-slate-800 dark:text-neutral-100 font-medium pl-1">
                {t.common.selectedPrefix}{" "}
                <span className="text-[#0067c0] dark:text-[#4cc2ff] font-bold">
                  {selectedItems.length}
                </span>{" "}
                {t.common.selectedSuffix}
              </span>
              <button
                onClick={() => handleHandoffDependencies(selectedItems)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full glass-btn-accent text-xs"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {t.common.aiHandoffBatch}
              </button>
              <button
                onClick={() => setSelectedIds(new Set())}
                className="text-xs text-slate-500 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white px-2 py-1"
              >
                {t.common.cancel}
              </button>
            </div>
          )}

          {/* Toast */}
          {toast && (
            <div
              className={`fixed top-14 right-5 z-50 px-3.5 py-2 rounded-xl text-xs font-medium fluent-surface ${
                toast.kind === "ok"
                  ? "border-emerald-500/40 text-emerald-700 dark:text-emerald-200"
                  : "border-rose-500/40 text-rose-700 dark:text-rose-200"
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
