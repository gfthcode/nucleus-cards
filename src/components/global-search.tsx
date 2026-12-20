"use client";

import { CornerDownLeft, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/client";

export function GlobalSearch() {
  const router = useRouter();
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function focus(event: KeyboardEvent) {
      if (
        event.isComposing ||
        event.defaultPrevented ||
        document.querySelector("dialog[open]")
      )
        return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    }
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = query.trim();
    if (value) router.push(`/market?q=${encodeURIComponent(value)}`);
  }
  return (
    <form
      className="global-search"
      action="/market"
      onSubmit={submit}
      role="search"
    >
      <Search size={16} aria-hidden />
      <input
        name="q"
        type="search"
        maxLength={100}
        ref={input}
        aria-keyshortcuts="Meta+k Control+k"
        aria-label={t("search.label")}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t("search.placeholder")}
      />
      <kbd>⌘ / Ctrl K</kbd>
      <button
        className="global-search-submit"
        type="submit"
        aria-label={t("search.submit")}
      >
        <CornerDownLeft size={15} aria-hidden />
      </button>
    </form>
  );
}
