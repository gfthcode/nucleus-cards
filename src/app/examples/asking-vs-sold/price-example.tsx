"use client";

import Link from "next/link";
import { ArrowUpRight, ArrowRight, RotateCcw, Check } from "lucide-react";
import { useInteractive } from "@/components/use-interactive";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { CopyPublicLink, RepositoryLink } from "@/components/public-links";
import { courtExample } from "@/lib/public-links";
import styles from "./example.module.css";

type Props = {
  url: string;
  card: { id: string; name: string; spec: string };
  sales: { id: string; date: string; original: string; cny: number }[];
  asking: number;
  range: [number, number];
};

const yuan = (price: number) => "¥" + price.toLocaleString("en-US");

export function PriceExample({ card, sales, asking, range, url }: Props) {
  const interactive = useInteractive();
  const [filtered, setFiltered] = useState(false);
  const { locale, setLocale } = useI18n();
  const en = locale === "en";
  const difference = asking - range[1];
  const amount = yuan(asking);
  return (
    <main id="main-content" className={styles.page}>
      <div className={styles.sheet}>
        <header className={styles.head}>
          <Link href="/" className={styles.brand}>Nucleus Cards</Link>
          <div>
            <button disabled={!interactive} type="button" onClick={() => setLocale(en ? "zh-CN" : "en")}>{en ? "中文" : "EN"}</button>
            <RepositoryLink placement="example" />
          </div>
        </header>
        <div className={styles.spread}>
          <article>
            <span className={styles.kicker}>{en ? "Card study   /   Demo data" : "读懂一张卡　/　演示数据"}</span>
            <h1>{en ? "Did this card sell for " : "这张卡，真卖了"}<em>{amount}{en ? "?" : " 吗？"}</em></h1>
            <p>{en
              ? "Same player, same parallel, same grade. Filter the three prices to see which ones a collector can use as sales evidence."
              : "同一张文班亚马新秀卡，同版、同评级。三条记录都标了价，哪两条能用来判断成交区间？"}</p>
            <div className={styles.identity}>
              <strong>{card.name}</strong><span>{card.spec}</span>
            </div>
          </article>
          <section className={styles.ledger} aria-label={en ? "Price records" : "价格记录"}>
            <header>
              <span>{en ? "Price records · CNY" : "价格记录 · 人民币"}</span>
              <b>{filtered ? "02" : "03"} / 03</b>
            </header>
            <div className={styles.rows}>
              <div className={filtered ? styles.excluded : ""}>
                <div>
                  <strong>{en ? "Asking price" : "在售挂牌"}</strong>
                  <small>{filtered ? (en ? "Excluded" : "已排除") : (en ? "Seller’s asking price" : "卖家报价")}</small>
                </div>
                <b>{amount}</b>
              </div>
              {sales.map((sale) => (
                <div key={sale.id}>
                  <div>
                    <strong>{en ? "Sample sale" : "成交样本"} {filtered && <Check size={15} aria-hidden />}</strong>
                    <small>{sale.date} · {sale.original}</small>
                  </div>
                  <b>{yuan(sale.cny)}</b>
                </div>
              ))}
            </div>
            <div className={styles.answer} role="status">
              {filtered ? <>
                <strong>{yuan(range[0])} – {yuan(range[1])}</strong>
                <p>{en
                  ? "Only two sales qualify. The seller’s ask is " + yuan(difference) + " above the higher sale. Two sales give a range. A reliable market estimate needs more evidence."
                  : "挂牌比两笔成交中的高价多 " + yuan(difference) + "。样本只有两笔，先看区间，无法据此确定市价。"}</p>
              </> : <p>{en ? "Prices are converted to CNY for comparison. All three records are illustrative." : "为方便比较，外币已折算成人民币。三条记录均为演示样本。"}</p>}
            </div>
            <button disabled={!interactive} type="button" className={styles.filter} onClick={() => setFiltered(!filtered)}>
              {filtered ? (en ? "Show the listing again" : "重新显示挂牌价") : (en ? "See the sold range" : "排除挂牌，看成交区间")}
              {filtered ? <RotateCcw size={16} aria-hidden /> : <ArrowRight size={18} aria-hidden />}
            </button>
          </section>
        </div>
        <nav className={styles.links} aria-label={en ? "Explore and share" : "继续查看和分享"}>
          <Link href={"/cards/" + card.id + "#recent-sales"}>{en ? "Inspect the sales" : "查看单卡成交记录"} <ArrowUpRight size={15} /></Link>
          <a href={courtExample}>{en ? "Wembanyama vs. Green on CourtMatch" : "去 CourtMatch 看文班亚马对位格林"} <ArrowUpRight size={15} /></a>
          <CopyPublicLink url={url} />
        </nav>
        <p className={styles.disclaimer}>{en ? "Demo data for learning how to read a card. No live prices or valuation advice." : "示例用于说明球星卡数据口径。所有金额均为演示数据，不代表实时行情或估值建议。"}</p>
      </div>
    </main>
  );
}
