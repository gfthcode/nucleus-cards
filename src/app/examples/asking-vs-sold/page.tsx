import { notFound } from "next/navigation";
import { getLocale } from "@/i18n/server";
import { getCard, getCardSales, getPlayer, listings } from "@/lib/demo-data";
import { calculateMarketReference } from "@/lib/market-math";
import { exampleCardId, examplePath, publicUrl, shareMetadata } from "@/lib/public-links";
import { PriceExample } from "./price-example";

export async function generateMetadata() {
  const en = (await getLocale()) === "en";
  const title = en ? "Asking price vs. sold price | Wembanyama #136" : "文班亚马 #136 · 挂牌价和成交价差在哪？";
  const description = en
    ? "Read two sample sales and one listing for a 2023 Silver Prizm rookie card. An interactive example using demo data."
    : "用同一张 2023 Silver Prizm 新秀卡的两笔演示成交和一条挂牌，试试如何判断成交区间。";
  return { title, description, ...shareMetadata(examplePath, title, description, en) };
}

export default function ExamplePage() {
  const card = getCard(exampleCardId);
  const player = card && getPlayer(card.playerId);
  const listing = listings.find((item) => item.cardId === exampleCardId && item.sourceId === "src-demo");
  if (!card?.demo || !player || !listing) notFound();
  const sales = getCardSales(card.id).filter((row) => row.sourceId === "src-demo");
  const { range, samples } = calculateMarketReference(sales);
  if (!range || samples !== 2 || samples !== sales.length) notFound();
  return (
    <PriceExample
      url={publicUrl(examplePath)}
      card={{
        id: card.id,
        name: player.name,
        spec: [card.releaseYear, card.brand, card.parallel, card.cardNumber, card.gradingCompany, card.grade].join(" "),
      }}
      asking={listing.convertedCny}
      range={range}
      sales={sales.map(({ id, soldAt, originalAmount, originalCurrency, convertedCny }) => ({
        id,
        date: soldAt.slice(0, 10),
        original: originalCurrency + " " + originalAmount.toLocaleString("en-US"),
        cny: convertedCny,
      }))}
    />
  );
}
