/* eslint-disable @next/next/no-img-element */
"use client";

import { type CSSProperties, useState } from "react";
import {
  buildGeneratedCardArt,
  getDisplayPhoto,
  type PhotoRef,
} from "@/lib/card-images";
import { DisplayedAmount } from "@/components/currency-switcher";
import type { Card, Player } from "@/types/domain";
import styles from "./card-visual.module.css";
import { useI18n } from "@/i18n/client";
import { displayPlayerName } from "@/i18n/display-names";
import type { CardSide, PendingFace } from "./use-card-turn";

export function CardVisual({
  card,
  player,
  side = "front",
  next,
  density = "default",
  priority = false,
  immediate = false,
  trackLoad = false,
  onPhotoError,
  linkSource = false,
}: {
  card: Pick<
    Card,
    | "id"
    | "brand"
    | "demo"
    | "releaseYear"
    | "productLine"
    | "cardNumber"
    | "parallel"
    | "latestSaleCny"
    | "latestListingCny"
    | "change30d"
    | "gradingCompany"
    | "grade"
  > & { image?: PhotoRef };
  player: Pick<Player, "name" | "displayNameZh">;
  linkSource?: boolean;
  onPhotoError?: () => void;
  side?: CardSide;
  next?: PendingFace;
  priority?: boolean;
  immediate?: boolean;
  trackLoad?: boolean;
  density?: "default" | "compact" | "image";
}) {
  const { locale, t } = useI18n();
  const playerName = displayPlayerName(player, locale);
  const image = getDisplayPhoto(card);
  const [failedUrl, setFailedUrl] = useState<string | undefined>();
  const imageUrl = side === "back" ? image?.backUrl : image?.frontUrl;
  const hasPhoto = usable(image, imageUrl) && imageUrl !== failedUrl;
  const imageOnly = density === "image";
  const illustration =
    card.demo &&
    !imageOnly &&
    side === "front" &&
    imageUrl &&
    imageUrl === failedUrl
      ? buildGeneratedCardArt(card, player.name)
      : null;
  const source =
    linkSource &&
    image &&
    "sourceUrl" in image &&
    typeof image.sourceUrl === "string" &&
    image.sourceUrl.startsWith("https://")
      ? image.sourceUrl
      : undefined;
  const number = card.cardNumber.replace(/^#+/, "");
  const parallel =
    card.parallel === "Unspecified" && locale !== "en"
      ? "版本未披露"
      : card.parallel;
  const cardIdentity = `${card.releaseYear} ${card.productLine} · ${parallel} · #${number}`;
  const referenceAmount = card.latestSaleCny ?? card.latestListingCny;
  const isReferenceListing =
    card.latestSaleCny == null && card.latestListingCny != null;
  const change = card.change30d;
  function face(which: CardSide, pending?: PendingFace) {
    const url = which === "back" ? image?.backUrl : image?.frontUrl;
    if (!image || !usable(image, url)) return null;
    return (
      <PhotoFace
        key={which + url}
        image={image}
        side={which}
        url={url}
        alt={`${playerName} ${cardIdentity} · ${which === "front" ? t("market.front") : t("market.back")}`}
        priority={priority || !!pending}
        compact={density === "compact"}
        immediate={immediate}
        trackLoad={trackLoad}
        retry={!card.demo}
        onReady={
          pending &&
          (() => {
            if (failedUrl === url) setFailedUrl(undefined);
            pending.ready();
          })
        }
        onFailure={
          pending?.failed ??
          (() => {
            setFailedUrl(url);
            onPhotoError?.();
          })
        }
      />
    );
  }

  return (
    <div
      className={`${styles.card} ${side === "back" ? styles.sideBack : ""} ${density === "compact" ? styles.compact : ""} ${imageOnly ? styles.imageOnly : ""}`}
      aria-label={`${playerName} ${side === "front" ? t("market.front") : t("market.back")}`}
      data-card-id={card.id}
      data-card-side={side}
      data-card-photo={hasPhoto ? "true" : "false"}
      aria-busy={next ? true : undefined}
    >
      <div className={styles.imageWrap}>
        {hasPhoto ? (
          face(side)
        ) : illustration ? (
          <img
            src={illustration.frontUrl}
            alt={
              playerName +
              " " +
              cardIdentity +
              " · " +
              (locale === "en" ? "Illustration" : "卡面示意图")
            }
            width={600}
            height={840}
          />
        ) : (
          <div className={styles.placeholder}>
            <b>
              {failedUrl && failedUrl === imageUrl && onPhotoError
                ? locale === "en" ? "Photo failed to load" : "卡图暂时无法加载"
                : side === "back"
                ? locale === "en"
                  ? "Back photo unavailable"
                  : "背面照片待补充"
                : locale === "en"
                  ? "Card photo unavailable"
                  : "实物卡图待补充"}
            </b>
            <strong>{playerName}</strong>
            {!(failedUrl && density === "compact" && onPhotoError) && (
              <small>{cardIdentity}</small>
            )}
          </div>
        )}
        {next && face(next.side, next)}
      </div>
      {!imageOnly && (
        <div className={styles.meta}>
          <div className={styles.nameRow}>
            <b className={styles.player}>{playerName}</b>
            {card.gradingCompany && (
              <span className={styles.grade}>
                {card.gradingCompany} {card.grade}
              </span>
            )}
          </div>
          <span className={styles.identity}>
            {cardIdentity}
            {illustration ? (
              locale === "en" ? (
                " · Illustration"
              ) : (
                " · 卡面示意图"
              )
            ) : source && hasPhoto ? (
              <>
                {" "}
                ·{" "}
                <a href={source} target="_blank" rel="noreferrer">
                  {locale === "en" ? "Photo source" : "图片来源"}
                </a>
              </>
            ) : null}
          </span>
          {(referenceAmount != null || change != null) && (
            <div className={styles.valueRow}>
              <b>
                <DisplayedAmount cny={referenceAmount} />
              </b>
              {(isReferenceListing || change != null) && (
                <small
                  className={
                    change == null ? "" : change >= 0 ? styles.up : styles.down
                  }
                >
                  {isReferenceListing
                    ? locale === "en"
                      ? "Reference listing · not a sale"
                      : "参考挂牌 · 非成交"
                    : `${change! > 0 ? "+" : ""}${change}% / 30D`}
                </small>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function usable(image: PhotoRef | undefined, url?: string): url is string {
  return (
    !!image?.imageVerified &&
    !!url &&
    (url.startsWith("https://") || /^\/(?!\/)/.test(url))
  );
}

// Confirmed on the original two-panel scans. Turn only the printed reverse
// inside its own frame so the neighbouring front stays completely clipped.
const reverseTurns: Record<string, string> = {
  "photo-gdc-30379": "left",
  "photo-gdc-31084": "left",
  "photo-gdc-31113": "left",
  "photo-gdc-30299": "left",
  "photo-gdc-31110": "left",
  "photo-gdc-31054": "left",
  "photo-gdc-11688": "right",
  "photo-gdc-11573": "right",
};

// Framing is determined by the verified scan and face, never a player name.
function frameFor(image: PhotoRef, side: CardSide) {
  const { cardId, width, height, frontUrl, backUrl } = image;
  if (
    cardId.startsWith("photo-gdc-") &&
    width &&
    height &&
    frontUrl === backUrl
  ) {
    // The front is the first panel of each paired original.
    return width > height
      ? { axis: "horizontal", ratio: width / (2 * height) }
      : { axis: "vertical", ratio: (2 * width) / height };
  }
  // Keep x=224…799 and full height on these padded portraits.
  if (
    width === 1024 &&
    height === 768 &&
    (cardId === "photo-cncz-10211" ||
      (cardId === "photo-cehu-13829" && side === "front"))
  ) {
    return { axis: "centered", ratio: 576 / 768 };
  }
  if (side !== "back") return null;
  if (cardId === "photo-bac-diawara-c14")
    return { axis: "sideways", ratio: 1393 / 1000 };
  if (cardId === "photo-sg106094")
    return { axis: "sideways", ratio: 800 / 571 };
  if (cardId === "photo-mk-10256654303396")
    return { axis: "sideways", ratio: 1094 / 796 };
  return null;
}

// The hidden face becomes the displayed element after decoding. Reusing it
// also works for sources that don't allow caching a second request.
function PhotoFace({
  image,
  side,
  url,
  alt,
  priority,
  compact,
  immediate,
  trackLoad,
  retry,
  onReady,
  onFailure,
}: {
  image: PhotoRef;
  side: CardSide;
  url: string;
  alt: string;
  priority: boolean;
  compact: boolean;
  immediate: boolean;
  trackLoad: boolean;
  retry: boolean;
  onReady?: () => void;
  onFailure: () => void;
}) {
  const [retried, setRetried] = useState(false);
  function fail() {
    if (retry && !retried) setRetried(true);
    else onFailure();
  }
  // Initial images may finish before hydration. A cancelled face or a
  // replaced retry must never commit a late decode to the current card.
  function check(node: HTMLImageElement | null) {
    if (!node?.complete || node.dataset.checked) return;
    node.dataset.checked = "true";
    if (!node.naturalWidth) return fail();
    if (trackLoad) node.dataset.loaded = "true";
    if (!onReady) return;
    if (!node.decode) return onReady();
    node.decode().then(
      () => {
        if (node.isConnected) onReady();
      },
      () => {
        if (node.isConnected) fail();
      },
    );
  }
  const photo = (
    <img
      key={retried ? "retry" : "first"}
      ref={check}
      src={url}
      alt={onReady ? "" : alt}
      aria-hidden={onReady ? true : undefined}
      width={image.width || 500}
      height={image.height || 700}
      loading={priority || immediate ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : compact ? "low" : "auto"}
      referrerPolicy="no-referrer"
      decoding={immediate && !onReady ? "sync" : "async"}
      onLoad={trackLoad || onReady ? (e) => check(e.currentTarget) : undefined}
      onError={(e) => check(e.currentTarget)}
    />
  );
  const spread = frameFor(image, side);
  if (!spread) return photo;
  return (
    <div
      className={styles.spread}
      data-spread={spread.axis}
      data-turn={side === "back" ? reverseTurns[image.cardId] : undefined}
      aria-hidden={onReady ? true : undefined}
    >
      <div
        className={styles.face}
        style={{ "--face-ratio": spread.ratio } as CSSProperties}
      >
        {photo}
      </div>
    </div>
  );
}
