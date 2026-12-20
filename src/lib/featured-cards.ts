import { getPlayer, publicPhotoCards } from "@/lib/demo-data";
import { hasAuthenticPhoto, spotlight } from "@/lib/market-browser";
import type { Card, CardImageRecord, Player } from "@/types/domain";

export interface FeaturedCardRecord {
  card: Card;
  player: Player;
  image: CardImageRecord;
}


export function getFeaturedCards(): FeaturedCardRecord[] {
  return publicPhotoCards.flatMap(card => {
    const player = getPlayer(card.playerId);
    const image = card.image;
    if (!player || !image || !hasAuthenticPhoto(card) || image.sourceUrl !== card.photoEvidence?.sourceUrl) return [];
    return [{ card, player, image }];
  }).sort((a, b) => {
    const rank = (name: string) => spotlight.includes(name) ? spotlight.indexOf(name) : spotlight.length;
    return rank(a.player.name) - rank(b.player.name);
  }).slice(0, spotlight.length);
}
