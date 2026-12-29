import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { getLocale } from "@/i18n/server";
import { displayTeamName } from "@/i18n/display-names";
import {
  publicPhotoCards,
  getPlayer,
  getTeam,
  officialRosterRecords,
  rosterUpdatedAt,
  rosterSourceUrl,
  teams,
} from "@/lib/demo-data";
import { RosterBrowser } from "@/components/roster-browser";
import { getPhotoLead } from "@/lib/card-photo-leads";
import styles from "./teams.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const en = (await getLocale()) === "en";
  return {
    title: en ? "NBA teams and players" : "NBA 球队与球员",
    description: en
      ? "Browse the NBA roster snapshot and find actual card photographs by team."
      : "按球员、球队和实物卡图收录状态浏览 NBA 名单快照。",
    alternates: { canonical: "/teams" },
  };
}

const photos = new Map(publicPhotoCards.map((c) => [c.playerId, c.id]));
const entries = officialRosterRecords
  .flatMap((row) => {
    const player = getPlayer("nba-" + row.personId);
    const team = getTeam(row.teamAbbreviation);
    if (!player || !team) return [];
    return [
      {
        id: player.id,
        name: player.name,
        displayNameZh: player.displayNameZh,
        team: team.abbreviation,
        teamName: displayTeamName(team, "en"),
        teamNameZh: team.name,
        position: player.position,
        cardId: photos.get(player.id),
        number: photos.has(player.id)
          ? undefined
          : getPhotoLead(player.id, player.name)?.number,
      },
    ];
  })
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

export default async function TeamsPage() {
  const locale = await getLocale();
  const en = locale === "en";
  return (
    <main className={"page-shell inner-page " + styles.page}>
      <header className={styles.heroTitle}>
        <div>
          <span className={styles.label}>
            NBA · {teams.length} {en ? "teams" : "支球队"} · {photos.size}{" "}
            {en ? "photos" : "张实物图"}
          </span>
          <h1>{en ? "Teams & players" : "球队与球员"}</h1>
          <p>
            {en
              ? "Roster snapshot includes offseason entries. Contract types and subsequent moves are not reflected."
              : "名单含休赛期登记，不区分正式和双向合同。卡面球队可能与名单不同。"}
          </p>
          <a href={rosterSourceUrl} target="_blank" rel="noreferrer">
            NBA.com · {rosterUpdatedAt.slice(0, 10)}{" "}
            <ArrowUpRight size={13} aria-hidden />
          </a>
        </div>
        <Link className={styles.cta} href="/market">
          {en ? "Browse photos" : "进入实物卡目录"}
          <ArrowRight size={15} />
        </Link>
      </header>
      <RosterBrowser entries={entries} />
      <div className={styles.grid}>
        {(["West", "East"] as const).map((conference) => (
          <section key={conference}>
            <header className={styles.row}>
              <h2>
                {en
                  ? conference + "ern Conference"
                  : conference === "West"
                    ? "西部联盟"
                    : "东部联盟"}
              </h2>
              <small>
                {teams.filter((t) => t.conference === conference).length}{" "}
                {en ? "teams" : "支球队"}
              </small>
            </header>
            {teams
              .filter((t) => t.conference === conference)
              .map((team) => {
                const roster = entries.filter(
                  (p) => p.team === team.abbreviation,
                );
                const count = roster.filter((p) => p.cardId).length;
                return (
                  <div className={styles.item} key={team.id}>
                    <Link href={"/teams/" + team.slug} prefetch={false}>
                      <span
                        className={styles.mark}
                        style={{ "--club": team.color } as CSSProperties}
                      >
                        {team.abbreviation}
                      </span>
                      <div>
                        <b>{displayTeamName(team, locale)}</b>
                        <small>
                          {team.division} · {roster.length}{" "}
                          {en ? "players" : "位球员"}
                        </small>
                      </div>
                    </Link>
                    <Link
                      prefetch={false}
                      href={"/market?team=" + team.abbreviation}
                      aria-label={
                        team.abbreviation +
                        " · " +
                        count +
                        (en ? " photos" : " 张实物卡")
                      }
                    >
                      {count} {en ? "photos" : "张实物卡"} ↗
                    </Link>
                  </div>
                );
              })}
          </section>
        ))}
      </div>
    </main>
  );
}
