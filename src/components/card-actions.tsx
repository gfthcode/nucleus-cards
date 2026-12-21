"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { useI18n } from "@/i18n/client";

export function CardActions({ cardId }: { cardId: string }) {
  const client = createSupabaseBrowserClient();
  const router = useRouter();
  const { locale } = useI18n();
  const en = locale === "en";
  const [record, setRecord] = useState<{ owner: string; id?: string }>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const sequence = useRef(0);
  const lock = useRef(false);
  const watching = Boolean(record?.id);

  useEffect(() => {
    let active = true;
    async function reload() {
      const version = ++sequence.current;
      setReady(false);
      setRecord(undefined);
      setFailed(false);
      try {
        if (!client) return;
        const { data } = await client.auth.getUser();
        if (!data.user || !active || sequence.current !== version) return;
        const owner = data.user.id;
        const result = await client
          .from("watchlist_items")
          .select("id")
          .eq("user_id", owner)
          .eq("card_id", cardId)
          .maybeSingle();
        if (active && sequence.current === version) {
          setRecord({ owner, id: result.data?.id });
          setFailed(Boolean(result.error));
        }
      } catch {
        if (active && sequence.current === version) setFailed(true);
      } finally {
        if (active && sequence.current === version) setReady(true);
      }
    }
    if (!client) {
      const initial = setTimeout(() => void reload(), 0);
      return () => {
        active = false;
        clearTimeout(initial);
      };
    }
    let timer: ReturnType<typeof setTimeout>;
    // Leave Supabase's auth callback before starting a new request.
    const { data } = client.auth.onAuthStateChange((event) => {
      if (
        event === "INITIAL_SESSION" ||
        event === "SIGNED_OUT" ||
        event === "SIGNED_IN"
      ) {
        ++sequence.current;
        setRecord(undefined);
        setReady(false);
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (active) void reload();
        }, 0);
      }
    });
    return () => {
      active = false;
      clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, [cardId, client]);

  async function toggleWatchlist() {
    if (!ready || lock.current) return;
    lock.current = true;
    const version = sequence.current;
    setBusy(true);
    setFailed(false);
    try {
      const owner = client && (await client.auth.getUser()).data.user?.id;
      if (sequence.current !== version) return;
      if (!client || !owner) {
        router.push(
          "/login?returnTo=" +
            encodeURIComponent(location.pathname + location.search),
        );
        return;
      }
      if (!record || owner !== record.owner || failed) {
        router.push("/watchlist?card=" + encodeURIComponent(cardId));
        return;
      }
      const result = record.id
        ? await client
            .from("watchlist_items")
            .delete()
            .eq("user_id", owner)
            .eq("id", record.id)
            .eq("card_id", cardId)
            .select("id")
            .single()
        : await client
            .from("watchlist_items")
            .insert({ card_id: cardId, user_id: owner })
            .select("id")
            .single();
      if (sequence.current !== version) return;
      if (
        result.error ||
        !result.data?.id ||
        (record.id && result.data.id !== record.id)
      )
        setFailed(true);
      else setRecord({ owner, id: record.id ? undefined : result.data.id });
    } catch {
      if (sequence.current === version) setFailed(true);
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  return (
    <div className="card-actions">
      <button
        type="button"
        className="button button-secondary"
        aria-pressed={watching}
        data-analytics-event="watchlist_toggled"
        onClick={() => void toggleWatchlist()}
        disabled={busy || !ready}
      >
        {busy || !ready
          ? en
            ? "Checking…"
            : "处理中…"
          : failed
            ? en
              ? "Check watchlist"
              : "查看关注"
            : watching
              ? en
                ? "Watching"
                : "已关注"
              : en
                ? "Watch card"
                : "加入关注"}
      </button>
      <Link
        className="button button-secondary"
        data-analytics-event="portfolio_draft_toggled"
        href={"/portfolio?card=" + encodeURIComponent(cardId) + "#add-holding"}
        prefetch={false}
      >
        {en ? "Add to portfolio" : "加入持仓"}
      </Link>
      {failed && (
        <small role="alert">
          {en
            ? "Watchlist sync failed. Please retry."
            : "关注同步失败，请重试。"}
        </small>
      )}
    </div>
  );
}
