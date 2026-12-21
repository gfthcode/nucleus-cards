import { AlertManager } from "@/components/alert-manager";
import {
  CollectorSpace,
  workspaceMetadata,
} from "@/components/collector-space";
import { PageHeader } from "@/components/page-header";
import { cards, demoAlerts, getPlayer } from "@/lib/demo-data";
import { getAuthenticatedUser } from "@/lib/supabase/server";

export const generateMetadata = () => workspaceMetadata("alerts");
export default async function AlertsPage({
  searchParams,
}: PageProps<"/alerts">) {
  const { supabase, user } = await getAuthenticatedUser();
  if (supabase && user)
    return (
      <CollectorSpace
        mode="alerts"
        accountId={user.id}
        card={(await searchParams).card}
      />
    );
  const joined = cards.map((card) => ({
    ...card,
    player: getPlayer(card.playerId)!,
  }));
  return (
    <main className="page-shell inner-page">
      <PageHeader
        eyebrow="WATCHLIST & ALERTS"
        title="关注与价格提醒"
        description="创建价格、涨跌、成交量、新成交、伤病、复出、交易流言、签约与球员代际变化提醒。MVP 使用站内提醒与演示触发器。"
      />
      <AlertManager seed={demoAlerts} cards={joined} />
    </main>
  );
}
