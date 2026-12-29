import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { CardVisual } from "@/components/card-visual";
import { PlayerCohortBadges } from "@/components/player-cohort-badges";
import { rosterUpdatedAt } from "@/lib/demo-data";
import { getPhotoLead } from "@/lib/card-photo-leads";
import { getLocale } from "@/i18n/server";
import { displayPlayerName, displayTeamName } from "@/i18n/display-names";
import type { Card, Player, Team } from "@/types/domain";
import styles from "./player-profile-hero.module.css";

function ChecklistReference({
  reference,
  en,
}: {
  reference: NonNullable<ReturnType<typeof getPhotoLead>>;
  en: boolean;
}) {
  const { series, number, cardTeam, sourceUrl, trackerUrl, postUrl } =
    reference;
  const source = new URL(sourceUrl).hostname.replace(/^www\./, "");
  return (
    <div className={styles.signal} data-testid="card-reference">
      <span className={styles.kicker}>
        {en ? "Card lead · Awaiting photo" : "卡号线索 · 待补实物图"}
      </span>
      <strong lang="en">
        {series} <span className={styles.number}>#{number}</span>
      </strong>
      {cardTeam && (
        <p>
          {en ? "Checklist team" : "卡片目录球队"} ·{" "}
          <span lang="en">{cardTeam}</span>
        </p>
      )}
      {number === "DPA-CJ" && (
        <p>
          {en
            ? "Chaney Johnson and Curtis Jones share this checklist number. Check the name and team together."
            : "Chaney Johnson 与 Curtis Jones 的目录卡号相同，请同时核对姓名和球队。"}
        </p>
      )}
      <p>
        {en
          ? "Use these sources to identify the card. We have no verified photo or sale on file."
          : "以下出处可用于查找这张卡。本站暂未收录实物图或核实成交。"}
      </p>
      <div className={styles.sources}>
        <a href={sourceUrl} target="_blank" rel="noopener noreferrer">
          {source} ↗
        </a>
        {trackerUrl && (
          <a href={trackerUrl} target="_blank" rel="noopener noreferrer">
            {trackerUrl.endsWith("#proof")
              ? en
                ? "Collector photo"
                : "原站实拍"
              : en
                ? "Pull tracker"
                : "开卡记录"}{" "}
            ↗
          </a>
        )}
        {postUrl && (
          <a href={postUrl} target="_blank" rel="noopener noreferrer">
            {en ? "Instagram post" : "Instagram 原帖"} ↗
          </a>
        )}
      </div>
    </div>
  );
}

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
  const reference = !lead && getPhotoLead(player.id, player.name);
  const priced = lead?.latestSaleCny != null;
  const change = lead?.change30d;
  const market = lead
    ? "/market?q=" +
      encodeURIComponent(player.name) +
      (lead.demo ? "&scope=all" : "")
    : team
      ? "/market?team=" + encodeURIComponent(team.abbreviation)
      : "/market";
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
            {!lead && team
              ? en
                ? "Browse team cards"
                : "查看球队卡片"
              : en
                ? "Browse cards"
                : "浏览卡片"}{" "}
            <ArrowUpRight size={14} />
          </Link>
          {lead && (
            <Link href={"/analysis?card=" + encodeURIComponent(lead.id)}>
              {en ? "Research card" : "研究这张卡"}
            </Link>
          )}
        </div>
      </div>
      {reference ? (
        <ChecklistReference reference={reference} en={en} />
      ) : (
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
      )}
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
