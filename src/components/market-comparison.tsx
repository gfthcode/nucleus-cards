"use client";

import { useInteractive } from "@/components/use-interactive";

import Link from "next/link";
import { ExternalLink, Link2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/client";
import { displayPlayerName } from "@/i18n/display-names";
import {
  comparisonLimit,
  knownSale,
  marketShareUrl,
  type MarketRow,
} from "@/lib/market-browser";
import { pairMatchupLink } from "@/lib/courtmatch-links";
import { CardVisual } from "./card-visual";
import { DisplayedAmount } from "./currency-switcher";
import styles from "./market-explorer.module.css";

export function ShareView({ href }: { href: string }) {
  const { locale } = useI18n();
  const en = locale === "en";
  const interactive = useInteractive();
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  useEffect(() => {
    if (state !== "copied") return;
    const timer = window.setTimeout(() => setState("idle"), 2200);
    return () => clearTimeout(timer);
  }, [state]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(
        marketShareUrl(href, location.origin),
      );
      setState("copied");
    } catch {
      setState("manual");
    }
  }
  return (
    <div className={styles.share}>
      <button
        type="button"
        disabled={!interactive}
        onClick={copy}
        aria-live="polite"
      >
        <Link2 size={15} aria-hidden />
        {state === "copied"
          ? en
            ? "Copied"
            : "已复制"
          : en
            ? "Copy link"
            : "复制链接"}
      </button>
      {state === "manual" && (
        <input
          readOnly
          aria-label={en ? "Copy this link" : "手动复制链接"}
          value={marketShareUrl(href, location.origin)}
          onFocus={(event) => event.target.select()}
        />
      )}
    </div>
  );
}

export function MarketComparison({
  cards,
  toggle,
  clear,
  href,
}: {
  cards: MarketRow[];
  toggle: (id: string) => void;
  clear: () => void;
  href: string;
}) {
  const { locale } = useI18n();
  const en = locale === "en";
  const dialog = useRef<HTMLDialogElement>(null);
  const ready = cards.length >= 2;
  const matchup = pairMatchupLink(cards.map((c) => c.tracking));
  useEffect(() => {
    const modal = dialog.current;
    if (ready && location.hash === "#compare" && !modal?.open)
      modal?.showModal();
    if (!ready && modal?.open) modal.close();
  }, [ready]);
  function close() {
    if (location.hash === "#compare")
      history.replaceState(null, "", location.pathname + location.search);
  }

  if (!cards.length) return null;
  const fields: [string, (card: MarketRow) => React.ReactNode][] = [
    [en ? "Set" : "系列", (c) => c.releaseYear + " " + c.productLine],
    [en ? "Number" : "卡号", (c) => "#" + c.cardNumber.replace(/^#+/, "")],
    [
      en ? "Variant" : "版本",
      (c) =>
        c.parallel === "Unspecified"
          ? en
            ? "Not listed"
            : "未披露"
          : c.parallel,
    ],
    [
      en ? "Grade" : "评级",
      (c) =>
        c.gradingCompany
          ? [c.gradingCompany, c.grade].filter(Boolean).join(" ")
          : en
            ? "No grade listed"
            : "未记录评级",
    ],
    [
      en ? "Autograph" : "签名",
      (c) =>
        c.autograph ? (en ? "Listed" : "有记录") : en ? "Not listed" : "未披露",
    ],
    [
      en ? "Sale" : "成交",
      (c) =>
        c.demo ? (
          <>
            {en ? "Demo " : "演示 "}
            <DisplayedAmount cny={knownSale(c)} />
          </>
        ) : en ? (
          "No verified sale"
        ) : (
          "暂无核验成交"
        ),
    ],
    [
      en ? "Source" : "来源",
      (c) =>
        c.photoEvidence ? (
          <a href={c.photoEvidence.sourceUrl} target="_blank" rel="noreferrer">
            {c.photoEvidence.sourceName} <ExternalLink size={12} aria-hidden />
          </a>
        ) : en ? (
          "Demo"
        ) : (
          "演示"
        ),
    ],
    [
      en ? "Checked" : "核对日期",
      (c) =>
        c.photoEvidence?.retrievedAt.slice(0, 10) ?? (en ? "Demo" : "演示"),
    ],
    [
      en ? "Research" : "研究",
      (c) => (
        <Link
          href={"/analysis?card=" + encodeURIComponent(c.id)}
          prefetch={false}
        >
          {en ? "Research card" : "研究此卡"}
        </Link>
      ),
    ],
  ];

  return (
    <>
      <div
        className={styles.tray}
        role="region"
        aria-label={en ? "Comparison tray" : "比卡栏"}
      >
        <b aria-live="polite">
          {en ? "Selected" : "已选"} {cards.length}/{comparisonLimit}
        </b>
        <div>
          {cards.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => toggle(c.id)}
              aria-label={(en ? "Remove " : "移出对比 ") + c.player.name}
            >
              <span>{displayPlayerName(c.player, locale)}</span>
              <X size={14} aria-hidden />
            </button>
          ))}
        </div>
        <button type="button" onClick={clear}>
          {en ? "Clear" : "清空"}
        </button>
        <button
          type="button"
          className={styles.primary}
          disabled={!ready}
          onClick={() => dialog.current?.showModal()}
        >
          {ready
            ? en
              ? "Compare"
              : "并排对比"
            : en
              ? "Select another"
              : "再选一张"}
        </button>
      </div>
      <dialog
        className={styles.compare}
        ref={dialog}
        aria-labelledby="compare-title"
        onClose={close}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div>
          <header>
            <h2 id="compare-title">{en ? "Card comparison" : "球星卡对比"}</h2>
            <ShareView href={href + "#compare"} />
            <button
              type="button"
              aria-label={en ? "Close comparison" : "关闭对比"}
              onClick={() => dialog.current?.close()}
            >
              <X size={20} />
            </button>
          </header>
          <div
            className={styles.compareBody}
            role="region"
            tabIndex={0}
            aria-labelledby="compare-title"
          >
            <table>
              <thead>
                <tr>
                  <th scope="col">{en ? "Card" : "卡片"}</th>
                  {cards.map((c) => (
                    <th scope="col" key={c.id}>
                      <Link href={"/cards/" + c.id} prefetch={false}>
                        <CardVisual
                          card={c}
                          player={c.player}
                          density="image"
                        />
                        {displayPlayerName(c.player, locale)}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fields.map(([label, render]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {cards.map((c) => (
                      <td key={c.id}>{render(c)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {matchup && (
              <a
                className={styles.matchupLink}
                href={matchup}
                target="_blank"
                rel="noreferrer"
              >
                {en
                  ? "Check head-to-head on CourtMatch"
                  : "在 CourtMatch 查询两人对位"}
                <ExternalLink size={15} aria-hidden />
              </a>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
