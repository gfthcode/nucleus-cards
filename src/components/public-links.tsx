"use client";

import { useInteractive } from "./use-interactive";
import { useState } from "react";
import { Check, Link2, Star } from "lucide-react";
import { productConfig } from "@/config/product";
import { copyTarget } from "@/lib/public-links";
import { useI18n } from "@/i18n/client";
import styles from "./public-links.module.css";

export function RepositoryLink({ placement }: { placement: "header" | "footer" | "example" }) {
  const { locale } = useI18n();
  const label = locale === "en" ? "Star on GitHub" : "在 GitHub 点 Star";
  return (
    <a
      className={styles.repo}
      href={productConfig.repositoryUrl}
      target="_blank"
      rel="noopener noreferrer"
      data-analytics-event="github_clicked"
      data-analytics-label={placement}
      aria-label={label}
    >
      <Star size={15} aria-hidden />
      {placement === "header" ? "GitHub" : label}
    </a>
  );
}

// The server passes a public permalink. Never include session state or the current query.
export function CopyPublicLink({ url }: { url: string }) {
  const { locale } = useI18n();
  const en = locale === "en";
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const interactive = useInteractive();
  const [manualUrl, setManualUrl] = useState("");
  async function copy() {
    const target = copyTarget(url, window.location.origin);
    try {
      await navigator.clipboard.writeText(target);
      setState("copied");
    } catch {
      setManualUrl(target);
      setState("manual");
    }
  }
  return (
    <div className={styles.share}>
      <button type="button" disabled={!interactive} onClick={copy} className={styles.copy}>
        {state === "copied" ? <Check size={15} aria-hidden /> : <Link2 size={15} aria-hidden />}
        <span aria-live="polite">
          {state === "copied" ? (en ? "Link copied" : "已复制链接") : (en ? "Copy link" : "复制链接")}
        </span>
      </button>
      {state === "manual" && (
        <label role="status">
          {en ? "Select and copy this public link" : "请手动复制公开链接"}
          <input readOnly value={manualUrl} onFocus={(event) => event.currentTarget.select()} />
        </label>
      )}
    </div>
  );
}
