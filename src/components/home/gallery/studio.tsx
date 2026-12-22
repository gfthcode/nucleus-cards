"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Maximize,
  Minus,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { useI18n } from "@/i18n/client";
import { displayPlayerName } from "@/i18n/display-names";
import type { GalleryRecord } from "@/lib/featured-cards";
import { exhibitionNote } from "@/lib/exhibition-notes";
import { Artwork, identity } from "./artwork";
import styles from "./gallery.module.css";

type Entry = {
  id: string;
  mat: number;
  scale: number;
  label: number;
  frame: number;
  quantity: number;
};
const key = "nucleus:gallery-bag:v1";
const signature = (v: Entry) =>
  [v.id, v.mat, v.scale, v.label, v.frame].join("/");
const limit = (n: number) => Math.max(1, Math.min(99, n));

function restore(rows: GalleryRecord[]): Entry[] {
  const data: unknown = JSON.parse(localStorage.getItem(key) || "[]");
  if (!Array.isArray(data)) return [];
  const validIds = new Set(rows.map((row) => row.card.id));
  const seen = new Set<string>();
  return data.filter((x) => {
    if (
      !x ||
      !validIds.has(x.id) ||
      ![x.mat, x.scale, x.frame].every((n) => [0, 1, 2].includes(n)) ||
      ![0, 1].includes(x.label) ||
      !Number.isInteger(x.quantity) ||
      x.quantity !== limit(x.quantity) ||
      seen.has(signature(x))
    )
      return false;
    seen.add(signature(x));
    return true;
  });
}
export function useBag(rows: GalleryRecord[]) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [temporary, setTemporary] = useState(false);
  useLayoutEffect(() => {
    function load() {
      try {
        setEntries(restore(rows));
      } catch {
        setTemporary(true);
      }
    }
    load();
    const sync = (event: StorageEvent) => {
      if (event.key === key || event.key === null) load();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [rows]);
  function save(next: Entry[]) {
    setEntries(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setTemporary(false);
    } catch {
      setTemporary(true);
    }
  }
  function update(index: number, value: number) {
    save(
      value === 0
        ? entries.filter((_, i) => i !== index)
        : entries.map((v, i) =>
            i === index ? { ...v, quantity: limit(value) } : v,
          ),
    );
  }
  function add(entry: Entry) {
    const i = entries.findIndex((v) => signature(v) === signature(entry));
    if (i >= 0) update(i, entries[i].quantity + entry.quantity);
    else save([...entries, entry]);
  }
  return {
    entries,
    add,
    update,
    temporary,
    total: entries.reduce((sum, r) => sum + r.quantity, 0),
  };
}

function options(en: boolean) {
  return en
    ? [
        ["Mat colour", "Ivory", "Sky", "Butter"],
        ["Display size", "Small", "Medium", "Large"],
        ["Wall label", "Off", "On"],
        ["Frame", "Unframed", "Oak", "Midnight"],
      ]
    : [
        ["卡衬颜色", "象牙白", "雾蓝", "奶油黄"],
        ["展示尺寸", "小幅", "中幅", "大幅"],
        ["展签", "隐藏", "显示"],
        ["画框", "无框", "原木", "深靛"],
      ];
}

function reducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function useModal() {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const last = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (last instanceof HTMLElement && last.isConnected)
        last.focus({ preventScroll: true });
    };
  }, []);
  return ref;
}

function Quantity({
  value,
  change,
  en,
}: {
  value: number;
  change: (n: number) => void;
  en: boolean;
}) {
  return (
    <div className={styles.quantity}>
      <button
        aria-label={en ? "Decrease quantity" : "减少数量"}
        disabled={value === 1}
        onClick={() => change(value - 1)}
      >
        <Minus size={14} />
      </button>
      <output>{value}</output>
      <button
        aria-label={en ? "Increase quantity" : "增加数量"}
        disabled={value === 99}
        onClick={() => change(value + 1)}
      >
        <Plus size={14} />
      </button>
    </div>
  );
}

function align(from: HTMLElement | null, preview: HTMLElement) {
  const to = preview.getBoundingClientRect();
  const start = from?.querySelector("div")?.getBoundingClientRect();
  if (!start || !start.width || !to.width || reducedMotion()) return;
  return {
    transform:
      "translate(" +
      (start.left + start.width / 2 - to.left - to.width / 2) +
      "px," +
      (start.top + start.height / 2 - to.top - to.height / 2) +
      "px) scale(" +
      start.height / to.height +
      ")",
  };
}

export function CardStudio({
  row,
  from,
  en,
  onClose,
  onAdd,
}: {
  row: GalleryRecord;
  from: RefObject<HTMLElement | null>;
  en: boolean;
  onClose: () => void;
  onAdd: (entry: Entry) => void;
}) {
  const { locale } = useI18n();
  const name = displayPlayerName(row.player, locale);
  const modal = useModal();
  const preview = useRef<HTMLDivElement>(null);
  const [back, setBack] = useState(false);
  const [large, setLarge] = useState(false);
  const [config, configure] = useState<Entry>({
    id: row.card.id,
    mat: 0,
    scale: 1,
    label: 0,
    frame: 1,
    quantity: 1,
  });
  const props = ["mat", "scale", "label", "frame"] as const;
  const { card } = row;

  useLayoutEffect(() => {
    const initial = align(from.current, preview.current!);
    if (initial)
      preview.current!.animate([initial, { transform: "none" }], {
        duration: 620,
        easing: "cubic-bezier(.18,.8,.23,1)",
      });
  }, [from]);
  const closing = useRef(false);
  function close(leavePreview = false) {
    if (large && !leavePreview) {
      setLarge(false);
      return;
    }
    if (closing.current) return;
    const finish = align(from.current, preview.current!);
    if (!finish) {
      onClose();
      return;
    }
    closing.current = true;
    const settings = {
      duration: 380,
      easing: "cubic-bezier(.35,0,.17,1)",
      fill: "forwards" as const,
    };
    preview.current!.animate([{ transform: "none" }, finish], settings);
    modal.current!.animate(
      [{ opacity: 1 }, { opacity: 1, offset: 0.48 }, { opacity: 0 }],
      settings,
    ).onfinish = onClose;
  }
  return (
    <dialog
      ref={modal}
      className={styles.studio}
      aria-label={en ? "Card details" : "展品详情"}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className={styles.studioHeader}>
        <button onClick={() => close()}>
          <ArrowLeft size={17} />
          {large ? (en ? "Details" : "返回详情") : en ? "Back" : "返回"}
        </button>
        <b>Nucleus</b>
        <button aria-label={en ? "Close" : "关闭"} onClick={() => close(true)}>
          <X size={20} />
        </button>
      </div>
      <div className={styles.studioBody} data-large={large}>
        <div className={styles.preview}>
          <div className={styles.size} data-size={config.scale} ref={preview}>
            <Artwork
              row={row}
              priority
              mat={config.mat}
              frame={config.frame}
              back={back}
            />
          </div>
          {config.label === 1 && (
            <p>
              {name} · {identity(row)}
            </p>
          )}
          <div>
            <button onClick={() => setLarge(!large)} aria-pressed={large}>
              <Maximize size={15} />
              {large ? (en ? "Reduce" : "缩小") : en ? "Enlarge" : "放大看卡"}
            </button>
            {card.image.backUrl && (
              <button onClick={() => setBack(!back)} aria-pressed={back}>
                <RefreshCw size={15} />
                {back ? (en ? "Front" : "正面") : en ? "Reverse" : "背面"}
              </button>
            )}
          </div>
        </div>
        {!large && (
          <div className={styles.editor}>
            <h2>{row.player.name}</h2>
            <p>
              {!en && name !== row.player.name && name + " · "}
              {identity(row)}
            </p>
            {exhibitionNote(card.id, en) && (
              <p className={styles.note}>{exhibitionNote(card.id, en)}</p>
            )}
            <div className={styles.links}>
              <Link href={"/cards/" + card.id}>
                {en ? "Card record" : "卡片档案"} <ArrowUpRight size={14} />
              </Link>
              <Link href={"/analysis?card=" + card.id}>
                {en ? "Research" : "AI 分析"} <ArrowUpRight size={14} />
              </Link>
            </div>
            {options(en).map(([legend, ...labels], i) => {
              const prop = props[i];
              return (
                <fieldset key={prop}>
                  <legend>{legend}</legend>
                  {labels.map((label, n) => (
                    <button
                      key={n}
                      aria-pressed={config[prop] === n}
                      onClick={() => configure({ ...config, [prop]: n })}
                    >
                      {prop === "frame" && (
                        <span aria-hidden>
                          <Artwork row={row} mat={config.mat} frame={n} />
                        </span>
                      )}
                      {label}
                    </button>
                  ))}
                </fieldset>
              );
            })}
            <div className={styles.action}>
              <Quantity
                en={en}
                value={config.quantity}
                change={(quantity) => configure({ ...config, quantity })}
              />
              <button className={styles.primary} onClick={() => onAdd(config)}>
                {en ? "Add to bag" : "加入收藏袋"}
              </button>
            </div>
            <small>
              {en
                ? "A display preview on this device. No purchase or change to your holdings."
                : "收藏袋会在这台设备上记住你的装裱选择，不会下单或更改持仓。"}
            </small>
            <details>
              <summary>{en ? "Card and source" : "版本与图片出处"}</summary>
              <p>
                {identity(row)}
                {card.parallel !== "Unspecified" && " · " + card.parallel}
              </p>
              <a target="_blank" rel="noreferrer" href={card.image.sourceUrl}>
                {card.image.sourceName} <ArrowUpRight size={14} />
              </a>
            </details>
            <details>
              <summary>{en ? "About the display" : "关于展品"}</summary>
              <p>
                {en
                  ? "The mat, frame and size affect only your preview. The catalogue photo is not evidence of a sale."
                  : "卡衬、画框和尺寸仅改变展示效果。目录实物图不代表成交记录。"}
              </p>
            </details>
          </div>
        )}
      </div>
    </dialog>
  );
}

export function CollectionBag({
  bag,
  rows,
  en,
  onClose,
}: {
  bag: ReturnType<typeof useBag>;
  rows: GalleryRecord[];
  en: boolean;
  onClose: () => void;
}) {
  const modal = useModal();
  const { locale } = useI18n();
  const unique = Array.from(new Set(bag.entries.map((v) => v.id)));
  const labels = options(en);
  const closing = useRef(false);
  function close() {
    if (closing.current) return;
    closing.current = true;
    if (reducedMotion()) {
      onClose();
      return;
    }
    modal.current!.animate(
      [{ transform: "translateX(0)" }, { transform: "translateX(100%)" }],
      { duration: 290, fill: "forwards", easing: "ease-in" },
    ).onfinish = onClose;
  }
  return (
    <dialog
      ref={modal}
      className={styles.bag}
      aria-label={en ? "Your bag" : "我的收藏袋"}
      data-clarity-mask="true"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          e.clientX < e.currentTarget.getBoundingClientRect().left
        )
          close();
      }}
    >
      <div className={styles.bagTop}>
        <h2>
          {en ? "Your bag" : "我的收藏袋"} ({bag.total})
        </h2>
        <button aria-label={en ? "Close bag" : "关闭收藏袋"} onClick={close}>
          <X />
        </button>
      </div>
      <div className={styles.entries}>
        {!bag.total && (
          <p>
            {en
              ? "Open a card and select a frame to start your collection."
              : "打开一张展品，挑选喜欢的画框后即可加入收藏袋。"}
          </p>
        )}
        {bag.entries.map((v, i) => {
          const row = rows.find((r) => r.card.id === v.id)!;
          const name = displayPlayerName(row.player, locale);
          return (
            <article key={signature(v)}>
              <Artwork row={row} mat={v.mat} frame={v.frame} />
              <div>
                <Link href={"/cards/" + row.card.id}>
                  {name} <ArrowUpRight size={14} />
                </Link>
                <p>
                  {[
                    labels[0][v.mat + 1],
                    labels[1][v.scale + 1],
                    labels[3][v.frame + 1],
                    v.label ? labels[2][0] : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <Quantity
                  en={en}
                  value={v.quantity}
                  change={(n) => bag.update(i, n)}
                />
              </div>
              <button
                aria-label={(en ? "Remove " : "移除 ") + name}
                onClick={() => bag.update(i, 0)}
              >
                <Trash2 size={17} />
              </button>
            </article>
          );
        })}
      </div>
      <div className={styles.bagBottom}>
        <p>
          {en ? "Cards" : "卡片数量"}
          <b>{bag.total}</b>
        </p>
        <small>
          {bag.temporary
            ? en
              ? "Storage unavailable. Changes are temporary."
              : "浏览器存储不可用，本次更改暂未保存。"
            : en
              ? "Saved on this device only. No orders."
              : "仅存于当前浏览器，不产生订单。"}
        </small>
        {unique.length ? (
          <Link
            className={styles.primary}
            href={
              unique.length === 1
                ? "/cards/" + unique[0]
                : "/market?compare=" + unique.slice(0, 3).join(",") + "#compare"
            }
          >
            {unique.length === 1
              ? en
                ? "Card record"
                : "查看卡片档案"
              : unique.length > 3
                ? en
                  ? "Compare first 3 cards"
                  : "对比前 3 张不同卡片"
                : en
                  ? "Compare cards"
                  : "并排比卡"}{" "}
            <ArrowRight size={16} />
          </Link>
        ) : (
          <button className={styles.primary} onClick={close}>
            {en ? "Continue exploring" : "继续逛展"}
          </button>
        )}
      </div>
    </dialog>
  );
}
