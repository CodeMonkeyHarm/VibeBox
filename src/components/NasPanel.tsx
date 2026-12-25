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
import type { DependencyItem, ItemStatus, RiskLevel } from "../types";

export interface NasPanelProps {
  items: DependencyItem[];
  nasFeedPath: string | null;
  onHandoffItem: (item: DependencyItem) => void;
  onOpenSettings: () => void;
}

const SAMPLE_NAS_FEED_JSON = `{
  "generated_at": "2026-04-12T08:00:00Z",
  "source": "wud / argus / komodo",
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

const RISK_STYLE: Record<RiskLevel, { label: string; cls: string }> = {
  safe: {
    label: "低风险",
    cls: "border-emerald-400/25 bg-emerald-500/12 text-emerald-300",
  },
  caution: {
    label: "中风险 · 需留意配置",
    cls: "border-amber-400/25 bg-amber-500/12 text-amber-300",
  },
  locked: {
    label: "高风险 · 强状态服务",
    cls: "border-rose-400/25 bg-rose-500/12 text-rose-300",
  },
};

const STATUS_STYLE: Record<ItemStatus, { label: string; cls: string }> = {
  update_available: {
    label: "发现新镜像",
    cls: "border-[#4cc2ff]/30 bg-[#4cc2ff]/12 text-[#7cd4ff]",
  },
  up_to_date: {
    label: "已是最新",
    cls: "border-emerald-400/25 bg-emerald-500/10 text-emerald-300",
  },
  not_installed: {
    label: "未部署",
    cls: "border-white/[0.08] bg-white/[0.04] text-neutral-400",
  },
  error: {
    label: "检查异常",
    cls: "border-rose-400/25 bg-rose-500/12 text-rose-300",
  },
};

export function NasPanel({
  items,
  nasFeedPath,
  onHandoffItem,
  onOpenSettings,
}: NasPanelProps) {
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(SAMPLE_NAS_FEED_JSON);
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
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.06] text-[#4cc2ff]">
            <Server className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-neutral-100">NAS 轻量订阅聚合</span>
              {items.length > 0 && (
                <span className="rounded-full border border-[#4cc2ff]/30 bg-[#4cc2ff]/12 px-2.5 py-0.5 text-[11px] font-medium text-[#7cd4ff]">
                  {updateCount} 项待更新 / 共 {items.length} 项服务
                </span>
              )}
            </div>
            <p className="truncate font-mono text-[11px] text-neutral-400" title={nasFeedPath || ""}>
              {nasFeedPath ? `订阅源文件：${nasFeedPath}` : "尚未配置 vibebox-nas-feed.json 路径"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="glass-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium"
        >
          <Settings className="h-3.5 w-3.5 text-[#4cc2ff]" />
          配置订阅源路径
        </button>
      </div>

      {/* Items List OR Onboarding Guide */}
      {items.length > 0 ? (
        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
          {items.map((item) => {
            const riskMeta = RISK_STYLE[item.risk];
            const statusMeta = STATUS_STYLE[item.status];
            return (
              <div
                key={item.id}
                className="fluent-card flex flex-col justify-between rounded-xl p-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-[15px] font-semibold text-neutral-100">
                          {item.name}
                        </h3>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusMeta.cls}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-neutral-400">
                        {item.provider} · {item.package_ref}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${riskMeta.cls}`}
                    >
                      {riskMeta.label}
                    </span>
                  </div>

                  {/* Version Comparison */}
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.07] bg-black/25 px-3 py-2 font-mono text-xs">
                    <span className="text-neutral-400">
                      {item.current_version || "未知版本"}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#4cc2ff]" />
                    <span className="font-semibold text-[#7cd4ff]">
                      {item.latest_version || item.current_version || "无可用版本"}
                    </span>
                    <span className="ml-auto inline-flex items-center gap-1 font-sans text-[11px] text-neutral-500">
                      <Clock className="h-3 w-3" />
                      {item.last_checked}
                    </span>
                  </div>

                  {item.description && (
                    <p className="text-xs leading-relaxed text-neutral-300">{item.description}</p>
                  )}

                  {item.risk_reason && (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-400/20 bg-amber-500/8 px-3 py-2 text-xs text-amber-200/90">
                      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span className="leading-relaxed">{item.risk_reason}</span>
                    </div>
                  )}

                  {item.backup_hint && (
                    <div className="rounded-lg border border-white/[0.07] bg-black/30 px-3 py-2">
                      <div className="mb-1 text-[10px] font-semibold tracking-wide text-neutral-400 uppercase">
                        升级前备份建议
                      </div>
                      <code className="block overflow-x-auto whitespace-nowrap font-mono text-[11px] text-emerald-300/90">
                        {item.backup_hint}
                      </code>
                    </div>
                  )}
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
                  {item.homepage ? (
                    <a
                      href={item.homepage}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-neutral-400 transition hover:text-[#4cc2ff]"
                    >
                      查看 Release 说明 →
                    </a>
                  ) : (
                    <span className="text-xs text-neutral-500">NAS 外部订阅项</span>
                  )}

                  <button
                    type="button"
                    onClick={() => onHandoffItem(item)}
                    className="glass-btn-accent inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs"
                  >
                    <Bot className="h-3.5 w-3.5" />
                    派单 AI 处理
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Clean Neutral Smoky Glass Onboarding Guide */
        <div className="fluent-surface rounded-xl p-5 sm:p-6">
          <div className="space-y-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#4cc2ff]/30 bg-[#4cc2ff]/12 px-2.5 py-0.5 text-[11px] font-medium text-[#7cd4ff]">
                <Sparkles className="h-3 w-3" />
                零膨胀架构 · 轻量 JSON 订阅接入
              </div>
              <h2 className="text-base font-semibold text-neutral-100">
                将 NAS 容器与自托管服务更新聚合到 VibeBox
              </h2>
              <p className="max-w-2xl text-xs leading-relaxed text-neutral-400">
                VibeBox 不在桌面端内置沉重的 Docker/SSH 轮询守护进程。推荐在 NAS
                侧使用成熟的轻量更新雷达导出标准 JSON，通过 Syncthing 或 SMB
                共享目录同步到本机，由 VibeBox 自动读取展示并一键派单 AI 生成安全的 Compose
                升级与回滚步骤。
              </p>
            </div>

            {/* 3-Step Architecture Flow */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.035] p-3.5">
                <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-neutral-100">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#4cc2ff]/18 text-[11px] font-semibold text-[#4cc2ff]">
                    1
                  </span>
                  NAS 侧轻量监测
                </div>
                <p className="text-xs leading-relaxed text-neutral-400">
                  在 NAS 上运行 <strong className="text-neutral-200">Argus</strong>、
                  <strong className="text-neutral-200">WUD</strong> 或{" "}
                  <strong className="text-neutral-200">Komodo</strong>，定期检测容器镜像新版本。
                </p>
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-white/[0.035] p-3.5">
                <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-neutral-100">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#4cc2ff]/18 text-[11px] font-semibold text-[#4cc2ff]">
                    2
                  </span>
                  同步标准订阅文件
                </div>
                <p className="text-xs leading-relaxed text-neutral-400">
                  通过 <strong className="text-neutral-200">Syncthing</strong> 或局域网共享目录，将{" "}
                  <code className="text-[#7cd4ff]">vibebox-nas-feed.json</code> 同步到本机路径。
                </p>
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-white/[0.035] p-3.5">
                <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-neutral-100">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#4cc2ff]/18 text-[11px] font-semibold text-[#4cc2ff]">
                    3
                  </span>
                  统一视图 + AI 派单
                </div>
                <p className="text-xs leading-relaxed text-neutral-400">
                  VibeBox 自动解析该 JSON，结合备份提示与风险评级，一键派单 AI 核查变更并升级。
                </p>
              </div>
            </div>

            {/* Expected JSON Snippet */}
            <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-black/35">
              <div className="flex items-center justify-between border-b border-white/[0.07] bg-white/[0.03] px-3.5 py-2">
                <div className="flex items-center gap-2 text-xs font-medium text-neutral-200">
                  <FileJson className="h-3.5 w-3.5 text-[#4cc2ff]" />
                  <span>预期 JSON 格式示例（vibebox-nas-feed.json）</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopySnippet}
                  className="glass-btn inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium"
                >
                  {copiedSnippet ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      已复制示例
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      复制模板
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-neutral-300">
                <code>{SAMPLE_NAS_FEED_JSON}</code>
              </pre>
            </div>

            {/* Action CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
              <div className="flex items-center gap-2 text-xs text-neutral-400">
                <HardDrive className="h-4 w-4 text-neutral-500" />
                <span>
                  {nasFeedPath
                    ? `当前路径 (${nasFeedPath}) 暂无有效条目，请确认文件存在且 JSON 格式正确。`
                    : "配置好路径后，下次全局扫描将自动加载您的 NAS 服务列表。"}
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenSettings}
                className="glass-btn-accent inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs"
              >
                <Settings className="h-3.5 w-3.5" />
                前往设置配置路径
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default NasPanel;
