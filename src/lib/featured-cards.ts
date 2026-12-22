import { getPlayer, publicPhotoCards } from "@/lib/demo-data";
import { hasAuthenticPhoto, spotlight } from "@/lib/market-browser";
import type { PhotoRef } from "@/lib/card-images";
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
    });
}

export function getFeaturedCards() {
  return selectCards(spotlight).slice(0, spotlight.length);
}

// Send only the public identity, front/back scan and source used in the gallery.
// Retain the original featured order at the entrance, then walk the whole catalogue.
export type GalleryRecord = {
  card: Pick<
    Card,
    | "id"
    | "brand"
    | "releaseYear"
    | "productLine"
    | "parallel"
    | "cardNumber"
    | "grade"
    | "gradingCompany"
    | "demo"
  > & {
    image: PhotoRef & Pick<CardImageRecord, "sourceName" | "sourceUrl">;
  };
  player: Pick<Player, "name" | "displayNameZh">;
};

const exhibitOrder = [
  "Victor Wembanyama",
  "Anthony Edwards",
  "LeBron James",
  "Stephen Curry",
  "Ace Bailey",
  "Luka Dončić",
  "Shai Gilgeous-Alexander",
  "Giannis Antetokounmpo",
  "Nikola Jokić",
];
const gallery = selectCards(exhibitOrder);
const positions = new Map(
  gallery.map(({ card }, index) => [card.id, index + 1]),
);

export function galleryPath(id: string) {
  const place = positions.get(id);
  return place ? "/?exhibit=" + place : undefined;
}

export function getGalleryCards(): GalleryRecord[] {
  return gallery.map(({ card, image, player }) => {
    const {
      id,
      brand,
      releaseYear,
      productLine,
      parallel,
      cardNumber,
      grade,
      gradingCompany,
      demo,
    } = card;
    const {
      cardId,
      frontUrl,
      backUrl,
      width,
      height,
      imageVerified,
      sourceName,
      sourceUrl,
    } = image;
    return {
      card: {
        id,
        brand,
        releaseYear,
        productLine,
        parallel,
        cardNumber,
        grade,
        gradingCompany,
        demo,
        image: {
          cardId,
          frontUrl,
          backUrl,
          width,
          height,
          imageVerified,
          sourceName,
          sourceUrl,
        },
      },
      player: { name: player.name, displayNameZh: player.displayNameZh },
    };
  });
}
