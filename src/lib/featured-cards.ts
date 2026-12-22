import { getPlayer, publicPhotoCards } from "@/lib/demo-data";
import { hasAuthenticPhoto, spotlight } from "@/lib/market-browser";
import type { Card, CardImageRecord, Player } from "@/types/domain";

export interface FeaturedCardRecord {
  card: Card;
  player: Player;
  image: CardImageRecord;
}

function selectCards(names: string[]): FeaturedCardRecord[] {
  return publicPhotoCards
    .flatMap((card) => {
      const player = getPlayer(card.playerId);
      const image = card.image;
      if (
        !player ||
        !image ||
        !hasAuthenticPhoto(card) ||
        image.sourceUrl !== card.photoEvidence?.sourceUrl
      )
        return [];
      return [{ card, player, image }];
    })
    .sort((a, b) => {
      const rank = (name: string) =>
        names.includes(name) ? names.indexOf(name) : names.length;
      return rank(a.player.name) - rank(b.player.name);
    })
    .slice(0, names.length);
}

export function getFeaturedCards() {
  return selectCards(spotlight);
}

export function getGalleryCards() {
  return selectCards([
    "Victor Wembanyama",
    "Anthony Edwards",
    "LeBron James",
    "Stephen Curry",
    "Ace Bailey",
    "Luka Dončić",
    "Shai Gilgeous-Alexander",
    "Giannis Antetokounmpo",
    "Nikola Jokić",
  ]);
}
