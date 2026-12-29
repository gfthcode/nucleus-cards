import { shareMetadata } from "@/lib/public-links";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, BookOpenCheck } from "lucide-react";
import { getLocale, getServerTranslator } from "@/i18n/server";
import { MarketExplorer } from "@/components/market-explorer";
import {
  cards,
  getPlayer,
  getTeam,
  officialRosterRecords,
  rosterUpdatedAt,
  publicPhotoCards,
} from "@/lib/demo-data";
import { getCourtMatchPlayerContext } from "@/lib/courtmatch-context";
import { toMarketRow, type MissingPlayer } from "@/lib/market-browser";
import { getPhotoLead } from "@/lib/card-photo-leads";
import { photoCatalogSnapshot } from "@/lib/public-card-catalog";
import styles from "./market.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = getServerTranslator(locale);
  const title = t("market.title");
  const description =
    locale === "en"
      ? "Search and compare NBA card photographs by player, team, year, card number or grading company."
      : "按球员、球队、年份、卡号和评级查找 NBA 实物卡图，并排比对版本与来源。";
  return {
    title,
    description,
    ...shareMetadata("/market", title, description, locale === "en"),
  };
}

const photographed = new Set(publicPhotoCards.map((card) => card.playerId));
const sources = new Map<string, number>();
for (const card of publicPhotoCards) {
  const name = card.photoEvidence?.sourceName;
  if (name) sources.set(name, (sources.get(name) ?? 0) + 1);
}
const missing: MissingPlayer[] = officialRosterRecords
  .filter((player) => !photographed.has("nba-" + player.personId))
  .map(({ name, personId, teamAbbreviation }) => {
    const id = "nba-" + personId;
    const lead = getPhotoLead(id, name);
    return {
      id,
      name,
      displayNameZh: getPlayer(id)?.displayNameZh ?? name,
      team: teamAbbreviation,
      number: lead?.number,
      cardTeam: lead?.cardTeam,
    };
  });
const leadCount = missing.filter((p) => p.number).length;
const rows = [...publicPhotoCards, ...cards].flatMap((card) => {
  const player = getPlayer(card.playerId);
  if (!player) return [];
  const row = toMarketRow(
    card,
    player,
    player.currentTeamId ? getTeam(player.currentTeamId) : undefined,
  );
  if (card.photoEvidence && !card.demo) {
    const context = getCourtMatchPlayerContext(player.name, player.id);
    if (context?.status === "snapshot")
      row.tracking = { playerId: context.playerId, season: context.season };
  }
  return [row];
});

export default async function MarketPage() {
  const locale = await getLocale();
  const en = locale === "en";
  const t = getServerTranslator(locale);
  return (
    <main className="page-shell inner-page">
      <header className={styles.masthead}>
        <div>
          <h1>{t("market.title")}</h1>
          <p>
            {en
              ? "Find a player, team or card number such as #172. Place up to three cards side by side."
              : "按球员、球队或卡号（如 #172）找卡。选出最多 3 张，放在一起看版本和评级。"}
          </p>
        </div>
        <details className={styles.coverage} id="coverage">
          <summary>
            <BookOpenCheck size={16} aria-hidden />
            {en ? "Coverage & sources" : "覆盖与来源"} · {photographed.size}/
            {officialRosterRecords.length}
          </summary>
          <div>
            <strong>
              {en ? "Catalogue updated" : "卡图目录更新"} ·{" "}
              {photoCatalogSnapshot.fetchedAt.slice(0, 10)} ·{" "}
              {en ? "Roster" : "名单快照"} {rosterUpdatedAt.slice(0, 10)}
            </strong>
            <p>
              {en
                ? "The NBA directory includes offseason entries. Team filters use the roster snapshot and can differ from the team printed on a card."
                : "NBA 目录含休赛期登记球员。球队筛选以名单快照为准，可能与卡面球队不同。"}
            </p>
            <p>
              {en
                ? "Catalogue photos are source-reported. They do not verify sales or prices. Missing cards never use portraits or generated substitutes."
                : "卡图和评级来自来源目录，成交需要单独核验。未匹配的球员保留在下方名单中。"}
            </p>
            <nav
              aria-label={en ? "Browse photos by source" : "按来源浏览实物卡图"}
            >
              {Array.from(sources)
                .sort((a, b) => b[1] - a[1])
                .map(([name, count]) => (
                  <Link
                    key={name}
                    prefetch={false}
                    href={"/market?source=" + encodeURIComponent(name)}
                  >
                    {name} · {count}
                  </Link>
                ))}
            </nav>
            <a
              href="/api/cards/photo-coverage"
              target="_blank"
              rel="noreferrer"
            >
              {en ? "Coverage report" : "查看覆盖明细"}{" "}
              <ArrowUpRight size={14} />
            </a>
            <a href="#missing">
              {en ? "Missing players" : "待补图名单"} · {missing.length}
            </a>
          </div>
        </details>
      </header>
      <MarketExplorer rows={rows} missing={missing} />
      <details id="missing" className={styles.missing}>
        <summary>
          {en
            ? "Players awaiting a verified card photograph"
            : "待补实物卡图的球员"}{" "}
          · {missing.length} · {en ? "With card numbers" : "有卡号线索"}{" "}
          {leadCount}
        </summary>
        <div>
          {missing.map((player) => (
            <Link
              prefetch={false}
              key={player.id}
              href={"/players/" + player.id}
            >
              {en ? player.name : player.displayNameZh}
              <small>
                {player.team}
                {player.number && " · #" + player.number}
              </small>
            </Link>
          ))}
        </div>
      </details>
    </main>
  );
}
