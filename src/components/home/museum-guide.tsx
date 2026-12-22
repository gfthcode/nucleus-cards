import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Locale } from "@/config/product";
import type { Card } from "@/types/domain";
import { getGalleryCards } from "@/lib/featured-cards";
import { getPlayer, teams } from "@/lib/demo-data";
import { matchesKind } from "@/lib/market-browser";
import { displayTeamName } from "@/i18n/display-names";
import { CardVisual } from "@/components/card-visual";
import { ReadingTable } from "./reading-table";
import styles from "@/app/museum.module.css";

// The annotated copy has its own serial number. Never transfer the label
// to a replacement photo, even one of the same parallel.
const whitmore = getGalleryCards().find(
  ({ card }) =>
    card.id === "photo-2026072238C211798" &&
    card.cardNumber === "129" &&
    card.image.backUrl?.endsWith(
      "/glfALpVAEP-P3keLSOhnLtqKv5oj99K-ikL-8s4s8aI",
    ),
);
const exhibits = {
  all: ["2026092327C265753", "全馆藏品", "All cards"],
  graded: ["2026092330C265355", "评级卡", "Graded cards"],
  auto: ["2026092355C265660", "签名卡", "Autographs"],
  gem: ["202607166C198441", "评级 10 分", "Grade 10"],
} as const;

export function MuseumGuide({ en }: { en: boolean }) {
  const stops = [
    ["spotlight", "本期特展", "Focus"],
    ["overview", "主题展柜", "Cases"],
    ...(whitmore ? [["reading-table", "翻卡细看", "Flip"]] : []),
    ["market", "球队索引", "Teams"],
    ["collection", "收藏室", "Collection"],
  ];
  return (
    <nav className={styles.guide} aria-label={en ? "Visit guide" : "观展导览"}>
      <b>{en ? "Gallery guide" : "观展导览"}</b>
      <div>
        {stops.map(([anchor, zh, english]) => (
          <a key={anchor} href={"#" + anchor}>
            {en ? english : zh}
          </a>
        ))}
      </div>
      <a href="#home">
        {en ? "Exhibition" : "展廊入口"}
        <ArrowUpRight size={15} aria-hidden />
      </a>
    </nav>
  );
}

export function ThemeIndex({
  en,
  facts,
  photos,
}: {
  en: boolean;
  facts: readonly (readonly [keyof typeof exhibits, string, string])[];
  photos: Card[];
}) {
  return (
    <>
      <header className={styles.intro}>
        <h2>{en ? "Explore by theme" : "主题展柜"}</h2>
        <p>
          {en
            ? "Look at the handwriting in the autograph case, or compare the corners and edges of graded cards."
            : "想看球员怎么签名，先逛签名卡。想细看卡况，再去评级卡展柜。"}
        </p>
      </header>
      <div className={styles.metrics}>
        {facts.map(([kind]) => {
          const [preferred, zh, english] = exhibits[kind];
          const cards = photos.filter((card) => matchesKind(card, kind));
          const cover =
            cards.find((card) => card.id === "photo-" + preferred) ?? cards[0];
          const player = cover && getPlayer(cover.playerId);
          if (!cover || !player) return null;
          const label = en ? english : zh;
          return (
            <Link
              href={kind === "all" ? "/market" : "/market?kind=" + kind}
              prefetch={false}
              key={kind}
              aria-label={label + " · " + cards.length}
            >
              <div className={styles.mount}>
                <CardVisual
                  card={cover}
                  player={player}
                  density="image"
                  trackLoad
                />
              </div>
              <div className={styles.tag}>
                <h3>{label}</h3>
                <span>
                  {cards.length} {en ? "cards" : "张"}
                </span>
                <ArrowUpRight size={20} aria-hidden />
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}

export function CardStudy() {
  return whitmore ? <ReadingTable row={whitmore} /> : null;
}

export function TeamIndex({
  locale,
  counts,
}: {
  locale: Locale;
  counts: Map<string, number>;
}) {
  const en = locale === "en";
  return (
    <div className={styles.teams}>
      {(["East", "West"] as const).map((conf) => (
        <div key={conf}>
          <h3>
            {en
              ? conf === "East"
                ? "Eastern Conference"
                : "Western Conference"
              : conf === "East"
                ? "东部联盟"
                : "西部联盟"}
          </h3>
          {teams
            .filter((t) => t.conference === conf)
            .map((team) => {
              const name = displayTeamName(team, locale);
              return (
                <Link
                  prefetch={false}
                  key={team.id}
                  href={"/market?team=" + team.abbreviation}
                  title={name}
                >
                  <b>{team.abbreviation}</b>
                  <span>{name}</span>
                  <small>{counts.get(team.id) ?? 0}</small>
                </Link>
              );
            })}
        </div>
      ))}
    </div>
  );
}
