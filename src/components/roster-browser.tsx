"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { useI18n } from "@/i18n/client";
import {
  aliases,
  matchesCardQuery,
  matchPlayerNumber,
  normalizeSearch,
  playerLeadHref,
  type PlayerNumbers,
} from "@/lib/market-browser";
import { displayPlayerName } from "@/i18n/display-names";
import styles from "@/app/teams/teams.module.css";

export type RosterItem = PlayerNumbers & {
  id: string;
  name: string;
  displayNameZh: string;
  team: string;
  teamName: string;
  teamNameZh: string;
  position: string;
  cardId?: string;
};

export function RosterBrowser({ entries }: { entries: RosterItem[] }) {
  const { locale } = useI18n();
  const en = locale === "en";
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("all");
  const searchIndex = useMemo(
    () =>
      entries.map((p) => ({
        p,
        text: normalizeSearch(
          [
            p.name,
            p.displayNameZh,
            aliases[p.name],
            p.team,
            p.teamName,
            p.teamNameZh,
          ].join(" "),
        ),
      })),
    [entries],
  );
  const matches = matchesCardQuery(query);
  const visible = searchIndex.flatMap(({ p, text }) => {
    if (
      (scope === "photos" && !p.cardId) ||
      (scope === "missing" && p.cardId) ||
      (scope === "leads" && !p.number) ||
      (scope === "issuer" && !p.hasChecklist)
    )
      return [];
    const hit = matchPlayerNumber(p, text, matches);
    return hit ? [hit] : [];
  });
  return (
    <section
      className={styles.directory}
      id="players"
      aria-labelledby="directory-title"
    >
      <div className={styles.row}>
        <h2 id="directory-title">
          {en ? "Player directory" : "球员检索"}{" "}
          <small aria-live="polite">
            {visible.length} / {entries.length}
          </small>
        </h2>
        <div className={styles.search}>
          <label>
            <Search size={16} aria-hidden />
            <input
              type="search"
              maxLength={100}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={en ? "Find a player" : "查找球员"}
              placeholder={en ? "Name, team or # lead" : "姓名、球队或卡号线索"}
            />
          </label>
          <select
            aria-label={en ? "Photo availability" : "卡图收录状态"}
            value={scope}
            onChange={(e) => setScope(e.target.value)}
          >
            <option value="all">{en ? "All players" : "全部球员"}</option>
            <option value="photos">{en ? "With photo" : "有实物图"}</option>
            <option value="missing">{en ? "Awaiting photo" : "待补图"}</option>
            <option value="leads">
              {en ? "With card leads" : "有卡号线索"}
            </option>
            <option value="issuer">
              {en ? "Topps checklists" : "有 Topps 发行清单"}
            </option>
          </select>
        </div>
      </div>
      {visible.length ? (
        <ul
          className={styles.list}
          tabIndex={0}
          aria-label={en ? "Matching players" : "匹配球员"}
        >
          {visible.map((p) => (
            <li key={p.id}>
              <Link prefetch={false} href={playerLeadHref(p)}>
                <b>{displayPlayerName(p, locale)}</b>
                <small>
                  {p.team} · {p.position}
                  {p.number && " · #" + p.number}
                  {!en && p.name !== p.displayNameZh && (
                    <span lang="en"> · {p.name}</span>
                  )}
                </small>
              </Link>
              {p.cardId ? (
                <Link prefetch={false} href={"/cards/" + p.cardId}>
                  {en ? "Photo" : "看卡图"} ↗
                </Link>
              ) : (
                <small>{en ? "No photo" : "待补图"}</small>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p role="status">
          {en
            ? "No match. Try a different name or remove the photo filter."
            : "没有匹配记录，试试其他姓名或调整卡图筛选。"}
        </p>
      )}
    </section>
  );
}
