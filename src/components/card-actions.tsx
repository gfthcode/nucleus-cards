"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { useI18n } from "@/i18n/client";

export function CardActions({ cardId }: { cardId: string }) {
  const client = createSupabaseBrowserClient();
  const router = useRouter();
  const {locale} = useI18n();
  const en = locale === "en";
  const [watchedId, setWatchedId] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const watching = watchedId===cardId;
  useEffect(() => {
    if (!client) return;
    let active=true;
    void client.auth.getUser().then(async ({ data }) => {
      if (!data.user || !active) return;
      const result = await client.from("watchlist_items").select("id").eq("card_id", cardId).maybeSingle();
      if(active) {setWatchedId(result.data?cardId:undefined); setFailed(Boolean(result.error))}
    }).catch(()=>{ if(active)setFailed(true); });
    return ()=>{ active=false; };
  }, [cardId, client]);

  async function toggleWatchlist() {
    if(busy) return;
    setBusy(true);
    setFailed(false);
    try {
      if(!client || !(await client.auth.getUser()).data.user) {
        router.push("/login?returnTo="+encodeURIComponent(location.pathname+location.search));
        return;
      }
      const result = watching
        ? await client.from("watchlist_items").delete().eq("card_id",cardId)
        : await client.from("watchlist_items").insert({card_id:cardId}).select("id").single();
      if(result.error) setFailed(true);
      else setWatchedId(watching ? undefined:cardId);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return <div className="card-actions">
    <button type="button" className="button button-secondary" aria-pressed={watching} data-analytics-event="watchlist_toggled"
      onClick={()=>void toggleWatchlist()} disabled={busy}>
      {busy ? (en?"Checking…":"处理中…") : watching ? (en?"Watching":"已关注") : (en?"Watch card":"加入关注")}
    </button>
    <Link className="button button-secondary" data-analytics-event="portfolio_draft_toggled"
      href={"/portfolio?card="+encodeURIComponent(cardId)+"#add-holding"} prefetch={false}>{en?"Add to portfolio":"加入持仓"}</Link>
    {failed&&<small role="alert">{en?"Watchlist sync failed. Please retry.":"关注同步失败，请重试。"}</small>}
  </div>;
}
