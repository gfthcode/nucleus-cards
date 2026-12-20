import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AnalysisResearch } from "@/components/analysis-research";
import { ResearchDesk } from "@/components/research-desk";
import { DeterministicDemoAI } from "@/lib/ai-analysis";
import { getCourtMatchPlayerContext } from "@/lib/courtmatch-context";
import { getFeaturedCards } from "@/lib/featured-cards";
import {
  cards,
  publicPhotoCards,
  getCard,
  getPlayer,
  getPlayerCards,
} from "@/lib/demo-data";
import { displayPlayerName } from "@/i18n/display-names";
import { getLocale } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const en = (await getLocale()) === "en";
  return {
    title: en ? "Card research" : "球星卡研究",
    description: en
      ? "Review card identity, sale evidence and CourtMatch season statistics."
      : "核对卡片身份、成交依据和 CourtMatch 赛季数据。",
    alternates: { canonical: "/analysis" },
  };
}

export default async function AnalysisPage({
  searchParams,
}: PageProps<"/analysis">) {
  const { card, player } = await searchParams;
  const cardId = Array.isArray(card) ? card[0] : card;
  const playerId = Array.isArray(player) ? player[0] : player;
  const locale = await getLocale();
  const en = locale === "en";
  const featured = getFeaturedCards().map((row) => row.card);
  const requested = cardId
    ? getCard(cardId)
    : playerId
      ? getPlayerCards(playerId).sort(
          (a, b) => Number(a.demo) - Number(b.demo),
        )[0]
      : (featured[0] ?? cards[0]);
  if (!requested) notFound();
  const playerRecord = getPlayer(requested.playerId);
  if (!playerRecord) notFound();
  const context = getCourtMatchPlayerContext(playerRecord.name, playerRecord.id);
  const provider = new DeterministicDemoAI();
  const [month, quarter] = await Promise.all([
    provider.analyze(requested, playerRecord, "7-30d", null, context),
    provider.analyze(requested, playerRecord, "1-3m", null, context),
  ]);
  const targets = [...publicPhotoCards, ...cards].map((c) => {
    const name = displayPlayerName(getPlayer(c.playerId)!, locale);
    const id = c.cardNumber.replace(/^#+/, "");
    const grade = [c.gradingCompany, c.grade].filter(Boolean).join(" ");
    return {
      id: c.id,
      label: [
        name,
        c.releaseYear + " " + c.productLine + " #" + id,
        c.parallel === "Unspecified" ? "" : c.parallel,
        grade,
        c.demo ? (en ? "Demo" : "演示") : "",
      ]
        .filter(Boolean)
        .join(" · "),
    };
  });
  const queue = (requested.demo ? cards : featured)
    .filter((c) => c.id !== requested.id)
    .slice(0, 3)
    .map((c) => ({ card: c, player: getPlayer(c.playerId)! }));
  return (
    <main className="page-shell inner-page">
      <AnalysisResearch
        card={requested}
        player={playerRecord}
        analyses={{ "7-30d": month, "1-3m": quarter }}
        queue={queue}
        targets={targets}
      />
      <ResearchDesk
        key={requested.id}
        initialCardId={requested.id}
        targets={targets}
      />
    </main>
  );
}
