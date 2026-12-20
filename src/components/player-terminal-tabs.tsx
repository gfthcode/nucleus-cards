"use client";

import { useInteractive } from "@/components/use-interactive";

import Link from "next/link";
import { useState } from "react";
import { Activity, HeartPulse, Layers3 } from "lucide-react";
import { PriceChart } from "@/components/price-chart";
import { SeasonLine } from "./season-line";
import { CardVisual } from "@/components/card-visual";
import { DisplayedAmount } from "@/components/currency-switcher";
import { useI18n } from "@/i18n/client";
import type { Card, Player } from "@/types/domain";
import type { CourtMatchPlayerContext } from "@/lib/courtmatch-context";
import styles from "./player-tabs.module.css";

export function PlayerTerminalTabs({
  player,
  cards,
  context,
}: {
  player: Player;
  cards: Card[];
  context?: CourtMatchPlayerContext;
}) {
  const interactive = useInteractive();
  const en = useI18n().locale === "en";
  const [tab, setTab] = useState<"market" | "data" | "cards">(
    cards.length ? "cards" : "data",
  );
  const demos = cards.filter((c) => c.demo && c.latestSaleCny != null);
  const tabs = [
    { id: "cards" as const, label: en ? "Cards" : "相关卡片", icon: Layers3 },
    {
      id: "market" as const,
      label: en ? "Market" : "行情趋势",
      icon: Activity,
    },
    {
      id: "data" as const,
      label: en ? "Player data" : "球员数据",
      icon: HeartPulse,
    },
  ];
  return (
    <section className={styles.panel}>
      <div
        className={styles.controls}
        role="group"
        aria-label={en ? "Player details" : "球员详情"}
      >
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            type="button"
            disabled={!interactive}
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            key={id}
          >
            <Icon size={15} aria-hidden />
            {label}
          </button>
        ))}
      </div>
      {tab === "cards" &&
        (cards.length ? (
          <div className={styles.related}>
            {cards.map((card) => (
              <Link href={"/cards/" + card.id} key={card.id}>
                <div>
                  <CardVisual card={card} player={player} density="image" />
                </div>
                <div>
                  <b>
                    {card.releaseYear} {card.productLine} #
                    {card.cardNumber.replace(/^#+/, "")}
                  </b>
                  <p>
                    {card.parallel === "Unspecified"
                      ? en
                        ? "No variant listed"
                        : "版本未披露"
                      : card.parallel}{" "}
                    ·{" "}
                    {card.photoEvidence?.sourceName ??
                      (en ? "Demo" : "演示样本")}
                  </p>
                  {card.demo && card.latestSaleCny != null && (
                    <DisplayedAmount cny={card.latestSaleCny} />
                  )}
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p>
            {en
              ? "No matched card in this catalogue."
              : "当前目录暂无匹配卡片。"}
          </p>
        ))}
      {tab === "market" && (
        <div>
          <h3>{en ? "Verified transactions" : "已核验成交"}</h3>
          <p>
            {en
              ? "No matched transaction in this snapshot. A missing price does not indicate a move."
              : "本次快照未提供对应的已核验成交，暂不判断涨跌。"}
          </p>
          {!!demos.length && (
            <details>
              <summary>
                {en ? "Explore demo prices" : "查看演示行情"} · {demos.length}
              </summary>
              <PriceChart />
              {demos.map((c) => (
                <p key={c.id}>
                  {c.releaseYear} {c.productLine} ·{" "}
                  <DisplayedAmount cny={c.latestSaleCny} /> ·{" "}
                  {en ? "Demo" : "演示"}
                </p>
              ))}
            </details>
          )}
        </div>
      )}
      {tab === "data" && (
        <div>
          {context ? (
            <>
              <h3>
                CourtMatch · {context.season} · {context.teamAbbreviation}
              </h3>
              <SeasonLine context={context} en={en} />
              <p>
                {en
                  ? "Points per 100 matchup possessions, scored / allowed"
                  : "每 100 个对位回合得分 / 失分"}{" "}
                ·{" "}
                {context.offensePointsPer100MatchupPossessions?.toFixed(1) ??
                  "—"}{" "}
                /{" "}
                {context.defensePointsAllowedPer100MatchupPossessions?.toFixed(
                  1,
                ) ?? "—"}
              </p>
              <p>
                {en ? "Possessions" : "对位回合"} ·{" "}
                {context.offenseMatchupPossessions} /{" "}
                {context.defenseMatchupPossessions} ·{" "}
                {context.lastUpdated.slice(0, 10)} ·{" "}
                <a href={context.sourceUrl} target="_blank" rel="noreferrer">
                  CourtMatch ↗
                </a>
              </p>
            </>
          ) : (
            <p>
              {en
                ? "No unique CourtMatch record matched this player."
                : "未找到可唯一对应的 CourtMatch 球员数据。"}
            </p>
          )}
          {player.demo && (
            <p>
              {en ? "Demo" : "演示数据"} · {player.points} PTS ·{" "}
              {player.rebounds} REB · {player.assists} AST · {player.minutes}{" "}
              MIN
            </p>
          )}
          <h3>{en ? "Injury history" : "伤病时间线"}</h3>
          <p>
            {en
              ? "No independently verified injury update."
              : "暂未接入已核实的伤病更新。"}
          </p>
        </div>
      )}
    </section>
  );
}
