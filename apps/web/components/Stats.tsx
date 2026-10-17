"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { DailyStats, Stats } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { visitorId } from "@/lib/stats";
import { t } from "@/lib/i18n";

// Impressions, views and hearts (server/stats.go). Anonymous visitors are identified by a random
// id in localStorage; signed-in people by their session (pb() sends it).

function api<T>(path: string, init: { method?: string; body?: unknown } = {}) {
  return pb().send<T>(path, { ...init, headers: { "X-Visitor": visitorId(localStorage) }, requestKey: null });
}

/** Records events; failures are ignored (stats never break a page). */
export function track(event: "impression" | "view", targets: string[]) {
  if (targets.length) api("/api/sobremesa/track", { method: "POST", body: { event, targets } }).catch(() => {});
}

type Scope = { stats: Record<string, Stats>; setLiked: (target: string, liked: boolean) => void };
const StatsContext = createContext<Scope | null>(null);

/**
 * Loads the totals of `targets` in one request for the <Heart> and <Count> inside, and records
 * an impression of every target (lists) and/or a view of `view` (detail pages) on mount.
 * ponytail: an impression = the card was rendered, not scrolled into view; IntersectionObserver if that matters.
 */
export function StatsScope({ targets, impression, view, children }: {
  targets: string[]; impression?: boolean; view?: string; children: React.ReactNode;
}) {
  const [stats, setStats] = useState<Record<string, Stats>>({});
  const key = targets.join(",");

  useEffect(() => {
    if (!key) return;
    api<Record<string, Stats>>(`/api/sobremesa/stats?targets=${encodeURIComponent(key)}`).then(setStats).catch(() => {});
    if (impression) track("impression", key.split(","));
  }, [key, impression]);
  useEffect(() => { if (view) track("view", [view]); }, [view]);

  async function setLiked(target: string, liked: boolean) {
    const before = stats[target] ?? { impressions: 0, views: 0, likes: 0, liked: false };
    setStats((s) => ({ ...s, [target]: { ...before, liked, likes: before.likes + (liked ? 1 : -1) } })); // optimistic
    try {
      const r = await api<{ likes: number; liked: boolean }>("/api/sobremesa/like", { method: "POST", body: { target, liked } });
      setStats((s) => ({ ...s, [target]: { ...before, ...r } }));
    } catch {
      setStats((s) => ({ ...s, [target]: before }));
    }
  }

  return <StatsContext.Provider value={{ stats, setLiked }}>{children}</StatsContext.Provider>;
}

/** Heart toggle with its count. Must be inside a <StatsScope> that lists `target`. */
export function Heart({ target }: { target: string }) {
  const scope = useContext(StatsContext);
  const s = scope?.stats[target];
  return (
    <button type="button" className={`heart${s?.liked ? " on" : ""}`} aria-pressed={!!s?.liked}
      aria-label={t(s?.liked ? "stats.unlike" : "stats.like")} onClick={() => scope?.setLiked(target, !s?.liked)}>
      {s?.liked ? "♥" : "♡"} {s?.likes ?? 0}
    </button>
  );
}

/** Read-only hearts and views, for cards (a button can't live inside the card's link). */
export function Count({ target }: { target: string }) {
  const s = useContext(StatsContext)?.stats[target];
  if (!s || (!s.likes && !s.views)) return null;
  return <span className="count">{t("stats.count", { likes: s.likes, views: s.views })}</span>;
}

/** Last `days` days per target, for authors, editors and admins. */
export function DailyStatsTable({ targets, days = 30 }: { targets: { target: string; label: string }[]; days?: number }) {
  const [data, setData] = useState<Record<string, DailyStats> | null>(null);
  const key = targets.map((x) => x.target).join(",");
  useEffect(() => {
    if (key) api<Record<string, DailyStats>>(`/api/sobremesa/stats/daily?days=${days}&targets=${encodeURIComponent(key)}`)
      .then(setData).catch(() => setData({}));
  }, [key, days]);
  if (!data) return null;
  return (
    <section className="daily-stats">
      <h2>{t("stats.title", { days })}</h2>
      {targets.map(({ target, label }) => {
        const d = data[target];
        if (!d) return null;
        return (
          <details key={target}>
            <summary>
              <span>{label}</span>
              <span className="muted">{t("stats.totals", { impressions: d.total.impressions, views: d.total.views, likes: d.total.likes })}</span>
            </summary>
            {d.days.length === 0 ? <p className="muted">{t("stats.none")}</p> : (
              <table>
                <thead><tr><th>{t("stats.day")}</th><th>{t("stats.impressions")}</th><th>{t("stats.views")}</th><th>{t("stats.likes")}</th></tr></thead>
                <tbody>
                  {d.days.map((r) => <tr key={r.day}><th>{r.day}</th><td>{r.impressions}</td><td>{r.views}</td><td>{r.likes}</td></tr>)}
                </tbody>
              </table>
            )}
          </details>
        );
      })}
    </section>
  );
}
