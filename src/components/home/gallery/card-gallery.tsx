"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Heart,
  ShoppingBag,
  X,
} from "lucide-react";
import type { GalleryRecord } from "@/lib/featured-cards";
import { displayPlayerName } from "@/i18n/display-names";
import { useI18n } from "@/i18n/client";
import { useInteractive } from "@/components/use-interactive";
import { Artwork, identity } from "./artwork";
import { useWalk } from "./use-walk";
import { firstSlot, galleryWindow } from "./projection";
import { Catalogue } from "./catalogue";
import { useBag, CollectionBag, CardStudio } from "./studio";
import styles from "./gallery.module.css";

export function CardGallery({
  rows,
  start,
}: {
  rows: GalleryRecord[];
  start: number;
}) {
  const { locale } = useI18n();
  const en = locale === "en";
  const interactive = useInteractive();
  const [list, setList] = useState(false);
  const [focus, setFocus] = useState<number | null>(null);
  const [item, setItem] = useState<GalleryRecord | null>(null);
  const [showBag, setShowBag] = useState(false);
  const bag = useBag(rows);
  const source = useRef<HTMLElement | null>(null);
  const gallery = useRef<HTMLElement>(null);
  const exit = useCallback(() => setFocus(null), []);
  const { camera, scene, enterFromGrid, step } = useWalk(!list, exit, start);
  const slots = galleryWindow(step, rows.length);
  const [query, setQuery] = useState("");
  const [preview, setPreview] = useState<number | null>(null);
  const current = focus ?? preview ?? slots[firstSlot(step)];
  const seek = (value: number) => {
    setPreview(null);
    camera.current?.seek(value);
  };
  const number = (index: number) =>
    String(index + 1).padStart(String(rows.length).length, "0");
  const tools = interactive ? document.getElementById("gallery-tools") : null;
  function zoomOut() {
    setFocus(null);
    camera.current?.aim(null);
  }
  function switchView(grid: boolean) {
    if (list === grid) return;
    setPreview(null);
    zoomOut();
    setList(grid);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function open(i: number, from: HTMLElement) {
    const cam = camera.current;
    if (list) {
      enterFromGrid(i);
      switchView(false);
      setFocus(i);
      return;
    }
    if (focus !== i) {
      if (focus !== null) {
        zoomOut();
        return;
      }
      setFocus(i);
      cam?.aim(slots.indexOf(i));
      return;
    }
    source.current = from;
    setItem(rows[i]);
  }
  useEffect(() => {
    if (list || item || showBag) return;
    function keys(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        (event.target as Element)?.closest(
          "input,textarea,select,[contenteditable],dialog,header",
        ) ||
        document.querySelector("dialog[open]") ||
        !gallery.current ||
        gallery.current.getBoundingClientRect().bottom < innerHeight * 0.5
      )
        return;
      if (event.key === "Escape") {
        setFocus(null);
        camera.current?.aim(null);
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        camera.current?.move(event.key === "ArrowLeft" ? -1 : 1);
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [camera, item, showBag, list]);
  const switcher = (
    <div
      className={styles.switcher}
      role="group"
      aria-label={en ? "Display mode" : "展示方式"}
    >
      <button
        disabled={!interactive}
        aria-pressed={!list}
        onClick={() => switchView(false)}
      >
        {en ? "Gallery" : "展廊"}
      </button>
      <button
        disabled={!interactive}
        aria-pressed={list}
        onClick={() => switchView(true)}
      >
        {en ? "List" : "列表"}
      </button>
    </div>
  );
  const how = en ? "Select a card to zoom" : "点击卡片，拉近查看";
  const caption = en ? "Open the card" : "打开卡片";
  return (
    <section
      className={styles.gallery}
      ref={gallery}
      aria-label={en ? "Card exhibition" : "球星卡展廊"}
      data-grid={list}
      data-focus={focus !== null}
    >
      {tools &&
        createPortal(
          <>
            <Link href="/watchlist" aria-label={en ? "Watchlist" : "关注列表"}>
              <Heart size={17} />
            </Link>
            <button
              aria-label={
                (en ? "Collection bag" : "收藏袋") + " (" + bag.total + ")"
              }
              aria-haspopup="dialog"
              onClick={() => setShowBag(true)}
            >
              <ShoppingBag size={17} />
              {bag.total > 0 && <small>{bag.total}</small>}
            </button>
          </>,
          tools,
        )}
      {list ? (
        <Catalogue
          rows={rows}
          query={query}
          onQuery={setQuery}
          onSelect={open}
          switcher={switcher}
        />
      ) : (
        <>
          <div
            className={styles.scene}
            ref={scene}
            onDragStart={(e) => e.preventDefault()}
            onClick={(e) => {
              if (e.target === e.currentTarget && !camera.current?.moved)
                zoomOut();
            }}
          >
            <svg
              className={styles.room}
              aria-hidden="true"
              width="100%"
              height="100%"
            >
              <defs>
                <linearGradient id="parquet" x1="0%" x2="100%" y1="0%" y2="0%">
                  <stop offset="0%" stopColor="#e6c9a1" />
                  <stop offset="22%" stopColor="#eed5b2" />
                  <stop offset="70%" stopColor="#f2dfc1" />
                  <stop offset="100%" stopColor="#e7cda9" />
                </linearGradient>
              </defs>
              <path data-ceiling="" fill="#f9ecdc" />
              <path data-floor="" fill="url(#parquet)" />
            </svg>
            <div className={styles.wall} data-wall="">
              {slots.map((i, slot) => {
                if (i < 0) return <span key={slot} data-slot={slot} hidden />;
                const row = rows[i];
                // Before projection, all frames occupy the same viewport
                // position. Native lazy loading would still fetch all nine.
                const priority =
                  slot === firstSlot(step) || slot === 2 || slot === 3;
                const name = displayPlayerName(row.player, locale);
                return (
                  <button
                    key={slot}
                    data-slot={slot}
                    data-painting={i}
                    className={styles.painting}
                    aria-label={
                      (focus === i ? caption : en ? "Approach" : "靠近") +
                      " " +
                      name +
                      " · " +
                      identity(row) +
                      (row.card.parallel === "Unspecified"
                        ? ""
                        : " · " + row.card.parallel)
                    }
                    aria-pressed={focus === i}
                    disabled={!interactive}
                    tabIndex={focus !== null && focus !== i ? -1 : 0}
                    onClick={(e) => {
                      if (e.detail && camera.current?.moved) return;
                      open(i, e.currentTarget);
                    }}
                  >
                    {(priority || interactive) && (
                      <Artwork row={row} priority={priority} />
                    )}
                    <span className={styles.label}>
                      <strong>{row.player.name}</strong>
                      <i>{row.card.productLine}</i>
                      {row.card.releaseYear}
                    </span>
                    <span
                      className={styles.placard}
                      data-placard=""
                      aria-hidden
                    >
                      <span>
                        <strong>{name}</strong>
                        {row.card.gradingCompany && row.card.grade && (
                          <b>
                            {row.card.gradingCompany} {row.card.grade}
                          </b>
                        )}
                      </span>
                      <span>
                        {row.card.releaseYear} {row.card.productLine}
                      </span>
                      <small>
                        #{row.card.cardNumber.replace(/^#+/, "")}
                        {row.card.parallel !== "Unspecified" &&
                          " · " + row.card.parallel}
                      </small>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className={styles.arrows}>
            {focus == null ? (
              <>
                <button
                  disabled={!interactive}
                  aria-label={en ? "Walk back" : "向后漫游"}
                  onClick={() => camera.current?.move(-1)}
                >
                  <ArrowLeft />
                </button>
                <button
                  disabled={!interactive}
                  aria-label={en ? "Walk forward" : "向前漫游"}
                  onClick={() => camera.current?.move(1)}
                >
                  <ArrowRight />
                </button>
              </>
            ) : (
              <button
                aria-label={en ? "Step back" : "退回展廊"}
                onClick={zoomOut}
              >
                <X />
              </button>
            )}
          </div>
          <div className={styles.instructions}>
            <div aria-live="polite">
              {focus == null ? (
                <p>
                  {en ? "Scroll or drag to explore" : "滚动或横拖，沿展墙漫步"}
                  <br />
                  <span className={styles.tapHint}>{how}</span>
                  <span className={styles.hoverHint}>
                    {en
                      ? "Hover to preview · Click to zoom"
                      : "靠近预览，点击拉近"}
                  </span>
                </p>
              ) : (
                <button
                  onClick={() => {
                    const frame = scene.current?.querySelector<HTMLElement>(
                      '[data-painting="' + focus + '"]',
                    );
                    if (frame) open(focus, frame);
                  }}
                >
                  {caption} <ArrowUpRight size={14} />
                </button>
              )}
            </div>
            {switcher}
          </div>
          <div className={styles.title}>
            <span className={styles.progress} data-gallery-progress="">
              {focus === null ? (
                <>
                  <span title={displayPlayerName(rows[current].player, locale)}>
                    {displayPlayerName(rows[current].player, locale)}
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={rows.length}
                    value={current + 1}
                    aria-label={en ? "Gallery position" : "展廊位置"}
                    aria-valuetext={
                      number(current) +
                      " / " +
                      rows.length +
                      " · " +
                      displayPlayerName(rows[current].player, locale)
                    }
                    onPointerDown={(event) => {
                      if (!event.isPrimary || event.button !== 0) return;
                      event.currentTarget.setPointerCapture(event.pointerId);
                      setPreview(current);
                    }}
                    onChange={(event) => {
                      const next = event.currentTarget.valueAsNumber - 1;
                      // A pointer sweep can cross hundreds of records. Commit
                      // once on release. Keyboard and assistive input seek immediately.
                      if (preview === null) seek(next);
                      else setPreview(next);
                    }}
                    onPointerUp={(event) => {
                      if (event.isPrimary)
                        seek(event.currentTarget.valueAsNumber - 1);
                    }}
                    onPointerCancel={() => setPreview(null)}
                    onLostPointerCapture={() => setPreview(null)}
                    onBlur={() => setPreview(null)}
                    disabled={!interactive}
                  />
                </>
              ) : (
                <span>{displayPlayerName(rows[focus].player, locale)}</span>
              )}
              <b>
                {number(current)} / {rows.length}
              </b>
            </span>
            <div>
              <svg
                viewBox="0 0 900 144"
                role="img"
                aria-label="Nucleus Cards"
                preserveAspectRatio="none"
              >
                <text
                  x="-3"
                  y="141"
                  textLength="901"
                  lengthAdjust="spacingAndGlyphs"
                >
                  NUCLEUS CARDS
                </text>
              </svg>
              <Link href="/market">
                {en ? "Enter market" : "进入行情"} <ArrowRight size={15} />
              </Link>
            </div>
          </div>
          <a
            className={styles.below}
            href="#collector-desk"
            aria-label={en ? "Gallery guide" : "观展导览"}
            title={en ? "Gallery guide" : "观展导览"}
          >
            <ArrowDown size={19} />
          </a>
        </>
      )}
      {item && (
        <CardStudio
          row={item}
          from={source}
          en={en}
          onClose={() => setItem(null)}
          onAdd={(entry) => {
            bag.add(entry);
            setShowBag(true);
          }}
        />
      )}
      {showBag && (
        <CollectionBag
          bag={bag}
          rows={rows}
          en={en}
          onClose={() => setShowBag(false)}
        />
      )}
    </section>
  );
}
