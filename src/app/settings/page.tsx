import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { PrivacySettings } from "@/components/privacy-settings";
import { getLocale } from "@/i18n/server";
import style from "@/components/collector-space.module.css";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: (await getLocale()) === "en" ? "Privacy and data" : "隐私与数据",
    robots: { index: false, follow: false },
  };
}
export default async function SettingsPage() {
  const [locale, { user }] = await Promise.all([
    getLocale(),
    getAuthenticatedUser(),
  ]);
  const en = locale === "en";
  return (
    <main className={style.page} data-clarity-mask="true">
      <header className={style.intro}>
        <div>
          <span>
            <ShieldCheck size={16} aria-hidden />
            {en ? "Data controls" : "数据管理"}
          </span>
          <h1>{en ? "Privacy and data" : "隐私与数据"}</h1>
          <p>
            {en
              ? "Your account holds the ledger. This browser stores market stars and filters separately."
              : "持仓和收藏随账号保存，行情星标和筛选视图单独留在本机。"}
          </p>
        </div>
        <Link href="/portfolio" prefetch={false}>
          {en ? "Open portfolio" : "查看持仓"}{" "}
          <ArrowRight size={15} aria-hidden />
        </Link>
      </header>
      <PrivacySettings accountId={user?.id} />
    </main>
  );
}
