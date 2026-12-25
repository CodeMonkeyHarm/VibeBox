import { useState } from "react";
import {
  ArrowRight,
  Bot,
  Check,
  Clock,
  Copy,
  ExternalLink,
  FileJson,
  Globe,
  HardDrive,
  Server,
  Settings,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { openExternalUrl } from "../api";
import { useI18n } from "../i18n";
import type { DependencyItem, ItemStatus, RiskLevel } from "../types";

export interface NasPanelProps {
  items: DependencyItem[];
  nasFeedPath: string | null;
  onHandoffItem: (item: DependencyItem) => void;
  onOpenSettings: () => void;
}

const SAMPLE_NAS_FEED_JSON_ZH = `{
  "generated_at": "2026-04-12T08:00:00Z",
  "source": "wud / komodo / argus (Unraid / fnOS / Synology / QNAP)",
  "items": [
    {
      "id": "nas-immich",
      "name": "Immich Server",
      "provider": "docker",
      "package_ref": "ghcr.io/immich-app/immich-server",
      "current_version": "v1.131.0",
      "latest_version": "v1.132.3",
      "risk": "caution",
      "risk_reason": "涉及 PostgreSQL 向量扩展与相册数据库迁移，升级前建议先备份 pgdata",
      "description": "自托管照片与视频备份服务",
      "backup_hint": "docker compose exec database pg_dumpall -U postgres > immich_backup.sql",
      "homepage": "https://github.com/immich-app/immich/releases"
    }
  ]
}`;

const SAMPLE_NAS_FEED_JSON_EN = `{
  "generated_at": "2026-04-12T08:00:00Z",
  "source": "wud / komodo / argus (Unraid / fnOS / Synology / QNAP)",
  "items": [
    {
      "id": "nas-immich",
      "name": "Immich Server",
      "provider": "docker",
      "package_ref": "ghcr.io/immich-app/immich-server",
      "current_version": "v1.131.0",
      "latest_version": "v1.132.3",
      "risk": "caution",
      "risk_reason": "Includes PostgreSQL vector extension and DB schema migration — back up pgdata before upgrading",
      "description": "Self-hosted photo and video backup service",
      "backup_hint": "docker compose exec database pg_dumpall -U postgres > immich_backup.sql",
      "homepage": "https://github.com/immich-app/immich/releases"
    }
  ]
}`;

const RISK_STYLE: Record<RiskLevel, string> = {
  safe: "text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border-emerald-600/25 dark:border-emerald-400/30",
  caution:
    "text-amber-700 dark:text-amber-300 bg-amber-500/12 border-amber-600/25 dark:border-amber-400/30",
  locked:
    "text-rose-700 dark:text-rose-300 bg-rose-500/12 border-rose-600/25 dark:border-rose-400/30",
};

const STATUS_STYLE: Record<ItemStatus, string> = {
  update_available:
    "border-[#0067c0]/25 bg-[#0067c0]/10 text-[#0067c0] dark:border-[#4cc2ff]/35 dark:bg-[#4cc2ff]/15 dark:text-[#4cc2ff]",
  up_to_date:
    "text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border-emerald-600/25 dark:border-emerald-400/30",
  not_installed:
    "border-slate-900/[0.08] bg-slate-900/[0.04] text-slate-500 dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-neutral-400",
  error:
    "text-rose-700 dark:text-rose-300 bg-rose-500/12 border-rose-600/25 dark:border-rose-400/30",
};

export function NasPanel({
  items,
  nasFeedPath,
  onHandoffItem,
  onOpenSettings,
}: NasPanelProps) {
  const { lang, t } = useI18n();
  const isZh = lang === "zh-CN";
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const sampleJson = isZh ? SAMPLE_NAS_FEED_JSON_ZH : SAMPLE_NAS_FEED_JSON_EN;

  const riskLabelMap: Record<RiskLevel, string> = {
    safe: t.common.safePatch,
    caution: t.common.caution,
    locked: t.common.locked,
  };

  const statusLabelMap: Record<ItemStatus, string> = {
    update_available: t.common.hasUpdate,
    up_to_date: t.common.upToDate,
    not_installed: t.common.notInstalled,
    error: t.common.error,
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(sampleJson);
      setCopiedSnippet(true);
      window.setTimeout(() => setCopiedSnippet(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const updateCount = items.filter((i) => i.status === "update_available").length;

  const onboardingSteps = isZh
    ? [
        "1. 在 Unraid / 飞牛 fnOS / 群晖 / 威联通部署 WUD、Argus 或 Komodo 监控容器镜像更新",
        "2. 选择任一接入方式：开启局域网 WUD (/api/containers) 或 Argus (/api/v1/service/summary) HTTP 接口，或经 Syncthing / SMB 同步本地 JSON 文件",
        "3. 在灵匣「设置」填入 HTTP 地址或 JSON 路径并点击「测试连接」，即可聚合看板并一键派单 AI",
      ]
    : [
        "1. Run WUD, Argus, or Komodo on Unraid, fnOS, Synology, or QNAP to monitor container updates",
        "2. Expose a direct LAN HTTP endpoint (WUD /api/containers or Argus /api/v1/service/summary) OR sync a standard JSON file via Syncthing / SMB",
        "3. Paste the HTTP URL or JSON path in Settings, click Test Connection, and monitor or hand off updates to AI",
      ];

  return (
    <div className="space-y-4">
      {/* Top Status Strip */}
      <div className="fluent-surface flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3.5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-900/[0.08] bg-slate-900/[0.04] text-[#0067c0] dark:border-white/[0.12] dark:bg-white/[0.07] dark:text-[#4cc2ff]">
            <Server className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                {t.nas.title}
              </span>
              {items.length > 0 && (
                <span className="rounded-full border border-[#0067c0]/25 bg-[#0067c0]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#0067c0] dark:border-[#4cc2ff]/35 dark:bg-[#4cc2ff]/15 dark:text-[#4cc2ff]">
                  {isZh
                    ? `${updateCount} 项待更新 / 共 ${items.length} 项服务`
                    : `${updateCount} updates / ${items.length} services`}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-neutral-300/85">
              {isZh
                ? "支持本地 / Syncthing JSON 订阅文件与局域网 HTTP 直连（WUD /api/containers · Argus /api/v1/service/summary）"
                : "Supports local/Syncthing JSON feeds and direct LAN HTTP endpoints (WUD /api/containers · Argus /api/v1/service/summary)"}
            </p>
            <p
              className="mt-0.5 truncate font-mono text-[11px] text-slate-500 dark:text-neutral-400"
              title={nasFeedPath || ""}
            >
              {t.nas.feedPath}
              {isZh ? "：" : ": "}
              {nasFeedPath || t.nas.notConfigured}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="glass-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium"
        >
          <Settings className="h-3.5 w-3.5 text-[#0067c0] dark:text-[#4cc2ff]" />
          {t.nas.goSettings}
        </button>
      </div>

      {/* Items List OR Onboarding Guide */}
      {items.length > 0 ? (
        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
          {items.map((item) => {
            const homepageUrl = item.homepage;
            return (
              <div
                key={item.id}
                className="fluent-card flex flex-col justify-between rounded-xl p-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-[15px] font-semibold text-slate-900 dark:text-neutral-100">
                          {item.name}
                        </h3>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[item.status]}`}
                        >
                          {statusLabelMap[item.status]}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500 dark:text-neutral-400">
                        {item.provider} · {item.package_ref}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${RISK_STYLE[item.risk]}`}
                    >
                      {riskLabelMap[item.risk]}
                    </span>
                  </div>

                  {/* Version Comparison */}
                  <div className="glass-well flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 font-mono text-xs">
                    <span className="text-slate-600 dark:text-neutral-300/85">
                      {item.current_version || (isZh ? "未知版本" : "Unknown")}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#0067c0] dark:text-[#4cc2ff]" />
                    <span className="font-semibold text-[#0067c0] dark:text-[#4cc2ff]">
                      {item.latest_version || item.current_version || "—"}
                    </span>
                    <span className="ml-auto inline-flex items-center gap-1 font-sans text-[11px] text-slate-500 dark:text-neutral-400">
                      <Clock className="h-3 w-3" />
                      {item.last_checked}
                    </span>
                  </div>

                  {item.description && (
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-neutral-300/85">
                      {item.description}
                    </p>
                  )}

                  {item.risk_reason && (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-600/25 bg-amber-500/12 px-3 py-2 text-xs text-amber-800 dark:border-amber-400/30 dark:text-amber-200">
                      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
                      <span className="leading-relaxed">{item.risk_reason}</span>
                    </div>
                  )}

                  {item.backup_hint && (
                    <div className="glass-well rounded-lg px-3 py-2">
                      <div className="mb-1 text-[10px] font-semibold tracking-wide text-slate-500 uppercase dark:text-neutral-400">
                        {t.drawer.backupHint}
                      </div>
                      <code className="block overflow-x-auto whitespace-nowrap font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                        {item.backup_hint}
                      </code>
                    </div>
                  )}
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-900/[0.08] pt-3 dark:border-white/[0.1]">
                  {homepageUrl ? (
                    <a
                      href={homepageUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => {
                        e.preventDefault();
                        void openExternalUrl(homepageUrl);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0067c0] transition hover:underline dark:text-[#4cc2ff]"
                    >
                      <span>{t.common.openLink}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="text-xs text-slate-500 dark:text-neutral-400">
                      {isZh ? "NAS 外部订阅项" : "External NAS feed item"}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => onHandoffItem(item)}
                    className="glass-btn-accent inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs"
                  >
                    <Bot className="h-3.5 w-3.5" />
                    {t.common.aiHandle}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Dual-Theme Glass Onboarding Guide */
        <div className="fluent-surface rounded-xl p-5 sm:p-6">
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0067c0]/25 bg-[#0067c0]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#0067c0] dark:border-[#4cc2ff]/35 dark:bg-[#4cc2ff]/15 dark:text-[#4cc2ff]">
                  <Sparkles className="h-3 w-3" />
                  <span>Unraid · fnOS (飞牛) · Synology (群晖) · QNAP (威联通)</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-600/25 bg-emerald-500/12 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-300">
                  <Globe className="h-3 w-3" />
                  <span>WUD /api/containers</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-violet-600/25 bg-violet-500/12 px-2.5 py-0.5 font-mono text-[11px] font-medium text-violet-700 dark:border-violet-400/30 dark:text-violet-300">
                  <Globe className="h-3 w-3" />
                  <span>Argus /api/v1/service/summary</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-600/25 bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:border-amber-400/30 dark:text-amber-300">
                  <FileJson className="h-3 w-3" />
                  <span>{isZh ? "本地 / Syncthing JSON" : "Local / Syncthing JSON"}</span>
                </span>
              </div>

              <h2 className="text-base font-semibold text-slate-900 dark:text-neutral-100">
                {isZh
                  ? "如何接入你的 NAS（本地 JSON 同步 + 局域网 HTTP 直连双模协议）"
                  : "Connect Any NAS via Local JSON or Direct LAN HTTP Endpoints"}
              </h2>
              <p className="max-w-3xl text-xs leading-relaxed text-slate-600 dark:text-neutral-300/85">
                {isZh
                  ? "灵匣不绑定任何私有 NAS 系统 API，全面兼容 Unraid、飞牛 fnOS、群晖 Synology 与威联通 QNAP。您既可以直连局域网内的 WUD (/api/containers) 或 Argus (/api/v1/service/summary) HTTP 接口，也可以通过 Syncthing / SMB 读取导出的标准 JSON 订阅文件。"
                  : "VibeBox avoids coupling to proprietary NAS OS APIs and works seamlessly across Unraid, fnOS, Synology, and QNAP. Point directly to a LAN HTTP endpoint (WUD /api/containers or Argus /api/v1/service/summary) or read a local/Syncthing/SMB JSON feed file."}
              </p>
            </div>

            {/* 3-Step Architecture Flow */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {onboardingSteps.map((stepText, idx) => (
                <div key={idx} className="fluent-card rounded-xl p-3.5">
                  <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-neutral-100">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0067c0]/15 text-[11px] font-semibold text-[#0067c0] dark:bg-[#4cc2ff]/20 dark:text-[#4cc2ff]">
                      {idx + 1}
                    </span>
                    <span>{isZh ? `步骤 ${idx + 1}` : `Step ${idx + 1}`}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-neutral-300/85">
                    {stepText}
                  </p>
                </div>
              ))}
            </div>

            {/* Direct LAN HTTP Endpoint Examples */}
            <div className="glass-well rounded-xl p-3.5">
              <div className="mb-2 text-xs font-semibold text-slate-900 dark:text-neutral-100">
                {isZh
                  ? "支持的订阅源地址示例（在「设置」中任选一种填入）"
                  : "Supported Feed Source Examples (use any format in Settings)"}
              </div>
              <div className="grid grid-cols-1 gap-2 font-mono text-[11px] md:grid-cols-3">
                <div className="rounded-lg border border-slate-900/[0.08] bg-white/70 px-2.5 py-2 dark:border-white/[0.1] dark:bg-black/25">
                  <div className="font-sans text-[10px] font-semibold text-[#0067c0] dark:text-[#4cc2ff]">
                    WUD (What&apos;s Up Docker)
                  </div>
                  <div className="mt-0.5 truncate text-slate-700 dark:text-neutral-200">
                    http://192.168.1.100:3000/api/containers
                  </div>
                </div>
                <div className="rounded-lg border border-slate-900/[0.08] bg-white/70 px-2.5 py-2 dark:border-white/[0.1] dark:bg-black/25">
                  <div className="font-sans text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                    Argus Release Watcher
                  </div>
                  <div className="mt-0.5 truncate text-slate-700 dark:text-neutral-200">
                    http://192.168.1.100:8080/api/v1/service/summary
                  </div>
                </div>
                <div className="rounded-lg border border-slate-900/[0.08] bg-white/70 px-2.5 py-2 dark:border-white/[0.1] dark:bg-black/25">
                  <div className="font-sans text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                    {isZh ? "本地 / Syncthing / SMB JSON" : "Local / Syncthing / SMB JSON"}
                  </div>
                  <div className="mt-0.5 truncate text-slate-700 dark:text-neutral-200">
                    D:\Sync\vibebox-nas-feed.json
                  </div>
                </div>
              </div>
            </div>

            {/* Expected JSON Snippet */}
            <div className="glass-well overflow-hidden rounded-xl">
              <div className="flex items-center justify-between border-b border-slate-900/[0.08] bg-slate-900/[0.03] px-3.5 py-2 dark:border-white/[0.1] dark:bg-white/[0.04]">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-900 dark:text-neutral-100">
                  <FileJson className="h-3.5 w-3.5 text-[#0067c0] dark:text-[#4cc2ff]" />
                  <span>{t.nas.sampleTitle}</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopySnippet}
                  className="glass-btn inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium"
                >
                  {copiedSnippet ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-300" />
                      {t.common.copied}
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      {t.common.copy}
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-slate-800 dark:text-neutral-200">
                <code>{sampleJson}</code>
              </pre>
            </div>

            {/* Action CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-neutral-300/85">
                <HardDrive className="h-4 w-4 shrink-0 text-[#0067c0] dark:text-[#4cc2ff]" />
                <span>
                  {nasFeedPath
                    ? isZh
                      ? `当前订阅源 (${nasFeedPath}) 暂无有效条目，请前往「设置」点击「测试连接」排查接口或 JSON 格式。`
                      : `No valid items found from (${nasFeedPath}). Open Settings and run Test Connection to verify the URL or JSON file.`
                    : isZh
                      ? "配置好 HTTP 地址或本地 JSON 路径后，下次全局体检将自动聚合您的 NAS 服务列表。"
                      : "Once configured with an HTTP URL or JSON path, the next scan will automatically aggregate your NAS services."}
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenSettings}
                className="glass-btn-accent inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs"
              >
                <Settings className="h-3.5 w-3.5" />
                {t.nas.goSettings}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default NasPanel;
