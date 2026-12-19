/* eslint-disable @next/next/no-img-element */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { buildGeneratedCardArt, getCardImage } from "@/lib/card-images";
import { DisplayedAmount } from "@/components/currency-switcher";
import type { Card, Player } from "@/types/domain";
import styles from "./card-visual.module.css";
import { useI18n } from "@/i18n/client";
import { displayPlayerName } from "@/i18n/display-names";

export function CardVisual({
  card,
  player,
  side = "front",
  density = "default",
  linkSource = false,
}: {
  card: Card;
  player: Player;
  side?: "front" | "back";
  density?: "default" | "compact";
  linkSource?: boolean;
}) {
  const { locale, t } = useI18n();
  const playerName = displayPlayerName(player, locale);
  const image = getCardImage(card, player.name);
  const frame = useRef<HTMLDivElement>(null);
  const [remote, setRemote] = useState<{ id: string; url: string; sourceName: string; sourceUrl?: string } | null>(null);
  const liveImage = side === "front" && remote?.id === card.id ? remote : null;
  useEffect(() => {
    const element = frame.current;
    if (!element || !card.id.startsWith("catalog-") || side === "back") return;
    const controller = new AbortController();
    function loadImage() {
      const params = new URLSearchParams({ player: player.name, year: String(card.releaseYear), brand: card.brand, set: card.productLine });
      fetch(`/api/cards/catalog-image?${params.toString()}`, { signal: controller.signal })
        .then((response) => response.ok ? response.json() as Promise<{ image?: { url?: string; sourceName?: string; sourceUrl?: string } }> : null)
        .then((payload) => {
          if (payload?.image?.url && !controller.signal.aborted) {
            setRemote({
              id: card.id, url: payload.image.url,
              sourceName: payload.image.sourceName ?? "eBay Browse API listing image",
              sourceUrl: payload.image.sourceUrl,
            });
          }
        })
        .catch(() => undefined);
    }
    // Keep unviewed catalogue cards off the network so a detail route can load immediately.
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting) && !controller.signal.aborted) {
        observer?.disconnect();
        loadImage();
      }
    }, { rootMargin: "160px 0px" });
    if (observer) observer.observe(element);
    else loadImage();
    return () => {
      observer?.disconnect();
      controller.abort();
    };
  }, [card.id, card.releaseYear, card.brand, card.productLine, player.name, side]);
  const imageUrl = side === "back" ? image.backUrl : liveImage?.url ?? image.frontUrl;
  const [failedUrl, setFailedUrl] = useState<string>();
  // An external image may fail before hydration registers React's error listener.
  const inspectImage = useCallback((node: HTMLImageElement | null) => {
    if (node?.complete && node.naturalWidth === 0 && imageUrl) setFailedUrl(imageUrl);
  }, [imageUrl]);
  const fallback = side === "front" && imageUrl && failedUrl === imageUrl && !imageUrl.startsWith("data:")
    ? buildGeneratedCardArt(card, player.name) : null;
  const displayedUrl = fallback?.frontUrl ?? (imageUrl === failedUrl ? undefined : imageUrl);
  const cardNumber = "#" + card.cardNumber.replace(/^#+/, "");
  const change = card.change30d;
  const referenceAmount = card.latestSaleCny ?? card.latestListingCny;
  const isReferenceListing = card.latestSaleCny == null && card.latestListingCny != null;

  return <div className={`${styles.card} ${side === "back" ? styles.sideBack : ""} ${density === "compact" ? styles.compact : ""}`} aria-label={`${playerName} ${side === "front" ? t("market.front") : t("market.back")}`}>
    <div ref={frame} className={styles.imageWrap}>
      {displayedUrl ? <img ref={inspectImage} src={displayedUrl} loading={density === "compact" ? "lazy" : "eager"} onError={() => setFailedUrl(imageUrl)} alt={`${playerName} ${card.releaseYear} ${card.productLine} ${card.parallel} ${cardNumber}`} /> : <div className={styles.placeholder}><b>{side === "front" ? t("market.cardImage") : t("market.back")}</b><strong>{playerName}</strong><small>{card.releaseYear} · {card.brand} {card.productLine}<br />{card.parallel} · {cardNumber}<br />{t("market.noFiction")}</small></div>}
      {card.condition === "graded" && <span className={styles.grade}>{card.gradingCompany} {card.grade}</span>}
    </div>
    <div className={styles.meta}>
      <b className={styles.player}>{playerName}</b>
      <span className={styles.identity}>{card.releaseYear} {card.productLine} · {card.parallel} · {cardNumber}{fallback ? (locale === "en" ? " · Illustration" : " · 卡面示意图") : liveImage ? <> · {linkSource && liveImage.sourceUrl ? <a href={liveImage.sourceUrl} target="_blank" rel="noreferrer" className={styles.sourceLink}>{liveImage.sourceName}</a> : liveImage.sourceName}</> : image.sourceName ? <> · {image.sourceName}</> : ""}</span>
      <div className={styles.valueRow}><b><DisplayedAmount cny={referenceAmount} /></b><small className={change == null ? "" : change >= 0 ? styles.up : styles.down}>{isReferenceListing ? (locale === "en" ? "Reference listing · not a sale" : "参考挂牌 · 非成交") : change == null ? t("market.insufficientData") : `${change > 0 ? "+" : ""}${change}% / 30D`}</small></div>
    </div>
  </div>;
}
