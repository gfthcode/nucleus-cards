import { useMemo, type ReactNode } from "react";
import { ArrowUpRight, Search, X } from "lucide-react";
import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { displayPlayerName } from "@/i18n/display-names";
import type { GalleryRecord } from "@/lib/featured-cards";
import {
  aliases,
  matchesCardQuery,
  maxQueryLength,
  normalizeSearch,
} from "@/lib/market-browser";
import { Artwork, identity } from "./artwork";
import styles from "./gallery.module.css";

export function Catalogue({
  rows,
  query,
  onQuery,
  onSelect,
  switcher,
}: {
  rows: GalleryRecord[];
  query: string;
  onQuery: (value: string) => void;
  onSelect: (index: number, from: HTMLElement) => void;
  switcher: ReactNode;
}) {
  const { locale } = useI18n();
  const en = locale === "en";
  // Keep the catalogue index when filtering so a result always opens its own wall slot.
  const index = useMemo(
    () =>
      rows.map((row, i) => {
        const { card, player } = row;
        const number = normalizeSearch(card.cardNumber).replaceAll(" ", "");
        return {
          i,
          row,
          number,
          text: normalizeSearch(
            [
              player.name,
              player.displayNameZh,
              aliases[player.name],
              card.releaseYear,
              card.brand,
              card.productLine,
              card.parallel,
              card.cardNumber,
              card.gradingCompany,
              card.grade,
            ].join(" "),
          ),
        };
      }),
    [rows],
  );
  const matches = query.trim() ? index.filter(matchesCardQuery(query)) : index;
  const clear = en ? "Clear filter" : "清除筛选";
  function filter(value: string) {
    onQuery(value);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  return (
    <div className={styles.list}>
      <div className={styles.listBar}>
        <h2>{en ? "All cards" : "全部展品"}</h2>
        <div className={styles.find}>
          <Search size={16} aria-hidden />
          <input
            type="text"
            inputMode="search"
            value={query}
            maxLength={maxQueryLength}
            autoComplete="off"
            aria-label={en ? "Find a card in the gallery" : "查找展品"}
            placeholder={en ? "Player, set or #" : "球员、系列或卡号"}
            onChange={(event) => filter(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") filter("");
            }}
          />
          {query && (
            <button aria-label={clear} onClick={() => filter("")}>
              <X size={16} />
            </button>
          )}
          <span role="status">
            {query ? matches.length + " / " : ""}
            {rows.length}
            {en ? " cards" : " 张"}
          </span>
        </div>
        {switcher}
      </div>
      {!matches.length && (
        <p className={styles.empty}>
          {en ? "No matching cards." : "没有匹配的展品。"}{" "}
          <button onClick={() => filter("")}>
            {en ? "Show all" : "查看全部"}
          </button>
        </p>
      )}
      <div className={styles.grid}>
        {matches.map(({ row, i }) => {
          const name = displayPlayerName(row.player, locale);
          return (
            <button
              key={row.card.id}
              data-catalogue-index={i}
              aria-label={
                (en ? "Approach " : "靠近 ") + name + " · " + identity(row)
              }
              onClick={(event) => onSelect(i, event.currentTarget)}
            >
              <Artwork row={row} lazy />
              <strong>{name}</strong>
              <small>{identity(row)}</small>
            </button>
          );
        })}
      </div>
      <Link href="/market">
        {en ? "Enter market" : "进入行情"} <ArrowUpRight size={15} />
      </Link>
    </div>
  );
}
