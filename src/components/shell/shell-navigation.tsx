"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import {
  Activity,
  BellRing,
  BookOpenCheck,
  ChartNoAxesCombined,
  FolderHeart,
  House,
  Gavel,
  LayoutGrid,
  Menu,
  Settings2,
  ShieldCheck,
  Sparkles,
  Star,
  UserRoundSearch,
  UsersRound,
  WalletCards,
  WandSparkles,
  X,
} from "lucide-react";
import { useI18n } from "@/i18n/client";
import type { TranslationKey } from "@/i18n/messages";
import styles from "./app-shell.module.css";

type Item = [TranslationKey, string, typeof House];
const groups: { label: TranslationKey; items: Item[] }[] = [
  {
    label: "navigation.discover",
    items: [
      ["navigation.cards", "/market#market-search", LayoutGrid],
      ["navigation.players", "/teams#players", UserRoundSearch],
      ["navigation.teams", "/teams", UsersRound],
      ["navigation.rookies", "/rookies/2025", Sparkles],
    ],
  },
  {
    label: "navigation.market",
    items: [
      ["navigation.market", "/market", ChartNoAxesCombined],
      ["navigation.auctions", "/auction-radar", Gavel],
      [
        "navigation.sales",
        "/market?scope=all&onlySales=1#recent-sales",
        BookOpenCheck,
      ],
    ],
  },
  {
    label: "navigation.collect",
    items: [
      ["navigation.portfolio", "/portfolio", WalletCards],
      ["navigation.collection", "/collections", FolderHeart],
      ["navigation.watchlist", "/watchlist", Star],
      ["navigation.alerts", "/alerts", BellRing],
    ],
  },
  {
    label: "navigation.intelligence",
    items: [
      ["navigation.momentum", "/momentum", Activity],
      ["navigation.ai", "/analysis", WandSparkles],
    ],
  },
];
const home: Item = ["navigation.home", "/", House];
const foot: Item[] = [
  ["common.dataMethodology", "/methodology", ShieldCheck],
  ["navigation.settings", "/settings", Settings2],
];
const mobile: Item[] = [
  home,
  groups[1].items[0],
  groups[2].items[1],
  groups[3].items[1],
];

function subscribe(callback: () => void) {
  window.addEventListener("hashchange", callback);
  window.addEventListener("popstate", callback);
  window.addEventListener("nucleus-page-anchor", callback);
  return () => {
    window.removeEventListener("hashchange", callback);
    window.removeEventListener("popstate", callback);
    window.removeEventListener("nucleus-page-anchor", callback);
  };
}
function useActive() {
  const path = usePathname();
  const hash = useSyncExternalStore(
    subscribe,
    () => location.hash,
    () => "",
  );
  if (path === "/market" && hash === "#recent-sales") return "navigation.sales";
  if (
    (path === "/market" && hash === "#market-search") ||
    path.startsWith("/cards/")
  )
    return "navigation.cards";
  if (
    (path === "/teams" && hash === "#players") ||
    path.startsWith("/players/")
  )
    return "navigation.players";
  if (path.startsWith("/rookies/")) return "navigation.rookies";
  return [...groups.flatMap((group) => group.items), home, ...foot].find(
    ([, href]) => path === href || path.startsWith(href + "/"),
  )?.[0];
}

function NavItems({
  items,
  active,
  close,
}: {
  items: Item[];
  active?: string;
  close?: () => void;
}) {
  const { t } = useI18n();
  return items.map(([key, href, Icon]) => (
    <Link
      className={styles.navItem}
      aria-current={active === key ? "page" : undefined}
      href={href}
      prefetch={false}
      key={key}
      onClick={() => {
        close?.();
        requestAnimationFrame(() =>
          window.dispatchEvent(new Event("nucleus-page-anchor")),
        );
      }}
    >
      <Icon size={17} strokeWidth={1.8} aria-hidden />
      <span>{t(key)}</span>
    </Link>
  ));
}
export function ShellNavigation({ close }: { close?: () => void }) {
  const { t } = useI18n();
  const active = useActive();
  return (
    <nav className={styles.navigation} aria-label={t("shell.mainNavigation")}>
      <NavItems items={[home]} active={active} close={close} />
      {groups.map((group) => (
        <section
          className={styles.navGroup}
          key={group.label}
          aria-label={t(group.label)}
        >
          <p>{t(group.label)}</p>
          <NavItems items={group.items} active={active} close={close} />
        </section>
      ))}
      {close && <NavItems items={foot} active={active} close={close} />}
    </nav>
  );
}

export function ShellMobileNavigation({
  exhibition = false,
}: {
  exhibition?: boolean;
}) {
  const active = useActive();
  const { t, locale } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const desktop = matchMedia("(min-width: 961px)");
    const check = () => {
      if (desktop.matches) dialog.current?.close();
    };
    desktop.addEventListener("change", check);
    return () => desktop.removeEventListener("change", check);
  }, []);
  return (
    <>
      <nav
        className={styles.mobileNavigation}
        aria-label={t("shell.mobileNavigation")}
      >
        <NavItems
          items={mobile}
          active={
            active === "navigation.cards" || active === "navigation.sales"
              ? "navigation.market"
              : active
          }
        />
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => dialog.current?.showModal()}
        >
          <Menu size={18} aria-hidden />
          {locale === "en" ? "More" : "更多"}
        </button>
      </nav>
      <dialog
        ref={dialog}
        className={styles.menu}
        aria-label={t("shell.mainNavigation")}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div>
          <header>
            <b>NUCLEUS</b>
            <button
              type="button"
              aria-label={locale === "en" ? "Close menu" : "关闭菜单"}
              onClick={() => dialog.current?.close()}
            >
              <X size={20} />
            </button>
          </header>
          {exhibition && (
            <Link
              className={styles.navItem}
              href="/classic"
              onClick={() => dialog.current?.close()}
            >
              <LayoutGrid size={17} />
              {locale === "en" ? "Classic" : "经典版"}
            </Link>
          )}
          <ShellNavigation close={() => dialog.current?.close()} />
        </div>
      </dialog>
    </>
  );
}

export function ShellFooterNavigation() {
  const active = useActive();
  return <NavItems items={foot} active={active} />;
}
