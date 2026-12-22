"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, ShieldCheck } from "lucide-react";
import { RepositoryLink } from "@/components/public-links";
import { examplePath } from "@/lib/public-links";
import { Analytics } from "@/components/analytics";
import { DataTrustBar } from "@/components/data-provenance";
import { GlobalSearch } from "@/components/global-search";
import { HeaderControls } from "@/components/header-controls";
import { PwaRegister } from "@/components/pwa-register";
import { productConfig } from "@/config/product";
import { useI18n } from "@/i18n/client";
import { RelatedSiteCard } from "@/components/related-site-card";
import {
  ShellFooterNavigation,
  ShellMobileNavigation,
  ShellNavigation,
} from "./shell-navigation";
import styles from "./app-shell.module.css";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { locale, t } = useI18n();
  const en = locale === "en";
  const exhibition = pathname === "/";
  if (pathname === examplePath)
    return (
      <>
        <Analytics />
        {children}
      </>
    );
  const personal =
    pathname === "/market/backup" ||
    /^\/(?:login|auth|practice|portfolio|watchlist|alerts|settings|collections)(?:\/|$)/.test(
      pathname,
    );
  const museum =
    exhibition ||
    pathname === "/market" ||
    pathname === "/teams" ||
    pathname.startsWith("/teams/") ||
    pathname.startsWith("/players/nba-") ||
    pathname.startsWith("/cards/photo-") ||
    pathname === "/analysis";
  const catalogue = museum || pathname === "/classic";
  return (
    <div
      className={styles.frame}
      data-exhibition={exhibition || undefined}
      data-museum={museum || undefined}
    >
      {!personal && <Analytics />}
      <a className={styles.skipLink} href="#main-content">
        {t("shell.skipToContent")}
      </a>
      <aside className={styles.sidebar}>
        <Link
          prefetch={false}
          className={styles.brand}
          href="/"
          aria-label={productConfig.name}
        >
          <Image src="/icon.svg" alt="" width={36} height={36} unoptimized />
          <span>
            <b>NUCLEUS</b>
            <small>{en ? "NBA SPORTS CARDS" : "NBA 球星卡"}</small>
          </span>
        </Link>
        <ShellNavigation />
        <div className={styles.sidebarBottom}>
          <ShellFooterNavigation />
        </div>
      </aside>
      <div className={styles.canvas}>
        <header className={styles.topbar}>
          <Link
            prefetch={false}
            className={styles.mobileBrand}
            href="/"
            aria-label={productConfig.name}
          >
            <Image src="/icon.svg" alt="" width={30} height={30} unoptimized />
            <b>{exhibition ? "Nucleus" : "NUCLEUS"}</b>
          </Link>
          {exhibition && (
            <nav
              className={styles.index}
              aria-label={en ? "Gallery links" : "展廊导航"}
            >
              <Link href="/market">{en ? "Market" : "行情"}</Link>
              <Link href="/teams">{en ? "Teams" : "球队"}</Link>
              <Link href="/analysis">{en ? "Research" : "AI 分析"}</Link>
              <Link href="#collector-desk">{en ? "Explore" : "探索"}</Link>
              <Link href="/classic">{en ? "Classic" : "经典版"}</Link>
            </nav>
          )}
          <GlobalSearch />
          <RepositoryLink placement="header" />
          <HeaderControls museum={museum} />
          {exhibition && (
            <div id="gallery-tools" className={styles.galleryTools} />
          )}
        </header>
        {!catalogue && (!personal || pathname === "/collections/demo") && (
          <DataTrustBar />
        )}
        <div id="main-content" tabIndex={-1} className={styles.content}>
          {children}
        </div>
        <RelatedSiteCard compact museum={museum} />
        <footer className={styles.footer}>
          <p>
            <ShieldCheck size={14} aria-hidden />
            {t("shell.disclaimer")}
          </p>
          <Link href="/methodology" prefetch={false}>
            <BookOpen size={14} aria-hidden />
            {t("common.dataMethodology")}
          </Link>
          <Link href="/settings" prefetch={false}>
            {t("shell.privacy")}
          </Link>
          {catalogue && (
            <a href="https://cardpricer.co" target="_blank" rel="noreferrer">
              {en ? "Photo credits" : "部分卡图来源"} · CardPricer
            </a>
          )}
          <RepositoryLink placement="footer" />
        </footer>
      </div>
      <ShellMobileNavigation key={pathname} exhibition={exhibition} />
      <PwaRegister />
    </div>
  );
}
