import { useState } from "react";
import {
  ArrowRight,
  Bot,
  Check,
  Clock,
  Copy,
  FileJson,
  HardDrive,
  Server,
  Settings,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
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
  safe: "border-emerald-400/30 bg-emerald-500/15 text-emerald-200",
  caution: "border-amber-400/30 bg-amber-500/15 text-amber-200",
  locked: "border-rose-400/30 bg-rose-500/15 text-rose-200",
};

const STATUS_STYLE: Record<ItemStatus, string> = {
  update_available: "border-[#4cc2ff]/35 bg-[#4cc2ff]/15 text-[#7cd4ff]",
  up_to_date: "border-emerald-400/30 bg-emerald-500/15 text-emerald-200",
  not_installed: "border-white/[0.12] bg-white/[0.06] text-neutral-300/85",
  error: "border-rose-400/30 bg-rose-500/15 text-rose-200",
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

  return (
    <div className="space-y-4">
      {/* Top Status Strip */}
      <div className="fluent-surface flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3.5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.12] bg-white/[0.07] text-[#4cc2ff]">
            <Server className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-white">{t.nas.title}</span>
              {items.length > 0 && (
                <span className="rounded-full border border-[#4cc2ff]/35 bg-[#4cc2ff]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#7cd4ff]">
                  {isZh
                    ? `${updateCount} 项待更新 / 共 ${items.length} 项服务`
                    : `${updateCount} updates / ${items.length} services`}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-neutral-300/85">{t.nas.subtitle}</p>
            <p
              className="mt-0.5 truncate font-mono text-[11px] text-neutral-300/85"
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
          <Settings className="h-3.5 w-3.5 text-[#4cc2ff]" />
          {t.nas.goSettings}
        </button>
      </div>

      {/* Items List OR Onboarding Guide */}
      {items.length > 0 ? (
        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
          {items.map((item) => {
            return (
              <div
                key={item.id}
                className="fluent-card flex flex-col justify-between rounded-xl p-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-[15px] font-semibold text-white">
                          {item.name}
                        </h3>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[item.status]}`}
                        >
                          {statusLabelMap[item.status]}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-neutral-300/85">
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
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.1] bg-black/40 px-3 py-2 font-mono text-xs">
                    <span className="text-neutral-300/85">
                      {item.current_version || (isZh ? "未知版本" : "Unknown")}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#4cc2ff]" />
                    <span className="font-semibold text-[#7cd4ff]">
                      {item.latest_version || item.current_version || "—"}
                    </span>
                    <span className="ml-auto inline-flex items-center gap-1 font-sans text-[11px] text-neutral-300/85">
                      <Clock className="h-3 w-3" />
                      {item.last_checked}
                    </span>
                  </div>

                  {item.description && (
                    <p className="text-xs leading-relaxed text-neutral-200">{item.description}</p>
                  )}

                  {item.risk_reason && (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-400/25 bg-amber-500/12 px-3 py-2 text-xs text-amber-100">
                      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                      <span className="leading-relaxed">{item.risk_reason}</span>
                    </div>
                  )}

                  {item.backup_hint && (
                    <div className="rounded-lg border border-white/[0.1] bg-black/40 px-3 py-2">
                      <div className="mb-1 text-[10px] font-semibold tracking-wide text-neutral-300/85 uppercase">
                        {t.drawer.backupHint}
                      </div>
                      <code className="block overflow-x-auto whitespace-nowrap font-mono text-[11px] text-emerald-200">
                        {item.backup_hint}
                      </code>
                    </div>
                  )}
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/[0.1] pt-3">
                  {item.homepage ? (
                    <a
                      href={item.homepage}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-neutral-300/85 transition hover:text-[#7cd4ff]"
                    >
                      {t.common.openLink} →
                    </a>
                  ) : (
                    <span className="text-xs text-neutral-300/85">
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
        /* Clean Obsidian Glass Onboarding Guide */
        <div className="fluent-surface rounded-xl p-5 sm:p-6">
          <div className="space-y-5">
            <div className="space-y-1.5">
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[#4cc2ff]/35 bg-[#4cc2ff]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#7cd4ff]">
                <Sparkles className="h-3 w-3" />
                <span>Unraid · fnOS (飞牛) · Synology (群晖) · QNAP (威联通)</span>
              </div>
              <h2 className="text-base font-semibold text-white">{t.nas.guideTitle}</h2>
              <p className="max-w-3xl text-xs leading-relaxed text-neutral-300/85">
                {t.nas.guideDesc}
              </p>
            </div>

            {/* 3-Step Architecture Flow */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {[t.nas.step1, t.nas.step2, t.nas.step3].map((stepText, idx) => (
                <div
                  key={idx}
                  className="fluent-card rounded-xl p-3.5"
                >
                  <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-white">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#4cc2ff]/20 text-[11px] font-semibold text-[#7cd4ff]">
                      {idx + 1}
                    </span>
                    <span>
                      {isZh ? `步骤 ${idx + 1}` : `Step ${idx + 1}`}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-neutral-200">{stepText}</p>
                </div>
              ))}
            </div>

            {/* Expected JSON Snippet */}
            <div className="overflow-hidden rounded-xl border border-white/[0.12] bg-black/45">
              <div className="flex items-center justify-between border-b border-white/[0.1] bg-white/[0.04] px-3.5 py-2">
                <div className="flex items-center gap-2 text-xs font-medium text-white">
                  <FileJson className="h-3.5 w-3.5 text-[#4cc2ff]" />
                  <span>{t.nas.sampleTitle}</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopySnippet}
                  className="glass-btn inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium"
                >
                  {copiedSnippet ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-300" />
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
              <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-neutral-200">
                <code>{sampleJson}</code>
              </pre>
            </div>

            {/* Action CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
              <div className="flex items-center gap-2 text-xs text-neutral-300/85">
                <HardDrive className="h-4 w-4 shrink-0 text-[#4cc2ff]" />
                <span>
                  {nasFeedPath
                    ? isZh
                      ? `当前路径 (${nasFeedPath}) 暂无有效条目，请确认文件存在且 JSON 格式正确。`
                      : `No valid items found at (${nasFeedPath}). Verify the file exists and matches the schema.`
                    : isZh
                      ? "配置好路径后，下次全局体检将自动加载您的 NAS 服务列表。"
                      : "Once configured, the next scan will automatically load your NAS service updates."}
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
