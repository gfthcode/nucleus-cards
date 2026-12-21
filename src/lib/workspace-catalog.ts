import { getPlayer, getTeam, publicPhotoCards, cards } from "@/lib/demo-data";
import {
  hasAuthenticPhoto,
  indexMarketRow,
  toMarketRow,
} from "@/lib/market-browser";
import { displayPlayerName } from "@/i18n/display-names";
import type { Locale } from "@/config/product";
import type { CardOption } from "@/lib/collector-workspace";

// Client forms need a search index and display labels, never the full data module.
export function workspaceCards(locale: Locale): CardOption[] {
  return [...publicPhotoCards, ...cards].flatMap((card) => {
    const player = getPlayer(card.playerId);
    if (!player) return [];
    const team = player.currentTeamId
      ? getTeam(player.currentTeamId)
      : undefined;
    const row = toMarketRow(card, player, team);
    const { text, number } = indexMarketRow(row);
    const name = displayPlayerName(player, locale);
    const label = [
      name,
      card.releaseYear +
        " " +
        card.productLine +
        " #" +
        card.cardNumber.replace(/^#+/, ""),
      card.parallel !== "Unspecified" ? card.parallel : "",
      [card.gradingCompany, card.grade].filter(Boolean).join(" "),
      card.demo ? (locale === "en" ? "Demo" : "演示") : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const photo = hasAuthenticPhoto(row) ? row.image?.frontUrl : undefined;
    return [{ id: card.id, label, text, number, demo: !!card.demo, photo }];
  });
}
