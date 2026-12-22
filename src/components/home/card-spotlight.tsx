"use client";
import { useInteractive } from "@/components/use-interactive";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from "lucide-react";
import { CardVisual } from "@/components/card-visual";
import { useI18n } from "@/i18n/client";
import { displayPlayerName } from "@/i18n/display-names";
import type { FeaturedCardRecord } from "@/lib/featured-cards";
import styles from "./spotlight.module.css";

export function CardSpotlight({ rows }: { rows: FeaturedCardRecord[] }) {
  const { locale, t } = useI18n();
  const en = locale === "en";
  const interactive = useInteractive();
  const [index, setIndex] = useState(0);
  const [play, setPlay] = useState<boolean | null>(null);
  const [hover, setHover] = useState(false);
  const [reduced, setReduced] = useState(true);
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(motion.matches);
    sync();
    motion.addEventListener("change", sync);
    return () => motion.removeEventListener("change", sync);
  }, []);
  const playing = play ?? !reduced;
  useEffect(() => {
    if (hover || !playing || rows.length < 2) return;
    const node = section.current;
    if (!node) return;
    let timer: number | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      window.clearInterval(timer);
      if (entry.isIntersecting)
        timer = window.setInterval(() => {
          if (!document.hidden) setIndex((i) => (i + 1) % rows.length);
        }, 9500);
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, [playing, rows.length, hover]);

  if (!rows.length)
    return (
      <h1>
        <Link href="/market">{t("market.title")}</Link>
      </h1>
    );
  const { card, player } = rows[index];
  const name = displayPlayerName(player, locale);
  const detail = "/cards/" + card.id;
  function select(next: number) {
    setPlay(false);
    setIndex((next + rows.length) % rows.length);
  }
  return (
    <section
      ref={section}
      className={styles.spotlight}
      aria-label={en ? "Featured cards" : "精选实物卡"}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={(event) => {
        if (event.target.matches(":focus-visible")) setPlay(false);
      }}
    >
      <div className={styles.info}>
        <div className={styles.hint}>
          {en ? "NBA cards" : "NBA 球星卡"} <span>/</span>{" "}
          {en ? "Spotlight" : "本期精选"}
        </div>
        <div aria-live={playing ? "off" : "polite"} aria-atomic="true">
          <h1>{name}</h1>
          {name !== player.name && (
            <span className={styles.original}>{player.name}</span>
          )}
          <p className={styles.edition}>
            {card.releaseYear} {card.productLine}
          </p>
          <p className={styles.version}>
            {card.parallel} · #{card.cardNumber.replace(/^#+/, "")}
          </p>
          <p className={styles.source}>
            {card.gradingCompany && (
              <b>
                {card.gradingCompany} {card.grade}
              </b>
            )}
            <a
              href={card.photoEvidence?.sourceUrl}
              target="_blank"
              rel="noreferrer"
            >
              {card.photoEvidence?.sourceName}{" "}
              <ArrowUpRight size={13} aria-hidden />
            </a>
          </p>
        </div>
        <div className={styles.actions}>
          <Link href={detail}>
            {en ? "View card" : "查看卡片"}{" "}
            <ArrowUpRight size={16} aria-hidden />
          </Link>
          <Link href="/market">{t("homepage.exploreMarket")}</Link>
        </div>
      </div>
      <div className={styles.stage}>
        <Link
          href={detail}
          aria-label={en ? "Open " + name : "打开 " + name}
          className={styles.heroCard}
        >
          <CardVisual
            key={card.id}
            card={card}
            player={player}
            density="image"
            priority
          />
        </Link>
      </div>
      <div className={styles.selector}>
        <div className={styles.controller}>
          <button
            type="button"
            disabled={!interactive}
            aria-label={en ? "Previous card" : "上一张卡"}
            onClick={() => select(index - 1)}
          >
            <ChevronLeft size={17} />
          </button>
          <span>
            {String(index + 1).padStart(2, "0")} <i>/</i>{" "}
            {String(rows.length).padStart(2, "0")}
          </span>
          <button
            type="button"
            disabled={!interactive}
            aria-label={en ? "Next card" : "下一张卡"}
            onClick={() => select(index + 1)}
          >
            <ChevronRight size={17} />
          </button>
          <button
            type="button"
            disabled={!interactive}
            aria-label={
              playing
                ? en
                  ? "Pause rotation"
                  : "暂停轮播"
                : en
                  ? "Start rotation"
                  : "开始轮播"
            }
            onClick={() => {
              setHover(false);
              setPlay(!playing);
            }}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
          </button>
        </div>
        <div className={styles.choices}>
          {rows.map(({ card: item, player: person }, i) => (
            <button
              type="button"
              disabled={!interactive}
              key={item.id}
              aria-pressed={i === index}
              aria-label={
                (en ? "Show " : "显示 ") + displayPlayerName(person, locale)
              }
              onClick={() => select(i)}
            >
              <span className={styles.thumb}>
                <CardVisual card={item} player={person} density="image" />
              </span>
              <span className={styles.choiceCopy}>
                <b>{displayPlayerName(person, locale)}</b>
                <small>
                  {item.releaseYear} · {item.gradingCompany} {item.grade}
                </small>
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
