import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { CardVisual } from "@/components/card-visual";
import { DisplayedAmount } from "@/components/currency-switcher";
import { getLocale } from "@/i18n/server";
import { displayPlayerName, displayTeamName } from "@/i18n/display-names";
import { activeAuctions } from "@/lib/auction-data";
import {
  cards,
  publicPhotoCards,
  getPlayer,
  getTeam,
  sales,
  teams,
  rosterUpdatedAt,
} from "@/lib/demo-data";
import { getTeamRosterSnapshot } from "@/lib/roster-sync";
import {
  getTeamCardCoverage,
  getPlayerCardMarketRows,
  getTeamRecentSales,
  getTeamTopCards,
} from "@/lib/team-market";
import styles from "../teams.module.css";

export const dynamic = "force-dynamic";
export function generateStaticParams() {
  return teams.map((t) => ({ slug: t.slug }));
}
export async function generateMetadata({
  params,
}: PageProps<"/teams/[slug]">): Promise<Metadata> {
  const team = getTeam((await params).slug);
  const locale = await getLocale();
  if (!team)
    return { title: locale === "en" ? "Team not found" : "球队不存在" };
  return {
    title:
      displayTeamName(team, locale) +
      (locale === "en" ? " roster & cards" : " 球员与球星卡"),
    alternates: { canonical: "/teams/" + team.slug },
  };
}

export default async function TeamPage({ params }: PageProps<"/teams/[slug]">) {
  const team = getTeam((await params).slug);
  if (!team) notFound();
  const locale = await getLocale();
  const en = locale === "en";
  const snapshot = await getTeamRosterSnapshot(team);
  const roster = snapshot.players;
  const ids = new Set(roster.map((p) => p.id));
  const teamCards = publicPhotoCards.filter((c) => ids.has(c.playerId));
  const photos = new Map(teamCards.map((c) => [c.playerId, c]));
  const printed = cards.filter((c) => c.printedTeamId === team.id);
  const rosterNames = new Set(roster.map((p) => p.name));
  const auctions = activeAuctions.filter((a) => rosterNames.has(a.playerName));
  const rows = getPlayerCardMarketRows(roster, teamCards, sales, []).sort(
    (a, b) =>
      b.totalCards - a.totalCards ||
      a.player.name.localeCompare(b.player.name, "en"),
  );
  const coverage = getTeamCardCoverage(roster, teamCards, []);
  const top = getTeamTopCards(roster, teamCards, teamCards.length)
    .sort(
      (a, b) =>
        Number(b.condition === "graded") - Number(a.condition === "graded") ||
        Number(b.rookie) - Number(a.rookie) ||
        b.releaseYear - a.releaseYear,
    )
    .slice(0, 4);
  const recent = getTeamRecentSales(roster, teamCards, sales);
  const date = (snapshot.roster?.fetchedAt ?? rosterUpdatedAt).slice(0, 10);
  const sourceName =
    snapshot.source.provider === "nba_official"
      ? "NBA.com"
      : snapshot.source.provider === "demo" || snapshot.error
        ? en
          ? "Fallback roster"
          : "回退名单"
        : "Sportradar";
  const stats = [
    [en ? "Players" : "名单球员", roster.length],
    [en ? "With photo" : "已收录实物图", coverage.playersWithCards],
    [
      en ? "Awaiting photo" : "待补图",
      roster.length - coverage.playersWithCards,
    ],
    [en ? "Rookie cards" : "新秀卡", teamCards.filter((c) => c.rookie).length],
  ];
  const market = "/market?team=" + team.abbreviation;
  return (
    <main className={"page-shell inner-page " + styles.page}>
      <header className={styles.heroTitle}>
        <div>
          <div className={styles.label}>
            <Link href="/teams">{en ? "Teams" : "全部球队"}</Link> /{" "}
            {team.abbreviation} · {team.division}
          </div>
          <h1>{displayTeamName(team, locale)}</h1>
          <p>
            {sourceName} · {date} ·{" "}
            {en
              ? "Roster snapshot, independent of the team printed on a card."
              : "名单快照，卡面印刷球队以发行时为准。"}
          </p>
          <Link
            href={"/api/teams/" + team.slug + "/roster"}
            target="_blank"
            rel="noreferrer"
            prefetch={false}
          >
            {en ? "Roster source" : "查看名单来源"} ↗
          </Link>
        </div>
        <Link className={styles.cta} href={market}>
          {en ? "Open in market" : "查看全队球星卡"} <ArrowRight size={16} />
        </Link>
      </header>
      <div className={styles.stats}>
        {stats.map(([label, value]) => (
          <div key={label}>
            <small>{label}</small>
            <b>{value}</b>
          </div>
        ))}
      </div>
      {!!top.length && (
        <section>
          <header className={styles.row}>
            <h2>{en ? "Card highlights" : "球队精选卡图"}</h2>
            <Link href={market + "&kind=rookie"}>
              {en ? "Rookie cards" : "新秀卡"} ↗
            </Link>
          </header>
          <div className={styles.gallery}>
            {top.map((card) => (
              <Link href={"/cards/" + card.id} key={card.id} prefetch={false}>
                <CardVisual
                  card={card}
                  player={getPlayer(card.playerId)!}
                  density="compact"
                />
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className={styles.panel}>
        <div className={styles.row}>
          <h2>{en ? "Roster & coverage" : "球员与卡图覆盖"}</h2>
          <small>
            {en ? "With sales data" : "有成交记录的卡片"} ·{" "}
            {coverage.marketDataCoverage == null
              ? "—"
              : coverage.marketDataCoverage + "%"}
          </small>
        </div>
        <div
          className={styles.table}
          role="region"
          tabIndex={0}
          aria-label={en ? "Roster" : "球员名单"}
        >
          <table>
            <thead>
              <tr>
                {(en
                  ? [
                      "Player",
                      "Draft",
                      "Cards",
                      "Card number",
                      "Grade",
                      "30D sales",
                      "Heat",
                      "Photo",
                    ]
                  : [
                      "球员",
                      "选秀",
                      "卡片",
                      "卡号",
                      "评级",
                      "30 天成交",
                      "热度",
                      "卡图",
                    ]
                ).map((l) => (
                  <th scope="col" key={l}>
                    {l}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ player, totalCards, sales30d, cardHeat }) => {
                const card = photos.get(player.id);
                return (
                  <tr key={player.id}>
                    <td>
                      <Link href={"/players/" + player.id} prefetch={false}>
                        {displayPlayerName(player, locale)}
                      </Link>
                      <small>
                        {player.position}
                        {card?.rookie ? " · RC" : ""}
                      </small>
                    </td>
                    <td>{player.draftYear || "—"}</td>
                    <td>{totalCards}</td>
                    <td>{card ? "#" + card.cardNumber : "—"}</td>
                    <td>
                      {card?.gradingCompany
                        ? [card.gradingCompany, card.grade].join(" ")
                        : "—"}
                    </td>
                    <td>{sales30d || "—"}</td>
                    <td>{cardHeat ?? "—"}</td>
                    <td>
                      {card ? (
                        <Link href={"/cards/" + card.id} prefetch={false}>
                          {en ? "Open" : "看卡图"} ↗
                        </Link>
                      ) : (
                        <small>{en ? "Pending" : "待补图"}</small>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p>
          {en
            ? "Only linked photographs count. A dash means no verified observation."
            : "只统计已匹配球员的实物图。横线表示没有相应记录。"}
        </p>
      </section>
      <div className={styles.grid}>
        <section className={styles.panel}>
          <h2>{en ? "Recent sales" : "近期球队卡牌成交"}</h2>
          {recent.length ? (
            recent.map((s) => (
              <p key={s.id}>
                <Link href={"/cards/" + s.cardId}>
                  {s.soldAt.slice(0, 10)} ·{" "}
                  <DisplayedAmount cny={s.convertedCny} />
                </Link>
              </p>
            ))
          ) : (
            <p>
              {en
                ? "No verified sales for these photographs. Listing prices are excluded."
                : "已收录卡图暂无对应的已核验成交，挂牌价不参与统计。"}
            </p>
          )}
        </section>
        <section className={styles.panel}>
          <div className={styles.row}>
            <h2>{en ? "Auction activity" : "球队拍卖"}</h2>
            <Link href="/auction-radar">
              {en ? "Auction radar" : "拍卖雷达"} ↗
            </Link>
          </div>
          {auctions.length ? (
            <>
              <p>{en ? "Demo bids" : "演示竞价"}</p>
              {auctions.slice(0, 5).map((a) => (
                <p key={a.id}>
                  {a.playerName} · {a.setName} · {a.currency}{" "}
                  {a.currentBid.toLocaleString()} · {a.bidCount} bids
                </p>
              ))}
            </>
          ) : (
            <p>{en ? "No matching auction" : "暂无匹配拍卖"}</p>
          )}
        </section>
      </div>
      <details className={styles.panel}>
        <summary>
          {en ? "Printed team & history" : "印刷球队与历史归属"} ·{" "}
          {en ? "Demo" : "演示样本"} ({printed.length})
        </summary>
        <p>
          {en
            ? "Historical cards retain the team at issue, even after a trade. No injury history has been verified."
            : "球员转会后，旧卡仍保留发行时的球队归属。暂无已核验的伤病历史。"}
        </p>
        <hr />
        {printed.map((c) => (
          <div className={styles.row} key={c.id}>
            <Link href={"/cards/" + c.id}>
              {displayPlayerName(getPlayer(c.playerId)!, locale)} ·{" "}
              {c.releaseYear} {c.productLine} {c.cardNumber}
            </Link>
            <DisplayedAmount cny={c.latestSaleCny} />
          </div>
        ))}
      </details>
    </main>
  );
}
