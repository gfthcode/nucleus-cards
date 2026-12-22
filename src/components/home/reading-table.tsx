"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, RotateCw } from "lucide-react";
import { CardVisual } from "@/components/card-visual";
import { useInteractive } from "@/components/use-interactive";
import { useI18n } from "@/i18n/client";
import { displayPlayerName } from "@/i18n/display-names";
import type { GalleryRecord } from "@/lib/featured-cards";
import styles from "./reading-table.module.css";

export function ReadingTable({ row }: { row: GalleryRecord }) {
  const { locale } = useI18n();
  const en = locale === "en";
  const active = useInteractive();
  const [back, setBack] = useState(false);
  const { card, player } = row;
  const action = back
    ? en
      ? "Turn to the front"
      : "翻回正面"
    : en
      ? "Turn the card over"
      : "翻到背面";
  const number = card.cardNumber.replace(/^#+/, "");
  return (
    <section
      className={styles.table}
      id="reading-table"
      aria-labelledby="reading-question"
    >
      <div className={styles.intro}>
        <span>{en ? "A closer look" : "翻卡细看"}</span>
        <h2 id="reading-question">
          {en ? "One card, two numbers" : "一张卡，两个号码"}
        </h2>
        {back && card.image.backUrl ? (
          <p className={styles.closeup}>
            <span aria-hidden="true">
              <Image
                src={card.image.backUrl}
                unoptimized
                referrerPolicy="no-referrer"
                alt=""
                width={708}
                height={1192}
                loading="eager"
                onError={(event) => {
                  event.currentTarget.hidden = true;
                }}
              />
            </span>
            {en
              ? "Detail from the right edge, rotated"
              : "卡背右侧局部，转向放大"}
          </p>
        ) : (
          <p>
            {en
              ? "The grading label says #" +
                number +
                ". Turn the card over and look for a second number in the red strip on the right."
              : "评级标签上写着 #" +
                number +
                "。把卡翻过来，看看右侧的红色窄条里还印着什么。"}
          </p>
        )}
      </div>
      <figure className={styles.plate}>
        <button
          type="button"
          aria-label={action}
          onClick={() => setBack(!back)}
          disabled={!active}
        >
          <span className={styles.flip} data-back={back}>
            {(["front", "back"] as const).map((side) => (
              <span
                className={styles.face}
                key={side}
                aria-hidden={back !== (side === "back")}
              >
                <CardVisual
                  player={player}
                  card={card}
                  density="image"
                  side={side}
                  priority={back && side === "back"}
                  trackLoad
                />
              </span>
            ))}
          </span>
          <span className={styles.turn}>
            <RotateCw size={15} aria-hidden />
            {action}
          </span>
        </button>
        <figcaption>
          {displayPlayerName(player, locale)}
          <br />
          {card.releaseYear} {card.productLine} · {card.parallel}
          {" · "}
          <a href={card.image.sourceUrl} target="_blank" rel="noreferrer">
            {card.image.sourceName} ↗
          </a>
        </figcaption>
      </figure>
      <div className={styles.lesson}>
        <div aria-live="polite" aria-atomic="true">
          <div key={String(back)}>
            <strong>{back ? "060/299" : "#" + number}</strong>
            <h3>
              {back
                ? en
                  ? "Serial number"
                  : "限量编号"
                : en
                  ? "Card number"
                  : "系列卡号"}
            </h3>
            <p>
              {back
                ? en
                  ? "This is number 60 of 299. Every Whitmore Red Prizm in this run shares the card number #129, but each carries a different serial number."
                  : "这张红折限量 299 张，你看到的是第 60 张。同款的系列卡号都是 #129，每张的限量编号却各不相同。"
                : en
                  ? "Look up #129 in the 2023 Panini Prizm checklist to find Cam Whitmore. To identify this particular copy, read the back."
                  : "在 2023 年 Panini Prizm 的卡表里，查 #129 就能找到惠特摩尔。想认出眼前这一张，还得看卡背。"}
            </p>
          </div>
        </div>
        <div className={styles.actions}>
          <Link href={"/cards/" + card.id}>
            {en ? "View the record" : "查看这张卡的档案"}{" "}
            <ArrowRight size={15} />
          </Link>
          <Link href="/market?kind=back">
            {en ? "More double-sided photos" : "看更多双面卡图"}{" "}
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </section>
  );
}
