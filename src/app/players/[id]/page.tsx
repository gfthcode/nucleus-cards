import { Suspense } from "react";
import type { MomentumPlayerInput } from "@/lib/momentum-players";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { PlayerTerminalTabs } from "@/components/player-terminal-tabs";
import { PlayerProfileHero } from "@/components/player-profile-hero";
import { getLocale } from "@/i18n/server";
import { displayPlayerName } from "@/i18n/display-names";
import { getCourtMatchPlayerContext } from "@/lib/courtmatch-context";
import styles from "@/components/player-tabs.module.css";
import { getPlayer, getPlayerCards, getTeam, players } from "@/lib/demo-data";
import { buildPlayerMomentum } from "@/lib/player-momentum";

export function generateStaticParams() {
  return players.map((player) => ({ id: player.id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/players/[id]">): Promise<Metadata> {
  const { id } = await params;
  const player = getPlayer(id);
  const locale = await getLocale();
  if (!player)
    return { title: locale === "en" ? "Player not found" : "球员不存在" };
  return {
    title:
      displayPlayerName(player, locale) +
      (locale === "en" ? " cards" : " 球星卡行情"),
    description:
      locale === "en"
        ? "Browse matched card photographs and season performance."
        : `查看 ${player.displayNameZh} 的名单球队、关联球星卡、赛季场均统计和对位表现。页面数据状态以来源标注为准。`,
    alternates: { canonical: `/players/${player.id}` },
  };
}

export default async function PlayerPage({
  params,
  searchParams,
}: PageProps<"/players/[id]">) {
  const { id } = await params;
  const { lead } = await searchParams;
  const player = getPlayer(id);
  if (!player) notFound();
  const team = player.currentTeamId ? getTeam(player.currentTeamId) : undefined;
  const en = (await getLocale()) === "en";
  const related = getPlayerCards(player.id).sort(
    (a, b) => Number(a.demo) - Number(b.demo),
  );
  const context = getCourtMatchPlayerContext(player.name, player.id);
  return (
    <main className="page-shell inner-page">
      <PlayerProfileHero
        player={player}
        team={team}
        lead={related[0]}
        selectedNumber={typeof lead === "string" ? lead : undefined}
      />
      <PlayerTerminalTabs
        key={player.id}
        player={player}
        cards={related}
        context={context}
      />
      <Suspense
        key={"momentum-" + player.id}
        fallback={
          <section className={styles.panel} role="status">
            <p>{en ? "Loading player momentum…" : "正在更新球员关注度…"}</p>
          </section>
        }
      >
        <PlayerMomentum
          player={{
            id: player.id,
            name: player.name,
            displayNameZh: player.displayNameZh,
            currentTeamId: player.currentTeamId,
            teamAbbreviation: team?.abbreviation,
          }}
          en={en}
        />
      </Suspense>
    </main>
  );
}

// The independent news feed must never hold back the card, season and matchup tabs.
async function PlayerMomentum({
  player,
  en,
}: {
  player: MomentumPlayerInput;
  en: boolean;
}) {
  const momentum = await buildPlayerMomentum(player).catch(() => null);
  const enough = momentum && momentum.dataQualityScore >= 40;
  return (
    <section className={styles.panel}>
      <div className={styles.title}>
        <h2>{en ? "Player momentum" : "球员关注度动量"}</h2>
        <Link href="/momentum">{en ? "Momentum radar" : "动量雷达"} ↗</Link>
      </div>
      {enough ? (
        <>
          <p>
            <b>{momentum.momentumScore}/100</b> ·{" "}
            {en ? "Data quality" : "数据质量"} {momentum.dataQualityScore}/100 ·{" "}
            {en ? "Confidence" : "置信度"} {momentum.confidence} · 7D{" "}
            {momentum.momentumChange7d ?? "—"}
          </p>
          {!en && (
            <>
              <p>{momentum.summary}</p>
              <p>
                短期 · {momentum.shortTermOutlook}　中期 ·{" "}
                {momentum.mediumTermOutlook}
              </p>
              <details>
                <summary>查看推动因素与风险</summary>
                {[...momentum.catalysts, ...momentum.risks].map((item) => (
                  <p key={item}>{item}</p>
                ))}
              </details>
            </>
          )}
        </>
      ) : (
        <p>
          {en
            ? "Current evidence is too limited for a momentum score. See the player data tab for matchup records."
            : "近期记录有限，暂不展示动量评分。可在球员数据中查看赛季对位。"}
        </p>
      )}
      {momentum?.events.map((event) => (
        <p key={event.id}>
          <a href={event.sourceUrl} target="_blank" rel="noreferrer">
            {event.headline} ↗
          </a>{" "}
          · {event.source}
        </p>
      ))}
    </section>
  );
}
