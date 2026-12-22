"use client";

import Link from "next/link";
import { ArrowUpRight, BarChart3 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import styles from "./related-site-card.module.css";

const courtMatchUrl = "https://gfthcode.github.io/courtmatch-analytics/";

export function RelatedSiteCard({
  compact = false,
  museum = false,
}: {
  compact?: boolean;
  museum?: boolean;
}) {
  const { t, locale } = useI18n();
  if (museum) {
    const en = locale === "en";
    return (
      <aside className={styles.archive} aria-label="CourtMatch Analytics">
        <div>
          <h2 lang="en">CourtMatch Analytics</h2>
          <p>
            {en
              ? "Follow a player from the card to the court. Look up game results and see who guarded whom."
              : "想看卡上的球员在场上对上了谁？去 CourtMatch 查比赛结果和球员对位。"}
          </p>
        </div>
        <a href={courtMatchUrl} target="_blank" rel="noreferrer">
          {en ? "Explore matchups" : "查看球员对位"}{" "}
          <ArrowUpRight size={17} aria-hidden />
        </a>
      </aside>
    );
  }
  return (
    <aside
      className={`${styles.card} ${compact ? styles.compact : styles.featured}`}
      aria-label={t("related.courtMatch.title")}
    >
      <div className={styles.icon}>
        <BarChart3 size={compact ? 16 : 20} aria-hidden />
      </div>
      <div className={styles.copy}>
        <span>{t("related.courtMatch.eyebrow")}</span>
        <h2>{t("related.courtMatch.title")}</h2>
        <p>{t("related.courtMatch.description")}</p>
      </div>
      <Link
        className={styles.link}
        href={courtMatchUrl}
        target="_blank"
        rel="noreferrer"
      >
        {t("related.courtMatch.action")}{" "}
        <ArrowUpRight size={compact ? 14 : 16} aria-hidden />
      </Link>
    </aside>
  );
}
