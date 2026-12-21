import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, LockKeyhole, NotebookPen } from "lucide-react";
import { getLocale } from "@/i18n/server";
import { workspaceCards } from "@/lib/workspace-catalog";
import { workspacePaths, type WorkspaceMode } from "@/lib/collector-workspace";
import { PersonalWorkspace } from "./personal-workspace";
import styles from "./collector-space.module.css";

const copy = {
  practice: [
    "试记一张卡",
    "Try the portfolio",
    "用实物卡图核对版本，再记录数量和买入单价。试用记录不会同步到账号，刷新页面即清空。",
    "Check the card, then enter quantity and unit cost. Trial entries never sync to an account and clear on refresh.",
  ],
  portfolio: [
    "我的持仓",
    "Portfolio",
    "按买入时的币种记账，保留原始单价。金额和数量默认隐藏。",
    "Record your original unit cost and currency. Figures stay hidden until you reveal them.",
  ],
  collection: [
    "我的收藏",
    "Collection",
    "管理第一个私人收藏夹。首次添加时如无私人收藏夹，会自动创建。",
    "Manage your first private collection. If needed, we create one when you add your first card.",
  ],
  watchlist: [
    "我的关注",
    "Watchlist",
    "把感兴趣的卡片放在一起，也可以记下目标价。",
    "Keep cards of interest together and optionally set a target price.",
  ],
  alerts: [
    "价格提醒",
    "Price alerts",
    "为卡片记录价格下限。当前仅保存规则，暂不发送到价通知。",
    "Keep price thresholds for your cards. Rules are saved only. No notifications are sent.",
  ],
} as const;
type Space = WorkspaceMode | "practice";
export async function workspaceMetadata(mode: Space): Promise<Metadata> {
  const en = (await getLocale()) === "en";
  return {
    title: copy[mode][en ? 1 : 0],
    robots: { index: false, follow: false },
  };
}
type Props = (
  | { mode: "practice"; accountId?: never }
  | { mode: WorkspaceMode; accountId: string }
) & { card?: string | string[] };
export async function CollectorSpace({ mode, accountId, card }: Props) {
  const locale = await getLocale();
  const en = locale === "en";
  const options = workspaceCards(locale);
  const initialCardId =
    typeof card === "string" && options.some((o) => o.id === card)
      ? card
      : undefined;
  const trial = mode === "practice";
  const postfix = initialCardId
    ? "?card=" + encodeURIComponent(initialCardId)
    : "";
  const labels = copy[mode];
  const common = { options, initialCardId };
  const key = [accountId, mode, initialCardId].join(":");
  return (
    <main className={styles.page}>
      <header className={styles.intro}>
        <div>
          <span>
            {trial ? (
              <NotebookPen size={15} aria-hidden />
            ) : (
              <LockKeyhole size={15} aria-hidden />
            )}
            {trial
              ? en
                ? "Trial · this page only"
                : "免登录试用 · 仅当前页面"
              : en
                ? "Private workspace"
                : "私人空间"}
          </span>
          <h1>{labels[en ? 1 : 0]}</h1>
          <p>{labels[en ? 3 : 2]}</p>
        </div>
        <Link
          prefetch={false}
          href={trial ? "/portfolio" + postfix : "/practice" + postfix}
        >
          {trial
            ? en
              ? "Open my portfolio"
              : "进入我的持仓"
            : en
              ? "Try without saving"
              : "试用记账"}{" "}
          <ArrowRight size={16} aria-hidden />
        </Link>
      </header>
      {!trial && (
        <nav
          className={styles.tabs}
          aria-label={en ? "Private workspace" : "私人空间"}
        >
          {(Object.keys(workspacePaths) as WorkspaceMode[]).map((item) => (
            <Link
              key={item}
              prefetch={false}
              href={workspacePaths[item] + postfix}
              aria-current={item === mode ? "page" : undefined}
            >
              {copy[item][en ? 1 : 0]}
            </Link>
          ))}
        </nav>
      )}
      {trial ? (
        <PersonalWorkspace key={key} practice mode="portfolio" {...common} />
      ) : (
        <PersonalWorkspace
          key={key}
          accountId={accountId}
          mode={mode}
          {...common}
        />
      )}
      <div className={styles.bottom}>
        <Link href="/market" prefetch={false}>
          {en ? "Browse cards" : "浏览实物卡"} →
        </Link>
        {mode === "collection" && (
          <Link href="/collections/demo" prefetch={false}>
            {en ? "View demo collection" : "查看公开演示"} →
          </Link>
        )}
        <Link href="/methodology" prefetch={false}>
          {en ? "Data and privacy" : "数据口径与隐私"} →
        </Link>
      </div>
    </main>
  );
}
