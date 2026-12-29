import type { MarketObservation } from "@/lib/providers/ebay";
import { aliases, normalizeSearch } from "@/lib/market-browser";
import {
  getPlayer,
  officialRosterRecords,
  players,
  publicPhotoCards,
} from "@/lib/demo-data";

export type CardQuery = {
  playerName: string;
  year?: number;
  brand?: string;
  setName?: string;
  cardNumber?: string;
  gradingCompany?: string;
  grade?: number;
  parallel?: string;
};

type Fields = {
  year?: number | null;
  brand?: string | null;
  setName?: string | null;
  cardNumber?: string | null;
  gradingCompany?: string | null;
  grade?: number | null;
  parallel?: string | null;
};

const playersByName = new Map<string, Set<string>>();
for (const person of [
  ...officialRosterRecords.map((record) =>
    getPlayer("nba-" + record.personId)!,
  ),
  ...players,
]) {
  const names = [
    person.name,
    person.displayNameZh,
    ...(aliases[person.name] ?? "").split(" "),
  ];
  for (const label of names) {
    const key = normalizeSearch(label || "");
    if (!key || key.length < 2) continue;
    const possible = playersByName.get(key) ?? new Set<string>();
    possible.add(person.name);
    playersByName.set(key, possible);
  }
}

// Never use partial name matches or pass an unrecognized player name to an external marketplace.
export function resolveCardPlayer(label: string) {
  const names = playersByName.get(normalizeSearch(label));
  return names?.size === 1 ? [...names][0] : undefined;
}

const series = (s: string) =>
  normalizeSearch(s)
    .replace(/\b(basketball|cards?)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const product = (s: string) =>
  series(s).replace(/^(?:panini|topps|upper deck|fleer|leaf) /, "");
const number = (s: string) => s.trim().replace(/^#/, "").toUpperCase();

export function matchesCardFields(query: CardQuery, card: Fields) {
  if (query.year && card.year !== query.year) return false;
  if (query.grade != null && query.grade !== card.grade) return false;
  if (
    query.gradingCompany &&
    query.gradingCompany !== card.gradingCompany?.toUpperCase()
  )
    return false;
  if (
    query.parallel &&
    normalizeSearch(query.parallel) !== normalizeSearch(card.parallel ?? "")
  )
    return false;
  if (
    query.cardNumber &&
    number(query.cardNumber) !== number(card.cardNumber ?? "")
  )
    return false;
  const catalogSet = series(card.setName ?? "");
  const brands = " " + series((card.brand ?? "") + " " + catalogSet) + " ";
  if (query.brand && !brands.includes(" " + series(query.brand) + " "))
    return false;
  if (query.setName) {
    const wanted = series(query.setName);
    if (!wanted || product(wanted) !== product(catalogSet)) return false;
    const specifiedBrand = wanted
      .slice(0, wanted.length - product(wanted).length)
      .trim();
    if (specifiedBrand && !brands.includes(" " + specifiedBrand + " "))
      return false;
  }
  return true;
}

export function findReviewedImage(query: CardQuery) {
  const card = publicPhotoCards.find(
    (c) =>
      getPlayer(c.playerId)?.name === query.playerName &&
      matchesCardFields(query, {
        year: c.releaseYear,
        brand: c.brand,
        setName: c.productLine,
        cardNumber: c.cardNumber,
        gradingCompany: c.gradingCompany,
        grade: c.grade,
        parallel: c.parallel,
      }),
  );
  if (
    !card?.image?.frontUrl ||
    !card.image.imageVerified ||
    !card.photoEvidence
  )
    return null;
  return {
    url: card.image.frontUrl,
    cardId: card.id,
    sourceUrl: card.photoEvidence.sourceUrl,
    sourceName: card.photoEvidence.sourceName,
    title: card.photoEvidence.title,
    retrievedAt: card.photoEvidence.retrievedAt,
    matchType: "reviewed-catalogue",
    metadata: {
      year: card.releaseYear,
      set: card.productLine,
      cardNumber: card.cardNumber,
      grade: card.grade,
      gradingCompany: card.gradingCompany,
      parallel: card.parallel,
    },
  };
}

export function matchesListing(query: CardQuery, item: MarketObservation) {
  if (
    !item.imageUrl ||
    !/^https:\/\/i\.ebayimg\.com\/images\//i.test(item.imageUrl) ||
    !/^https:\/\/(?:www\.)?ebay\.com\/itm\//i.test(item.sourceUrl)
  )
    return false;
  const title = " " + normalizeSearch(item.title) + " ";
  const person = " " + normalizeSearch(query.playerName) + " ";
  const tail = title.split(person);
  if (tail.length !== 2 || /^(?:jr|sr|ii|iii|iv)\b/.test(tail[1])) return false;
  if (
    /\b(lot|bundle|reprint|custom|digital|facsimile|proxy|replica|break|pick|choose|duo|dual|trio)\b/.test(
      title,
    )
  )
    return false;
  const identity = item.cardIdentity;
  if (
    identity.identityConfidence !== "HIGH" ||
    !identity.year ||
    !identity.cardNumber ||
    !identity.setName
  )
    return false;
  const marked = Array.from(
    item.title.matchAll(/(?:^|\s)(?:#|no\.?\s+)([a-z0-9-]+)(?=$|[\s,;)])/gi),
  );
  if (
    marked.length !== 1 ||
    number(marked[0][1]) !== number(identity.cardNumber)
  )
    return false;
  return matchesCardFields(query, {
    year: identity.year,
    brand: identity.manufacturer,
    setName: identity.setName,
    cardNumber: identity.cardNumber,
    gradingCompany: identity.gradingCompany,
    grade: identity.grade,
    parallel: identity.parallel,
  });
}
