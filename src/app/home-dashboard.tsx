import { examplePath } from "@/lib/public-links";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  ChartNoAxesColumn,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  WalletCards,
} from "lucide-react";
import { CardSpotlight } from "@/components/home/card-spotlight";
import { getLocale, getServerTranslator } from "@/i18n/server";
import { displayTeamName } from "@/i18n/display-names";
import { getFeaturedCards } from "@/lib/featured-cards";
import { cards, publicPhotoCards, getPlayer, teams } from "@/lib/demo-data";
import { photoCatalogSnapshot } from "@/lib/public-card-catalog";
import { hasAuthenticPhoto, matchesKind } from "@/lib/market-browser";
import styles from "./home.module.css";

const photos = publicPhotoCards.filter(hasAuthenticPhoto);
const teamCounts = new Map<string, number>();
for (const card of photos) {
  const id = getPlayer(card.playerId)?.currentTeamId;
  if (id) teamCounts.set(id, 1 + (teamCounts.get(id) ?? 0));
}
const featured = getFeaturedCards();
const facts = [
  ["all", "实物卡图", "Photographs"],
  ["graded", "评级卡", "Graded cards"],
  ["auto", "签名卡", "Autographs"],
  ["gem", "满分 10 级", "Grade 10"],
] as const;
const counts = facts.map(
  ([kind]) => photos.filter((card) => matchesKind(card, kind)).length,
);
const faq = ["price", "import", "ai", "privacy"] as const;
const movers = cards
  .filter((card) => card.demo && card.change30d != null)
  .sort((a, b) => Math.abs(b.change30d!) - Math.abs(a.change30d!))
  .slice(0, 5);

export default async function HomeDashboard() {
  const locale = await getLocale();
  const en = locale === "en";
  const t = getServerTranslator(locale);
  const shortcuts = [
    {
      icon: Search,
      href: "/market#market-search",
      title: t("homepage.feature.search.title"),
      text: en
        ? "Find a player, set or printed number."
        : "按球员、系列或卡号查找实物卡。",
    },
    {
      icon: Layers,
      href:
        "/market?compare=" +
        featured
          .slice(0, 2)
          .map((row) => row.card.id)
          .join(",") +
        "#compare",
      title: en ? "Compare cards" : "并排比卡",
      text: en
        ? "Check the grade, variant and photo source."
        : "并排核对版本、评级和图片出处。",
    },
    {
      icon: Sparkles,
      href: featured.length
        ? "/analysis?card=" + featured[0].card.id
        : "/analysis",
      title: t("homepage.feature.ai.title"),
      text: en
        ? "Review evidence and CourtMatch context."
        : "结合 CourtMatch 对位数据查看研究依据。",
    },
  ];
  return (
    <div className={styles.dashboard} id="collector-desk">
      <CardSpotlight rows={featured} />
      <section id="overview" aria-label={en ? "Card catalogue" : "卡片目录"}>
        <div className={styles.metrics}>
          {facts.map(([kind, zh, english], i) => (
            <Link
              key={kind}
              href={kind === "all" ? "/market" : "/market?kind=" + kind}
            >
              <span>
                {en ? english : zh}
                <ArrowUpRight size={14} aria-hidden />
              </span>
              <strong>{counts[i]}</strong>
            </Link>
          ))}
        </div>
        <div className={styles.caption}>
          <span>
            {en ? "Catalogue updated" : "卡图目录更新"} ·{" "}
            {photoCatalogSnapshot.fetchedAt.slice(0, 10)}
          </span>
          <Link href="/market#coverage">
            {en ? "Coverage & sources" : "覆盖与来源"}{" "}
            <ArrowRight size={13} aria-hidden />
          </Link>
        </div>
      </section>
      <section id="features" aria-label={t("homepage.section.features")}>
        <div className={styles.featureGrid}>
          {shortcuts.map(({ icon: Icon, href, title, text }) => (
            <Link href={href} key={href}>
              <Icon size={21} aria-hidden />
              <span>
                <b>{title}</b>
                <small>{text}</small>
              </span>
              <ArrowUpRight size={15} aria-hidden />
            </Link>
          ))}
        </div>
      </section>
      <div className={styles.discovery}>
        <section id="market" className={styles.panel}>
          <header>
            <h2>{en ? "Browse by team" : "按球队找卡"}</h2>
            <Link href="/teams">
              {t("navigation.teams")} <ArrowUpRight size={14} aria-hidden />
            </Link>
          </header>
          <div className={styles.teams}>
            {teams.map((team) => (
              <Link
                key={team.id}
                href={"/market?team=" + team.abbreviation}
                aria-label={
                  displayTeamName(team, locale) +
                  " · " +
                  (teamCounts.get(team.id) ?? 0)
                }
                title={displayTeamName(team, locale)}
              >
                <b>{team.abbreviation}</b>
                <span>{teamCounts.get(team.id) ?? 0}</span>
              </Link>
            ))}
          </div>
          <small>
            {en
              ? "Photographed cards by roster team. A card may show a previous team."
              : "按名单所属球队统计实物卡，卡面印刷球队可能不同。"}
          </small>
        </section>
        <section id="auction" className={styles.panel}>
          <header>
            <h2>{en ? "30-day movers" : "30 天涨跌榜"}</h2>
            <span>{en ? "Demo" : "演示样本"}</span>
          </header>
          {movers.map((card) => {
            const player = getPlayer(card.playerId)!;
            const pct = card.change30d!;
            return (
              <Link
                className={styles.mover}
                key={card.id}
                href={"/cards/" + card.id}
              >
                <span>
                  <b>{en ? player.name : player.displayNameZh}</b>
                  <small>
                    {card.releaseYear} {card.productLine}
                  </small>
                </span>
                <strong className={pct > 0 ? styles.up : styles.down}>
                  {pct > 0 ? "+" : ""}
                  {pct}%
                </strong>
              </Link>
            );
          })}
          <div className={styles.end}>
            <Link href="/market?scope=demo">
              {en ? "Demo market" : "演示行情"} <ArrowRight size={14} />
            </Link>
            <Link href="/auction-radar">
              {t("navigation.auctions")} <ArrowUpRight size={14} />
            </Link>
          </div>
        </section>
      </div>
      <section id="collection" className={styles.tools}>
        <h2>{t("homepage.section.collection")}</h2>
        <div>
          <Link href={examplePath}>
            <ChartNoAxesColumn size={16} />
            {en ? "Asking price vs. sale" : "挂牌与成交怎么区分"}
          </Link>
          <Link href="/portfolio">
            <WalletCards size={16} />
            {t("navigation.portfolio")}
          </Link>
          <Link href="/watchlist">
            <Star size={16} />
            {t("navigation.watchlist")}
          </Link>
          <Link href="/alerts">
            <Bell size={16} />
            {t("navigation.alerts")}
          </Link>
          <Link href="/collections/demo">
            <Layers size={16} />
            {t("homepage.publicCollection")}
          </Link>
          <Link href="/momentum">
            <ChartNoAxesColumn size={16} />
            {t("navigation.momentum")}
          </Link>
        </div>
      </section>
      <section id="scanner" className={styles.check}>
        <ShieldCheck size={23} aria-hidden />
        <div>
          <h2>{en ? "Check a card before adding it" : "入藏前核对卡片"}</h2>
          <p>
            {en
              ? "Match the year, number, variant and grade to the original photograph. A photo alone cannot verify a price."
              : "对照实物图核实年份、卡号、版本和评级。成交价格需要单独的交易凭证。"}
          </p>
        </div>
        <Link href="/analysis">
          {t("homepage.scanner.action")} <ArrowRight size={14} />
        </Link>
      </section>
      <section id="faq" className={styles.faq}>
        <header>
          <h2>{en ? "Collector FAQ" : "收藏常见问题"}</h2>
          <Link href="/methodology" id="methodology">
            {t("common.dataMethodology")} <ArrowUpRight size={14} />
          </Link>
        </header>
        {faq.map((key) => (
          <details key={key}>
            <summary>{t(`homepage.faq.${key}Question`)}</summary>
            <p>{t(`homepage.faq.${key}Answer`)}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
