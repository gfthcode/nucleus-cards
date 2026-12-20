import Link from "next/link";
import type { Metadata } from "next";
import { PortfolioManager } from "@/components/portfolio-manager";
import { PersonalWorkspace } from "@/components/personal-workspace";
import {
  cards,
  publicPhotoCards,
  getCard,
  demoPortfolio,
  getPlayer,
} from "@/lib/demo-data";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import styles from "./portfolio.module.css";

export const metadata: Metadata = { title: "我的持仓" };

export default async function PortfolioPage({
  searchParams,
}: PageProps<"/portfolio">) {
  const { card } = await searchParams;
  const initialCardId =
    typeof card === "string" ? getCard(card)?.id : undefined;
  const { supabase, user } = await getAuthenticatedUser();
  if (supabase && user) {
    return (
      <main className={`${styles.page} page-shell inner-page`}>
        <header className={styles.masthead}>
          <div>
            <span>PRIVATE COLLECTION</span>
            <h1>
              收藏，
              <br />
              但不必公开。
            </h1>
            <p>持仓、成本与估值只对你的账号可见。你可以随时删除或修改记录。</p>
          </div>
          <aside>
            <span>ACCOUNT</span>
            <b>LIVE</b>
            <small>{user.email ?? "已登录"}</small>
            <Link href="/collections">管理个人收藏 →</Link>
          </aside>
        </header>
        <div className={styles.manager}>
          <PersonalWorkspace
            key={initialCardId}
            initialCardId={initialCardId}
            mode="portfolio"
          />
        </div>
      </main>
    );
  }
  const joined = [...cards, ...publicPhotoCards].map((card) => ({
    id: card.id,
    releaseYear: card.releaseYear,
    productLine: card.productLine,
    cardNumber: card.cardNumber,
    latestSaleCny: card.latestSaleCny,
    demo: card.demo,
    riskLevel: card.riskLevel,
    brand: card.brand,
    player: getPlayer(card.playerId)!,
  }));
  return (
    <main className={`${styles.page} page-shell inner-page`}>
      <header className={styles.masthead}>
        <div>
          <span>PRIVATE COLLECTION</span>
          <h1>
            收藏，
            <br />
            但不必公开。
          </h1>
          <p>
            持仓、成本与估值默认保存在当前浏览器；你决定哪一张卡片进入公开收藏展示。
          </p>
        </div>
        <aside>
          <span>PRIVACY MODE</span>
          <b>ON</b>
          <small>资产数值默认隐藏</small>
          <Link href="/collections/demo">预览公开收藏 →</Link>
        </aside>
      </header>
      <div className={styles.note}>
        <b>本地演示持仓</b>
        <span>
          添加、编辑和公开状态仅写入此浏览器。真实资产数据不会上传，也不会自动生成交易建议。
        </span>
      </div>
      <div className={styles.manager}>
        <PortfolioManager
          key={initialCardId}
          initialCardId={initialCardId}
          seed={demoPortfolio}
          cards={joined}
        />
      </div>
    </main>
  );
}
