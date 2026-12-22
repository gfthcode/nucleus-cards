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
import classic from "./home.module.css";
import exhibition from "./museum.module.css";
import {
  MuseumGuide,
  ThemeIndex,
  TeamIndex,
  CardStudy,
} from "@/components/home/museum-guide";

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
const visitorQuestions = [
  [
    "卡图旁的来源能证明成交价吗？",
    "来源链接能帮你核对原图和版本。判断成交价还要看同款、同等级的成交记录，涨跌榜上的演示数字不能拿来估价。",
    "Does a photo source prove the sale price?",
    "Use the source to check the scan and edition. To compare prices, find a recorded sale for the same variant and grade. The demo chart illustrates how changes work.",
  ],
  [
    "我手里也有这张卡，怎么记下来？",
    "打开藏品档案，点「加入持仓」，再核对自己这张卡的版本和评级。只想留着以后看，可以先加关注。",
    "How do I record a card I own?",
    "Open its record and add it to your portfolio. Check the edition and grade against your copy. Save it to your watchlist if you just want to come back later.",
  ],
  [
    "卡片研究能帮我看什么？",
    "先核对卡号、平行版本和评级，再看有没有可比的成交。CourtMatch 的比赛数据可以补充球员近况，不能据此预测卡价。",
    "What can I learn at the research desk?",
    "Check the number, parallel and grade, then look for comparable sales. CourtMatch adds context on the player’s season. It cannot predict card prices.",
  ],
  [
    "其他访客能看见我的买入价吗？",
    "公开收藏和个人持仓分开展示。持仓里的成本和盈亏默认隐藏，想自己核对时再展开。",
    "Can visitors see what I paid?",
    "Public collections are separate from your portfolio. Your costs and gains are hidden by default. Reveal them in your portfolio when you want to check them.",
  ],
] as const;
const movers = cards
  .filter((card) => card.demo && card.change30d != null)
  .sort((a, b) => Math.abs(b.change30d!) - Math.abs(a.change30d!))
  .slice(0, 5);

export default async function HomeDashboard({
  museum = false,
}: {
  museum?: boolean;
}) {
  const styles = museum ? exhibition : classic;
  const locale = await getLocale();
  const en = locale === "en";
  const t = getServerTranslator(locale);
  const shortcuts = [
    {
      icon: Search,
      href: "/market#market-search",
      title: t("homepage.feature.search.title"),
      text: museum
        ? en
          ? "Try Curry or #172 to find a card you remember from the gallery."
          : "还记得刚才那张卡吗？试试搜「库里」或「#172」。"
        : en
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
      text: museum
        ? en
          ? "Look at the borders of two Prizms side by side, then compare their grades."
          : "把两张 Prizm 放在一起，看看边框的折光和评级差在哪儿。"
        : en
          ? "Check the grade, variant and photo source."
          : "并排核对版本、评级和图片出处。",
    },
    {
      icon: Sparkles,
      href: featured.length
        ? "/analysis?card=" + featured[0].card.id
        : "/analysis",
      title: t("homepage.feature.ai.title"),
      text: museum
        ? en
          ? "Check sales of the same edition and explore matchups on CourtMatch."
          : "查一查同款有没有成交记录，再去 CourtMatch 看球员对位。"
        : en
          ? "Review evidence and CourtMatch context."
          : "结合 CourtMatch 对位数据查看研究依据。",
    },
  ];
  return (
    <div className={styles.dashboard} id="collector-desk">
      {museum && <MuseumGuide en={en} />}
      <div id="spotlight">
        <CardSpotlight rows={featured} museum={museum} />
      </div>
      <section id="overview" aria-label={en ? "Card catalogue" : "卡片目录"}>
        {museum ? (
          <ThemeIndex en={en} facts={facts} photos={photos} />
        ) : (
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
        )}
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
      {museum && <CardStudy />}
      <section id="features" aria-label={t("homepage.section.features")}>
        {museum && <h2>{en ? "Research desk" : "藏品研究室"}</h2>}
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
          {museum ? (
            <TeamIndex locale={locale} counts={teamCounts} />
          ) : (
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
          )}
          <small>
            {!museum
              ? en
                ? "Photographed cards by roster team. A card may show a previous team."
                : "按名单所属球队统计实物卡，卡面印刷球队可能不同。"
              : en
                ? "Counts follow the roster snapshot. The team printed on a card can differ."
                : "数字是每队收录的卡图数。按名单快照归队，老卡上可能印着球员曾效力的球队。"}
          </small>
        </section>
        <section id="auction" className={styles.panel}>
          <header>
            <h2>{en ? "30-day movers" : "30 天涨跌榜"}</h2>
            <span>{en ? "Demo" : "演示样本"}</span>
          </header>
          {museum && (
            <p>
              {en
                ? "These figures illustrate price changes using sample data. They do not record sales of the exhibits."
                : "这里用示例数据演示涨跌幅，展品的实际成交价需另行核实。"}
            </p>
          )}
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
        <h2>
          {museum
            ? en
              ? "Your collection"
              : "我的收藏室"
            : t("homepage.section.collection")}
        </h2>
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
          <h2>
            {museum
              ? en
                ? "Before you collect"
                : "入藏前，再看一眼"
              : en
                ? "Check a card before adding it"
                : "入藏前核对卡片"}
          </h2>
          <p>
            {!museum
              ? en
                ? "Match the year, number, variant and grade to the original photograph. A photo alone cannot verify a price."
                : "对照实物图核实年份、卡号、版本和评级。成交价格需要单独的交易凭证。"
              : en
                ? "Check the year, number, parallel and grade against the scan. To compare a price, look for a sale of that exact edition."
                : "比价时，把年份、卡号、平行版本和评级逐项对上，再找同款的成交凭证。"}
          </p>
        </div>
        <Link href="/analysis">
          {t("homepage.scanner.action")} <ArrowRight size={14} />
        </Link>
      </section>
      <section id="faq" className={styles.faq}>
        <header>
          <h2>
            {museum
              ? en
                ? "Visitor questions"
                : "逛展常见问题"
              : en
                ? "Collector FAQ"
                : "收藏常见问题"}
          </h2>
          <Link href="/methodology" id="methodology">
            {t("common.dataMethodology")} <ArrowUpRight size={14} />
          </Link>
        </header>
        <div>
          {museum && (
            <details>
              <summary>
                {en ? "Where does a framed card go?" : "装裱好的卡片存在哪里？"}
              </summary>
              <p>
                {en
                  ? "Open the bag at the top of the gallery on this device. It keeps your frame and mat choices. It never places orders or adds cards to your portfolio."
                  : "点展廊右上角的收藏袋，就能在这台设备上找回选过的画框和卡衬。预览不会下单，也不会写入个人持仓。"}
              </p>
            </details>
          )}
          {museum
            ? visitorQuestions.map(
                ([question, answer, questionEn, answerEn]) => (
                  <details key={question}>
                    <summary>{en ? questionEn : question}</summary>
                    <p>{en ? answerEn : answer}</p>
                  </details>
                ),
              )
            : faq.map((key) => (
                <details key={key}>
                  <summary>{t(`homepage.faq.${key}Question`)}</summary>
                  <p>{t(`homepage.faq.${key}Answer`)}</p>
                </details>
              ))}
        </div>
      </section>
      {museum && (
        <a className={styles.returnLink} href="#home">
          {en ? "Back to the gallery" : "回到展廊"}{" "}
          <ArrowUpRight size={16} aria-hidden />
        </a>
      )}
    </div>
  );
}
