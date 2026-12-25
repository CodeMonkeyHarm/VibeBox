import { useMemo, useState } from "react";
import {
  AlertCircle,
  Bot,
  CheckCheck,
  Clock,
  ExternalLink,
  FolderCode,
  GitCommitHorizontal,
  Laptop,
  RefreshCw,
  Server,
  Sparkles,
  Star,
  Tag,
} from "lucide-react";
import { openExternalUrl } from "../api";
import { useI18n, type Language } from "../i18n";
import type { StarredRepo } from "../types";

export interface StarRadarPanelProps {
  stars: StarredRepo[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
  onRefresh: () => void;
  onMarkSeen: (repo: StarredRepo) => void;
  onSetDeployment: (repo: StarredRepo, tag: string) => void;
  onHandoffStar: (repo: StarredRepo) => void;
}

type StarFilter = "all" | "unread" | "local" | "nas";

function formatStarCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function formatDate(iso: string | null | undefined, lang: Language): string {
  const isZh = lang === "zh-CN";
  if (!iso) return isZh ? "未知时间" : "Unknown";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const diffMs = Date.now() - d.getTime();
  const diffHours = Math.floor(diffMs / 3_600_000);
  const diffDays = Math.floor(diffMs / 86_400_000);
  if (diffHours < 1) return isZh ? "刚刚" : "Just now";
  if (diffHours < 24) return isZh ? `${diffHours} 小时前` : `${diffHours}h ago`;
  if (diffDays < 30) return isZh ? `${diffDays} 天前` : `${diffDays}d ago`;
  return d.toLocaleDateString(isZh ? "zh-CN" : "en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function getLanguageDotColor(language: string | null): string {
  if (!language) return "bg-slate-400 dark:bg-neutral-300";
  const key = language.toLowerCase();
  if (key.includes("typescript")) return "bg-[#0067c0] dark:bg-[#4cc2ff]";
  if (key.includes("javascript")) return "bg-amber-500 dark:bg-amber-300";
  if (key.includes("rust")) return "bg-orange-500 dark:bg-orange-400";
  if (key.includes("python")) return "bg-sky-500 dark:bg-sky-400";
  if (key.includes("go")) return "bg-teal-500 dark:bg-teal-300";
  if (key.includes("c++") || key === "c") return "bg-rose-500 dark:bg-rose-400";
  if (key.includes("shell")) return "bg-emerald-500 dark:bg-emerald-400";
  return "bg-violet-500 dark:bg-violet-400";
}

export function StarRadarPanel({
  stars,
  loading,
  error,
  searchQuery,
  onRefresh,
  onMarkSeen,
  onSetDeployment,
  onHandoffStar,
}: StarRadarPanelProps) {
  const { lang, t } = useI18n();
  const isZh = lang === "zh-CN";
  const [filter, setFilter] = useState<StarFilter>("all");

  const deploymentOptions: { value: string; label: string }[] = [
    { value: "none", label: t.stars.deployNone },
    { value: "local", label: t.stars.deployLocal },
    { value: "nas", label: t.stars.deployNas },
  ];

  const stats = useMemo(() => {
    let unread = 0;
    let local = 0;
    let nas = 0;
    for (const s of stars) {
      if (s.has_unread_update) unread += 1;
      if (s.deployment_tag === "local") local += 1;
      if (s.deployment_tag === "nas") nas += 1;
    }
    return { total: stars.length, unread, local, nas };
  }, [stars]);

  const filteredStars = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...stars]
      .filter((repo) => {
        if (filter === "unread" && !repo.has_unread_update) return false;
        if (filter === "local" && repo.deployment_tag !== "local") return false;
        if (filter === "nas" && repo.deployment_tag !== "nas") return false;
        if (!q) return true;
        return (
          repo.full_name.toLowerCase().includes(q) ||
          (repo.description?.toLowerCase().includes(q) ?? false) ||
          (repo.language?.toLowerCase().includes(q) ?? false) ||
          (repo.latest_release_tag?.toLowerCase().includes(q) ?? false) ||
          (repo.latest_commit_msg?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        if (a.has_unread_update !== b.has_unread_update) {
          return a.has_unread_update ? -1 : 1;
        }
        const aTime = new Date(a.latest_release_at ?? a.pushed_at).getTime() || 0;
        const bTime = new Date(b.latest_release_at ?? b.pushed_at).getTime() || 0;
        return bTime - aTime;
      });
  }, [stars, filter, searchQuery]);

  const filterLabel =
    filter === "all"
      ? t.stars.filterAll
      : filter === "unread"
        ? t.stars.filterUnread
        : filter === "local"
          ? t.stars.filterLocal
          : t.stars.filterNas;

  return (
    <div className="space-y-4">
      {/* Centered Fluent Pill Switcher */}
      <div className="flex justify-center pt-0.5">
        <div className="inline-flex flex-wrap items-center justify-center gap-2">
          {(
            [
              { id: "all", label: t.stars.filterAll, count: stats.total, icon: Star },
              { id: "unread", label: t.stars.filterUnread, count: stats.unread, icon: Sparkles },
              { id: "local", label: t.stars.filterLocal, count: stats.local, icon: Laptop },
              { id: "nas", label: t.stars.filterNas, count: stats.nas, icon: Server },
            ] as {
              id: StarFilter;
              label: string;
              count: number;
              icon: typeof Star;
            }[]
          ).map((tab) => {
            const Icon = tab.icon;
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs ${
                  active ? "glass-pill-active" : "glass-pill"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    active
                      ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#08121b]"
                      : "bg-slate-900/[0.06] text-slate-700 dark:bg-white/[0.1] dark:text-neutral-100"
                  }`}
                >
                  {tab.count}
                </span>
                {tab.id === "unread" && stats.unread > 0 && !active && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0067c0] shadow-[0_0_8px_rgba(0,103,192,0.55)] dark:bg-[#4cc2ff] dark:shadow-[0_0_8px_rgba(76,194,255,0.9)]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Section Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-0.5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-neutral-300/85">
          <span className="font-semibold text-slate-900 dark:text-neutral-100">{filterLabel}</span>
          <span>·</span>
          <span>
            {t.stars.totalPrefix} {filteredStars.length} {t.stars.totalSuffix}
          </span>
          {stats.unread > 0 && (
            <>
              <span>·</span>
              <span className="font-medium text-[#0067c0] dark:text-[#4cc2ff]">
                {t.stars.unreadPrefix} {stats.unread}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={onRefresh}
          className="glass-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-55"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-[#0067c0] dark:text-[#4cc2ff] ${loading ? "animate-spin" : ""}`}
          />
          {loading
            ? isZh
              ? "拉取动态中..."
              : "Fetching updates..."
            : `${t.common.refresh} ${isZh ? "Star 雷达" : "Stars"}`}
        </button>
      </div>

      {/* Error State */}
      {error && (
        <div className="fluent-surface flex items-start gap-3 rounded-xl border-rose-600/25 p-4 dark:border-rose-400/35">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <div className="min-w-0 flex-1 space-y-1 text-xs">
            <p className="font-semibold text-slate-900 dark:text-neutral-100">
              {isZh ? "无法获取 GitHub Star 雷达数据" : "Failed to load GitHub Star Radar"}
            </p>
            <p className="leading-relaxed text-rose-700 dark:text-rose-300">{error}</p>
            <p className="text-slate-600 dark:text-neutral-300/85">
              {isZh ? (
                <>
                  提示：请确认本机已登录{" "}
                  <code className="text-[#0067c0] dark:text-[#4cc2ff]">gh auth login</code>
                  ，或在「设置」中配置备选 GitHub Token。
                </>
              ) : (
                <>
                  Tip: Make sure{" "}
                  <code className="text-[#0067c0] dark:text-[#4cc2ff]">gh auth login</code> is
                  active, or configure a fallback GitHub Token in Settings.
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && stars.length === 0 ? (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 2xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="fluent-card h-48 animate-pulse rounded-xl p-4">
              <div className="h-4 w-2/3 rounded bg-slate-900/[0.08] dark:bg-white/[0.1]" />
              <div className="mt-3 h-3 w-full rounded bg-slate-900/[0.06] dark:bg-white/[0.08]" />
              <div className="mt-5 h-9 w-full rounded-lg bg-slate-900/[0.05] dark:bg-white/[0.06]" />
              <div className="mt-5 flex justify-between">
                <div className="h-7 w-28 rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.08]" />
                <div className="h-7 w-24 rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.08]" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredStars.length === 0 ? (
        <div className="fluent-surface flex flex-col items-center justify-center rounded-xl px-6 py-14 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-slate-900/[0.08] bg-slate-900/[0.04] text-slate-500 dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-neutral-300">
            <Star className="h-5 w-5" />
          </div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
            {stars.length === 0
              ? isZh
                ? "暂无 Star 仓库数据"
                : "No starred repositories loaded yet"
              : t.common.noData}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-600 dark:text-neutral-300/85">
            {stars.length === 0
              ? isZh
                ? "点击右上角「刷新 Star 雷达」拉取您的 GitHub Star 列表与最新 Release / Commit 动态。"
                : "Click Refresh Stars above to fetch your GitHub starred repos and latest releases/commits."
              : isZh
                ? "尝试切换筛选项或调整顶部搜索关键词。"
                : "Try switching filters or adjusting your search query."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 2xl:grid-cols-3">
          {filteredStars.map((repo) => {
            const releaseDate = repo.latest_release_at ?? repo.pushed_at;
            const shortSha = repo.latest_commit_sha ? repo.latest_commit_sha.slice(0, 7) : null;
            const releaseTargetUrl = repo.latest_release_url || repo.url;

            return (
              <div
                key={repo.full_name}
                className={`fluent-card flex flex-col justify-between rounded-xl p-4 ${
                  repo.has_unread_update ? "border-[#0067c0]/35 dark:border-[#4cc2ff]/40" : ""
                }`}
              >
                <div className="space-y-2.5">
                  {/* Top Row: Unread Accent Dot + Repo Name + Stars */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      {repo.has_unread_update && (
                        <span
                          title={
                            isZh
                              ? "检测到新的 Release 或 Commit 动态"
                              : "New release or commit detected"
                          }
                          className="h-2 w-2 shrink-0 rounded-full bg-[#0067c0] shadow-[0_0_8px_rgba(0,103,192,0.5)] dark:bg-[#4cc2ff] dark:shadow-[0_0_8px_rgba(76,194,255,0.95)]"
                        />
                      )}
                      <a
                        href={repo.url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => {
                          e.preventDefault();
                          void openExternalUrl(repo.url);
                        }}
                        className="group inline-flex min-w-0 items-center gap-1.5 text-sm font-semibold text-slate-900 transition hover:text-[#0067c0] dark:text-neutral-100 dark:hover:text-[#4cc2ff]"
                        title={repo.full_name}
                      >
                        <span className="truncate">{repo.full_name}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-slate-400 transition group-hover:text-[#0067c0] dark:text-neutral-400 dark:group-hover:text-[#4cc2ff]" />
                      </a>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {repo.language && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-slate-900/[0.08] bg-slate-900/[0.04] px-1.5 py-0.5 text-[11px] text-slate-700 dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-neutral-100">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${getLanguageDotColor(repo.language)}`}
                          />
                          {repo.language}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-600/25 bg-amber-500/12 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 dark:border-amber-400/30 dark:text-amber-300">
                        <Star className="h-3 w-3 fill-amber-500/80 text-amber-500 dark:fill-amber-300/80 dark:text-amber-300" />
                        {formatStarCount(repo.stars)}
                      </span>
                    </div>
                  </div>

                  {/* Description */}
                  <p className="line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-slate-600 dark:text-neutral-300/85">
                    {repo.description || (isZh ? "该仓库暂无简介。" : "No description provided.")}
                  </p>

                  {/* Release Tag or Commit Pill */}
                  <div className="glass-well rounded-lg px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      {repo.latest_release_tag ? (
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                          <a
                            href={releaseTargetUrl}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => {
                              e.preventDefault();
                              void openExternalUrl(releaseTargetUrl);
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-emerald-600/25 bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[11px] font-medium text-emerald-700 transition hover:bg-emerald-500/20 dark:border-emerald-400/30 dark:text-emerald-300"
                          >
                            <Tag className="h-3 w-3" />
                            {repo.latest_release_tag}
                          </a>
                          {repo.latest_release_name &&
                            repo.latest_release_name !== repo.latest_release_tag && (
                              <span
                                className="truncate text-[11px] text-slate-700 dark:text-neutral-200"
                                title={repo.latest_release_name}
                              >
                                {repo.latest_release_name}
                              </span>
                            )}
                        </div>
                      ) : (
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#0067c0]/25 bg-[#0067c0]/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#0067c0] dark:border-[#4cc2ff]/35 dark:bg-[#4cc2ff]/15 dark:text-[#4cc2ff]">
                            <GitCommitHorizontal className="h-3 w-3" />
                            {shortSha || "HEAD"}
                          </span>
                          <span
                            className="truncate text-[11px] text-slate-700 dark:text-neutral-200"
                            title={repo.latest_commit_msg || t.stars.noRelease}
                          >
                            {repo.latest_commit_msg || t.stars.noRelease}
                          </span>
                        </div>
                      )}

                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-500 dark:text-neutral-400">
                        <Clock className="h-3 w-3" />
                        {formatDate(releaseDate, lang)}
                      </span>
                    </div>

                    {repo.local_path && (
                      <div className="mt-1.5 flex items-center gap-1.5 border-t border-slate-900/[0.08] pt-1.5 font-mono text-[11px] text-slate-600 dark:border-white/[0.1] dark:text-neutral-300/85">
                        <FolderCode className="h-3 w-3 shrink-0 text-[#0067c0] dark:text-[#4cc2ff]" />
                        <span className="truncate" title={repo.local_path}>
                          {repo.local_path}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Controls: Deployment Selector + Mark Seen + AI Handoff */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/[0.08] pt-3 dark:border-white/[0.1]">
                  <div className="glass-well inline-flex items-center rounded-lg p-0.5">
                    {deploymentOptions.map((opt) => {
                      const selected = (repo.deployment_tag || "none") === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => onSetDeployment(repo, opt.value)}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                            selected
                              ? opt.value === "nas"
                                ? "bg-violet-500/18 text-violet-700 dark:bg-violet-500/30 dark:text-violet-200"
                                : opt.value === "local"
                                  ? "bg-emerald-500/18 text-emerald-700 dark:bg-emerald-500/25 dark:text-emerald-200"
                                  : "bg-white text-slate-900 shadow-xs dark:bg-white/[0.16] dark:text-neutral-100"
                              : "text-slate-600 hover:text-slate-900 dark:text-neutral-300/85 dark:hover:text-neutral-100"
                          }`}
                        >
                          {opt.value === "nas" && <Server className="h-3 w-3" />}
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!repo.has_unread_update}
                      onClick={() => onMarkSeen(repo)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                        repo.has_unread_update
                          ? "glass-btn"
                          : "cursor-default border border-slate-900/[0.08] bg-slate-900/[0.03] text-slate-400 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-neutral-400"
                      }`}
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      {repo.has_unread_update ? t.stars.markRead : t.stars.seen}
                    </button>

                    <button
                      type="button"
                      onClick={() => onHandoffStar(repo)}
                      className="glass-btn-accent inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs"
                    >
                      <Bot className="h-3.5 w-3.5" />
                      {t.stars.aiAnalyze}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default StarRadarPanel;
