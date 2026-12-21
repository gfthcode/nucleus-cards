import Link from "next/link";
import { getCard } from "@/lib/demo-data";
import Image from "next/image";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EmailLoginForm } from "@/components/auth/email-login-form";
import { getLocale, getServerTranslator } from "@/i18n/server";
import { getAuthenticatedUser, safeReturnTo } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "登录 / Sign in",
  robots: { index: false, follow: false },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const locale = await getLocale();
  const t = getServerTranslator(locale);
  const params = await searchParams;
  const returnTo = safeReturnTo(
    typeof params.returnTo === "string" ? params.returnTo : null,
  );
  const { user } = await getAuthenticatedUser();
  if (user) redirect(returnTo);
  const destination = new URL(returnTo, "https://app.invalid");
  const id = destination.pathname.startsWith("/cards/")
    ? destination.pathname.slice(7)
    : destination.searchParams.get("card");
  const practice =
    id && getCard(id)
      ? "/practice?card=" + encodeURIComponent(id)
      : "/practice";
  return (
    <main className="auth-page">
      <section data-clarity-mask="true">
        <span className="brand-mark">
          <Image src="/icon.svg" alt="" width={56} height={56} priority />
        </span>
        <span className="section-kicker">NUCLEUS CARDS</span>
        <h1>{t("auth.title")}</h1>
        <p>{t("auth.description")}</p>
        <EmailLoginForm returnTo={returnTo} />
        <Link prefetch={false} href={practice} className="button button-ghost">
          {locale === "en"
            ? "Try the portfolio without signing in"
            : "免登录试用持仓记账"}{" "}
          →
        </Link>
      </section>
    </main>
  );
}
