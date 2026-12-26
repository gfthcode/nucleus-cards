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

export function CardVisual({
  card,
  player,
  side = "front",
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
  side?: "front" | "back";
  priority?: boolean;
  immediate?: boolean;
  trackLoad?: boolean;
  density?: "default" | "compact" | "image";
}) {
  const { locale, t } = useI18n();
  const playerName = displayPlayerName(player, locale);
  const image = getDisplayPhoto(card);
  const [failedUrl, setFailedUrl] = useState<string | undefined>();
  const [retriedUrl, setRetriedUrl] = useState<string>();
  const imageUrl = side === "back" ? image?.backUrl : image?.frontUrl;
  const retrying = imageUrl === retriedUrl;
  function failPhoto() {
    // Remount once on a transient CDN error. Preserve the exact reviewed URL.
    if (imageUrl && image?.imageVerified && !card.demo && !retrying) {
      setRetriedUrl(imageUrl);
      return;
    }
    setFailedUrl(imageUrl);
    onPhotoError?.();
  }
  // The server-rendered photo can finish or fail before hydration.
  function checkLoaded(node: HTMLImageElement | null) {
    if (!node?.complete) return;
    if (!node.naturalWidth) failPhoto();
    else if (trackLoad) node.dataset.loaded = "true";
  }
  const hasPhoto = Boolean(
    imageUrl &&
    image?.imageVerified &&
    (imageUrl.startsWith("https://") || /^\/(?!\/)/.test(imageUrl)) &&
    imageUrl !== failedUrl,
  );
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
  // The two shop photos are 1024×768 with white side gutters. The widest
  // portrait spans x=234…789. Keep x=224…799 and the entire original height.
  // Edwards' reverse is a full-width landscape, so it needs no framing.
  const paddedPortrait =
    image?.width === 1024 && image.height === 768 &&
    (card.id === "photo-cncz-10211" ||
      (card.id === "photo-cehu-13829" && side === "front"));
  // These reviewed originals contain two equal panels, front first.
  const spread =
    card.id.startsWith("photo-gdc-") &&
    image?.width && image.height &&
    image.frontUrl === image.backUrl
      ? image.width > image.height
        ? { axis: "horizontal", ratio: image.width / (2 * image.height) }
        : { axis: "vertical", ratio: (2 * image.width) / image.height }
      : paddedPortrait
        ? { axis: "centered", ratio: 576 / 768 }
        : card.id === "photo-bac-diawara-c14" && side === "back"
          ? { axis: "sideways", ratio: 1393 / 1000 }
          : null;
  const photo = hasPhoto && imageUrl ? (
    <img
      key={retrying ? "retry:" + imageUrl : imageUrl}
      ref={checkLoaded}
      src={imageUrl}
      alt={`${playerName} ${cardIdentity} · ${side === "front" ? t("market.front") : t("market.back")}`}
      width={image?.width || 500}
      height={image?.height || 700}
      loading={priority || immediate ? "eager" : "lazy"}
      fetchPriority={
        priority ? "high" : density === "compact" ? "low" : "auto"
      }
      referrerPolicy="no-referrer"
      decoding={immediate ? "sync" : "async"}
      onLoad={trackLoad ? (e) => checkLoaded(e.currentTarget) : undefined}
      onError={failPhoto}
    />
  ) : null;

  return (
    <div
      className={`${styles.card} ${side === "back" ? styles.sideBack : ""} ${density === "compact" ? styles.compact : ""} ${imageOnly ? styles.imageOnly : ""}`}
      aria-label={`${playerName} ${side === "front" ? t("market.front") : t("market.back")}`}
      data-card-id={card.id}
      data-card-side={side}
      data-card-photo={hasPhoto ? "true" : "false"}
    >
      <div className={styles.imageWrap}>
        {photo && spread ? (
          <div className={styles.spread} data-spread={spread.axis}>
            <div
              className={styles.face}
              style={{ "--face-ratio": spread.ratio } as CSSProperties}
            >
              {photo}
            </div>
          </div>
        ) : photo ? (
          photo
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
              {side === "back"
                ? locale === "en"
                  ? "Back photo unavailable"
                  : "背面照片待补充"
                : locale === "en"
                  ? "Card photo unavailable"
                  : "实物卡图待补充"}
            </b>
            <strong>{playerName}</strong>
            <small>{cardIdentity}</small>
          </div>
        )}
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
