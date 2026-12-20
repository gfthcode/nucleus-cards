import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { CardVisual } from "@/components/card-visual";
import { PlayerCohortBadges } from "@/components/player-cohort-badges";
import { rosterUpdatedAt } from "@/lib/demo-data";
import { getLocale } from "@/i18n/server";
import { displayPlayerName, displayTeamName } from "@/i18n/display-names";
import type { Card, Player, Team } from "@/types/domain";
import styles from "./player-profile-hero.module.css";

export async function PlayerProfileHero({
  player,
  team,
  lead,
}: {
  player: Player;
  team?: Team;
  lead?: Card;
}) {
  const locale = await getLocale();
  const en = locale === "en";
  const name = displayPlayerName(player, locale);
  const priced = lead?.latestSaleCny != null;
  const change = lead?.change30d;
  const market =
    "/market?q=" +
    encodeURIComponent(player.name) +
    (lead?.demo ? "&scope=all" : "");
  return (
    <section className={styles.hero}>
      <div className={styles.copy}>
        <span className={styles.kicker}>
          PLAYER · {team?.abbreviation ?? "NBA"} · {player.position}
        </span>
        <h1>{name}</h1>
        {name !== player.name && <p>{player.name}</p>}
        {team && (
          <Link className={styles.team} href={"/teams/" + team.slug}>
            <MapPin size={14} aria-hidden />
            {displayTeamName(team, locale)}
            {!player.demo && (
              <small>
                {" "}
                · {en ? "Roster" : "名单"} {rosterUpdatedAt.slice(0, 10)}
              </small>
            )}
          </Link>
        )}
        <p>
          {player.draftYear
            ? (en ? "Draft " : "选秀 ") +
              player.draftYear +
              (player.draftPick ? " · #" + player.draftPick : "")
            : en
              ? "Draft year unconfirmed"
              : "选秀年份待核实"}
        </p>
        {!en && <PlayerCohortBadges player={player} />}
        <div className={styles.actions}>
          <Link href={market}>
            {en ? "Browse cards" : "浏览卡片"} <ArrowUpRight size={14} />
          </Link>
          {lead && (
            <Link href={"/analysis?card=" + encodeURIComponent(lead.id)}>
              {en ? "Research card" : "研究这张卡"}
            </Link>
          )}
        </div>
      </div>
      <div className={styles.signal}>
        <span className={styles.kicker}>
          {lead?.demo
            ? en
              ? "Demo sample"
              : "演示样本"
            : en
              ? "Price evidence"
              : "价格依据"}
        </span>
        <strong>
          {lead
            ? priced && change != null
              ? (change > 0 ? "+" : "") + change + "% / 30D"
              : en
                ? "No price trend"
                : "暂无价格趋势"
            : en
              ? "Awaiting photo"
              : "待补实物图"}
        </strong>
        <p>
          {lead?.photoEvidence
            ? en
              ? "The photograph documents the card. There are no verified sales for this exact version."
              : "卡图来自公开目录，此版本尚无已核验成交。"
            : lead
              ? en
                ? "These amounts are demo examples."
                : "当前价格数据只用于演示。"
              : en
                ? "No verified photograph for this player in the snapshot."
                : "当前快照没有对应卡图，暂时保留球员资料。"}
        </p>
        {lead?.photoEvidence && (
          <a
            href={lead.photoEvidence.sourceUrl}
            target="_blank"
            rel="noreferrer"
          >
            {lead.photoEvidence.sourceName} ↗
          </a>
        )}
      </div>
      {lead && (
        <Link className={styles.card} href={"/cards/" + lead.id}>
          <CardVisual card={lead} player={player} density="image" priority />
          <span>
            {lead.releaseYear} {lead.productLine} #
            {lead.cardNumber.replace(/^#+/, "")}
          </span>
        </Link>
      )}
    </section>
  );
}
