"use client";

import { useInteractive } from "@/components/use-interactive";

import { useRef, useState } from "react";
import { Expand, RefreshCcw, RotateCw, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { CardVisual } from "@/components/card-visual";
import { useCardTurn } from "./use-card-turn";
import type { Card, Player } from "@/types/domain";
import styles from "./photo-detail.module.css";

export function PhotoViewer({ card, player }: { card: Card; player: Player }) {
  const { locale, t } = useI18n();
  const interactive = useInteractive();
  const en = locale === "en";
  const { side, next, unavailable, select } = useCardTurn();
  const [revision, retry] = useState(0);
  const [failed, setFailed] = useState(false);
  const [zoomed, zoom] = useState(false);
  const [turns, setTurns] = useState(0);
  const modal = useRef<HTMLDialogElement>(null);
  const expand = en ? "Enlarge photo" : "放大卡图";
  // Only the visible reader owns a pending request. A background copy must
  // not commit a turn before the photo in the dialog is ready.
  const photo = (inDialog: boolean) => (
    <CardVisual
      card={card}
      player={player}
      key={revision}
      density="image"
      side={side}
      next={
        zoomed === inDialog && next
          ? {
              ...next,
              ready: () => {
                setTurns(0);
                setFailed(false);
                next.ready();
              },
            }
          : undefined
      }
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
            onClick={() => select(s)}
          >
            {next?.side === s
              ? en
                ? "Cancel"
                : "取消加载"
              : s === "front"
                ? t("market.front")
                : t("market.back")}
          </button>
        ))}
      {failed && !next && (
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
      {(next || unavailable) && (
        <span className={styles.turnStatus} role="status">
          {next
            ? next.side === "back"
              ? en
                ? "Loading back…"
                : "正在加载背面…"
              : en
                ? "Loading front…"
                : "正在加载正面…"
            : unavailable === "back"
              ? en
                ? "Back unavailable. Select it to retry."
                : "背面暂时无法加载，点背面重试。"
              : en
                ? "Front unavailable. Select it to retry."
                : "正面暂时无法加载，点正面重试。"}
        </span>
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
        {photo(false)}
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
              aria-label={
                en ? "Rotate clockwise 90 degrees" : "顺时针旋转 90 度"
              }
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
        {zoomed && (
          <div className={styles.enlarged} data-turns={turns}>
            {photo(true)}
          </div>
        )}
      </dialog>
    </div>
  );
}
