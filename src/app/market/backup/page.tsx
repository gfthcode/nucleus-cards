import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, HardDrive } from "lucide-react";
import { MarketBackup } from "@/components/market-backup";
import { getLocale } from "@/i18n/server";
import { cards, publicPhotoCards } from "@/lib/demo-data";
import style from "@/components/collector-space.module.css";
export async function generateMetadata(): Promise<Metadata> {
  return {
    title:
      (await getLocale()) === "en" ? "Local market backup" : "本机行情备份",
    robots: { index: false, follow: false },
  };
}
export default async function BackupPage() {
  const en = (await getLocale()) === "en";
  return (
    <main className={style.page} data-clarity-mask="true">
      <header className={style.intro}>
        <div>
          <span>
            <HardDrive size={16} aria-hidden />
            {en ? "Browser storage" : "本机存储"}
          </span>
          <h1>{en ? "Local market backup" : "本机行情备份"}</h1>
          <p>
            {en
              ? "Move your starred cards and filters to another browser or site. Files are read here on your device."
              : "把星标和筛选视图带到另一台设备或备用站。文件只在当前浏览器读取。"}
          </p>
        </div>
        <Link href="/market" prefetch={false}>
          <ArrowLeft size={15} aria-hidden />
          {en ? "Back to market" : "返回行情"}
        </Link>
      </header>
      <MarketBackup
        ids={[...publicPhotoCards, ...cards].map((card) => card.id)}
      />
    </main>
  );
}
