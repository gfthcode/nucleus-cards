"use client";

import { useInteractive } from "@/components/use-interactive";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, BookOpenCheck, Clock3 } from "lucide-react";
import { SeasonLine } from "./season-line";
import { CardVisual } from "@/components/card-visual";
import { useI18n } from "@/i18n/client";
import { displayPlayerName } from "@/i18n/display-names";
import type { AIAnalysis } from "@/lib/ai-analysis";
import type { Card, Player } from "@/types/domain";
import styles from "./analysis-research.module.css";

type Period = "7-30d" | "1-3m";
type Entry = { card: Card; player: Player };
type Props = Entry & {
  analyses: Record<Period, AIAnalysis>;
  targets: { id: string; label: string }[];
  queue: Entry[];
};

export function AnalysisResearch({
  card,
  player,
  analyses,
  targets,
  queue,
}: Props) {
  const { locale } = useI18n();
  const interactive = useInteractive();
  const en = locale === "en";
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [period, setPeriod] = useState<Period>("7-30d");
  const analysis = analyses[period];
  const context = analysis.courtMatchContext;
  const evidence = analysis.marketEvidence;
  const days = period === "7-30d" ? 30 : 90;
  const pct = analysis.observedPriceChangePct;
  const name = displayPlayerName(player, locale);
  const source = card.photoEvidence;
  const unavailable = en ? "Unavailable" : "暂无记录";
  const sales = card.demo
    ? en
      ? "Demo sales"
      : "演示成交"
    : en
      ? "Matched sales"
      : "已匹配成交";
  const fields = [
    [
      days + (en ? "D change" : " 天价格变化"),
      pct === null ? "—" : (pct > 0 ? "+" : "") + pct + "%",
    ],
    [sales + (en ? " · 30D" : " · 30 天"), evidence.sales30d],
    [en ? "Listings" : "挂牌记录", evidence.listings],
    [
      en ? "Evidence strength" : "证据强度",
      analysis.confidenceLevel === "low"
        ? en
          ? "Limited"
          : "有限"
        : analysis.confidenceLevel,
    ],
  ];
  const limitations = en
    ? [
        card.demo
          ? "Demo prices are independent of real sales."
          : "A photograph cannot establish a completed sale or price.",
        !evidence.sales30d
          ? "No matching completed sale in the catalogue."
          : "Compare sales for the same version, number and grade.",
        ...(context?.status === "stale"
          ? ["The matchup snapshot is historical."]
          : []),
      ]
    : analysis.keyNegativeFactors;
  const checks = en
    ? [
        "Verify the same number, parallel and grade.",
        "Look for new completed sales and exclude asking prices.",
        "Check the observation period and currency conversion.",
      ]
    : analysis.invalidationEvents.slice(0, 3);
  return (
    <div className={styles.page} aria-busy={pending}>
      <header className={styles.header}>
        <div>
          <h1>{en ? "Card research" : "卡片研究"}</h1>
          <p>
            {en
              ? "Check the edition against sales records, then explore the player’s season. This rule-based review does not predict prices."
              : "先核对这张卡的版本和成交记录，再看球员这个赛季的表现。以下解读基于固定规则，不预测价格。"}
          </p>
        </div>
        <a href="#research-desk">
          {en ? "Private workspace" : "私有研究工作台"} <ArrowRight size={15} />
        </a>
      </header>
      <div className={styles.controls}>
        <label>
          {en ? "Research card" : "研究卡片"}
          <select
            aria-label={en ? "Research card" : "研究卡片"}
            value={card.id}
            disabled={pending || !interactive}
            onChange={(event) => {
              const href =
                "/analysis?card=" +
                encodeURIComponent(event.currentTarget.value);
              startTransition(() => router.replace(href, { scroll: false }));
            }}
          >
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <div role="group" aria-label={en ? "Observation period" : "观察周期"}>
          {(["7-30d", "1-3m"] as const).map((p) => (
            <button
              type="button"
              key={p}
              disabled={!interactive}
              aria-pressed={p === period}
              onClick={() => setPeriod(p)}
            >
              {p === "7-30d" ? 30 : 90}
              {en ? " days" : " 天"}
            </button>
          ))}
        </div>
      </div>
      <section className={styles.lead}>
        <Link
          href={"/cards/" + card.id}
          className={styles.photo}
          aria-label={name}
        >
          <CardVisual
            key={card.id}
            card={card}
            player={player}
            density="image"
            priority
          />
        </Link>
        <div>
          <span className={styles.eyebrow}>
            <BookOpenCheck size={15} aria-hidden />
            {card.demo
              ? en
                ? "Demo sample"
                : "演示样本"
              : source?.sourceName}{" "}
            · {en ? "Rule-based" : "规则分析"}
          </span>
          <h2>{name}</h2>
          <p>
            {card.releaseYear} {card.productLine} #
            {card.cardNumber.replace(/^#+/, "")} ·{" "}
            {card.parallel === "Unspecified"
              ? en
                ? "Variant unlisted"
                : "版本未披露"
              : card.parallel}{" "}
            {card.gradingCompany} {card.grade}
          </p>
          <dl>
            {fields.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <h3>
            {card.demo
              ? en
                ? "Demo prices only"
                : "价格仅供演示"
              : !evidence.sales30d
                ? en
                  ? "No verified sale for this version"
                  : "尚无同版本的已核验成交"
                : en
                  ? "Check comparable sales"
                  : "核对可比成交"}
          </h3>
          <p>
            {en
              ? "Match year, number, variant and grade before comparing. Player performance alone cannot establish card value."
              : analysis.peerComparison}
          </p>
          <div className={styles.links}>
            <Link href={"/cards/" + card.id}>
              {en ? "Card details" : "卡片详情"} <ArrowRight size={14} />
            </Link>
            <Link
              href={
                "/market?compare=" +
                encodeURIComponent(card.id) +
                (card.demo ? "&scope=all" : "")
              }
            >
              {en ? "Compare cards" : "并排比卡"} <ArrowRight size={14} />
            </Link>
            {source && (
              <a href={source.sourceUrl} target="_blank" rel="noreferrer">
                {source.sourceName} · {source.retrievedAt.slice(0, 10)}{" "}
                <ArrowUpRight size={14} />
              </a>
            )}
          </div>
        </div>
      </section>
      <section className={styles.context} aria-labelledby="court-season">
        <div className={styles.header}>
          <h3 id="court-season">
            {en ? "Season performance" : "赛季表现"} · CourtMatch{" "}
            {context?.season}
          </h3>
          {context && (
            <a
              href={context.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {en ? "View matchups" : "查看球员对位"} <ArrowUpRight size={15} />
            </a>
          )}
        </div>
        {context ? (
          <>
            <SeasonLine context={context} en={en} />
            <div className={styles.stats}>
              <div>
                <p>
                  {en
                    ? "Points scored / 100 matchup possessions"
                    : "每 100 个对位回合得分"}
                </p>
                <b>
                  {context.offensePointsPer100MatchupPossessions?.toFixed(1) ??
                    unavailable}
                </b>
                <small>
                  {context.offenseMatchupPossessions}{" "}
                  {en ? "possessions" : "回合"} · {context.offenseOpponentCount}{" "}
                  {en ? "opponents" : "名对手"}
                </small>
              </div>
              <div>
                <p>
                  {en
                    ? "Points allowed / 100 matchup possessions"
                    : "每 100 个对位回合失分"}
                </p>
                <b>
                  {context.defensePointsAllowedPer100MatchupPossessions?.toFixed(
                    1,
                  ) ?? unavailable}
                </b>
                <small>
                  {context.defenseMatchupPossessions}{" "}
                  {en ? "possessions" : "回合"} · {context.defenseOpponentCount}{" "}
                  {en ? "opponents" : "名对手"}
                </small>
              </div>
              <div>
                <p>{en ? "Matchups as of" : "对位数据更新"}</p>
                <b>
                  <time dateTime={context.lastUpdated}>
                    {context.lastUpdated.slice(0, 10)}
                  </time>
                </b>
                <small>
                  <Clock3 size={13} aria-hidden />{" "}
                  {context.status === "stale"
                    ? en
                      ? "Historical only"
                      : "仅作历史背景"
                    : en
                      ? "Season teams"
                      : "统计期球队"}{" "}
                  · {context.teamAbbreviation}
                </small>
              </div>
            </div>
            <small>
              {en
                ? "Matchup rates exclude zero-possession records. The two sources update independently."
                : context.metricNote}{" "}
              · {context.dataSource}
              {context.status === "snapshot" && (
                <a href={context.datasetUrl} target="_blank" rel="noreferrer">
                  {en ? "Source manifest" : "数据清单"}{" "}
                  <ArrowUpRight size={13} aria-hidden />
                </a>
              )}
            </small>
          </>
        ) : (
          <p>
            {en
              ? "No unambiguous record matched this player."
              : "暂无唯一匹配的球员记录，未引用其他球员数据。"}
          </p>
        )}
      </section>
      <div className={styles.ledger}>
        <section>
          <h3>{en ? "Evidence limits" : "证据与限制"}</h3>
          {limitations.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </section>
        <section>
          <h3>{en ? "What to check next" : "后续核对"}</h3>
          {checks.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </section>
      </div>
      <details className={styles.context}>
        <summary>
          {en ? "Sources and method" : "数据来源与方法"} ·{" "}
          {analysis.modelVersion}
        </summary>
        <p>
          {en ? "Field coverage" : "字段完整度"} {analysis.dataCompleteness}/100
          ·{" "}
          {en
            ? "This measures metadata coverage, not probability."
            : "完整度只衡量字段覆盖。"}
        </p>
        {!en &&
          analysis.keyPositiveFactors.map((line) => <p key={line}>{line}</p>)}
        {analysis.evidence.map((item) => (
          <p key={item.source + item.label}>
            {en
              ? item.source.includes("CourtMatch")
                ? item.source
                : item.label.includes("球员目录")
                  ? "NBA roster"
                  : (source?.sourceName ?? "Demo data")
              : item.label + " · " + item.source}{" "}
            · {item.updatedAt.slice(0, 10)}
          </p>
        ))}
        <small>
          {en
            ? "Rule-based analysis for collectors. No investment advice."
            : analysis.disclaimer}
        </small>
      </details>
      <section>
        <h3>{en ? "Continue researching" : "继续研究"}</h3>
        <div className={styles.queue}>
          {queue.map((row) => (
            <Link
              key={row.card.id}
              href={"/analysis?card=" + encodeURIComponent(row.card.id)}
              prefetch={false}
            >
              <b>{displayPlayerName(row.player, locale)}</b>
              <small>
                {row.card.releaseYear} {row.card.productLine} · #
                {row.card.cardNumber.replace(/^#+/, "")}
              </small>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
