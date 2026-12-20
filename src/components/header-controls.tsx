"use client";

import { useInteractive } from "@/components/use-interactive";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CircleUserRound, Moon, Sun } from "lucide-react";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { useI18n } from "@/i18n/client";
import { createSupabaseBrowserClient, hasSupabaseConfig } from "@/lib/supabase/browser";
import { useCurrency } from "./currency-switcher";

function readTheme() { return document.documentElement.dataset.theme === "light"; }
function subscribeTheme(listener: () => void) {
  window.addEventListener("nucleus-theme-change", listener);
  return () => window.removeEventListener("nucleus-theme-change", listener);
}

export function HeaderControls() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const interactive = useInteractive();
  const { currency, choose } = useCurrency();
  const light = useSyncExternalStore(subscribeTheme, readTheme, () => false);
  const menu = useRef<HTMLDivElement>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {

    const supabase = createSupabaseBrowserClient();
    if (!supabase) return undefined;
    void supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setEmail(session?.user?.email ?? null));
    return () => listener.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    function outside(event: PointerEvent) {
      if (!menu.current?.contains(event.target as Node)) setMenuOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menu.current?.querySelector("button")?.focus();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [menuOpen]);
  function toggleTheme() {
    const next = light ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("nucleus-theme", next); } catch { /* theme stays in this tab */ }
    window.dispatchEvent(new Event("nucleus-theme-change"));
  }
  async function signOut() {
    const supabase = createSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut();
    setEmail(null); router.push("/"); router.refresh();
  }
  const identityLabel = email ? email.split("@")[0] : t("auth.signIn");
  const initial = identityLabel.trim().charAt(0).toUpperCase() || "C";
  return <div className="top-actions">
    <LanguageSwitcher />
    {locale === "en" ? <span className="currency-button">USD</span> : <button type="button" disabled={!interactive} className="currency-button" aria-label="切换人民币/港币" onClick={() => choose(currency === "CNY" ? "HKD" : "CNY")}>{currency}</button>}
    <button disabled={!interactive} className="theme-button" aria-label={light ? (locale === "en" ? "Use dark theme" : "切换深色主题") : (locale === "en" ? "Use light theme" : "切换浅色主题")} onClick={toggleTheme}>{light ? <Moon size={16} aria-hidden /> : <Sun size={16} aria-hidden />}</button>
    {email && hasSupabaseConfig() ? <div className="profile-menu" ref={menu}>
      <button className="profile-button" aria-label={identityLabel} type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}><span className="profile-avatar" aria-hidden>{initial}</span><span>{identityLabel}</span></button>
      {menuOpen && <div className="profile-menu-popover">
        <Link href="/settings" onClick={() => setMenuOpen(false)}>{t("auth.account")}</Link>
        <Link href="/collections" onClick={() => setMenuOpen(false)}>{t("navigation.collection")}</Link>
        <Link href="/portfolio" onClick={() => setMenuOpen(false)}>{t("navigation.portfolio")}</Link>
        <Link href="/watchlist" onClick={() => setMenuOpen(false)}>{t("navigation.watchlist")}</Link>
        <Link href="/alerts" onClick={() => setMenuOpen(false)}>{t("navigation.alerts")}</Link>
        <button type="button" onClick={() => void signOut()}>{t("auth.signOut")}</button>
      </div>}
    </div> : <Link className="profile-button" aria-label={identityLabel} href="/login" prefetch={false}><CircleUserRound size={17} aria-hidden /><span>{identityLabel}</span></Link>}
  </div>;
}

