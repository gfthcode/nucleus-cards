"use client";

import { useInteractive } from "@/components/use-interactive";

import { useRef, useState } from "react";
import { Expand, RefreshCcw, RotateCw, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { CardVisual } from "@/components/card-visual";
import type { Card, Player } from "@/types/domain";
import styles from "./photo-detail.module.css";

export function PhotoViewer({ card, player }: { card: Card; player: Player }) {
  const { locale, t } = useI18n();
  const interactive = useInteractive();
  const en = locale === "en";
  const [side, setSide] = useState<"front" | "back">("front");
  const [revision, retry] = useState(0);
  const [failed, setFailed] = useState(false);
  const [zoomed, zoom] = useState(false);
  const [turns, setTurns] = useState(0);
  const modal = useRef<HTMLDialogElement>(null);
  const expand = en ? "Enlarge photo" : "放大卡图";
  const photo = (
    <CardVisual
      card={card}
      player={player}
      key={side + revision}
      density="image"
      side={side}
      priority
      onPhotoError={() => setFailed(true)}
    />
  );
  const controls = (
    <div className={styles.viewerTools}>
      {card.image?.backUrl &&
        (["front", "back"] as const).map((s) => (
          <button
            type="button"
            key={s}
            disabled={!interactive}
            aria-pressed={side === s}
            onClick={() => {
              if (s !== side) {
                setTurns(0);
                setFailed(false);
                setSide(s);
              }
            }}
          >
            {s === "front" ? t("market.front") : t("market.back")}
          </button>
        ))}
      {failed && (
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            retry((n) => n + 1);
          }}
        >
          <RefreshCcw size={14} aria-hidden />
          {en ? "Retry" : "重新加载"}
        </button>
      )}
    </div>
  );
  return (
    <div className={styles.viewer}>
      <button
        className={styles.open}
        type="button"
        disabled={!interactive}
        aria-label={expand}
        onClick={() => {
          setTurns(0);
          zoom(true);
          modal.current?.showModal();
        }}
      >
        {photo}
        <span>
          <Expand size={15} aria-hidden />
          {expand}
        </span>
      </button>
      {controls}
      <dialog
        ref={modal}
        className={styles.zoom}
        aria-label={player.name}
        onClose={() => zoom(false)}
        onClick={(e) => {
          if (e.currentTarget === e.target) modal.current?.close();
        }}
      >
        <div className={styles.zoomHeader}>
          <b>{player.name}</b>
          {controls}
          <div className={styles.viewerTools}>
            <button
              type="button"
              aria-label={en ? "Rotate clockwise 90 degrees" : "顺时针旋转 90 度"}
              title={en ? "Rotate clockwise 90°" : "顺时针旋转 90°"}
              onClick={() => setTurns((n) => (n + 1) % 4)}
              disabled={failed}
            >
              <RotateCw size={17} aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => modal.current?.close()}
              aria-label={en ? "Close photo" : "关闭卡图"}
            >
              <X size={19} />
            </button>
          </div>
        </div>
        {zoomed && <div className={styles.enlarged} data-turns={turns}>{photo}</div>}
      </dialog>
    </div>
  );
}
