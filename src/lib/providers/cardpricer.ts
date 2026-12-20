import { z } from "zod";
import { matchesCardFields, type CardQuery } from "@/lib/catalog-image";
import { normalizeSearch } from "@/lib/market-browser";

const API_URL = "https://cardpricer.co/api/v1/cards";
const publicCardImage =
  /^https:\/\/voscmualbmrysptjnbhd\.supabase\.co\/storage\/v1\/object\/public\/vault-card-images\/(?:courtyard|collector-crypt)\/([0-9a-f-]+)\.webp$/i;
const row = z.object({
  id: z.uuid(),
  sport: z.literal("basketball"),
  player: z.string().min(2).max(100),
  set: z.string().trim().min(2).max(200),
  year: z.coerce.number().int().min(1900),
  cardNumber: z
    .union([z.string(), z.number()])
    .transform(String)
    .pipe(z.string().regex(/^#?[a-zA-Z0-9-]{1,40}$/)),
  manufacturer: z.string().max(70).nullish(),
  grade: z.string().max(80).nullish(),
  imageUrl: z.string().max(350),
});

// Only return source-bound candidates. A public search never changes the reviewed photo list.
export async function searchCardPricerImage(query: CardQuery) {
  const params = new URLSearchParams({
    sport: "basketball",
    player: query.playerName.normalize("NFD").replace(/\p{M}/gu, ""),
    limit: "25",
  });
  if (query.year) params.set("year", String(query.year));
  const response = await fetch(API_URL + "?" + params, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8000),
    redirect: "error",
    credentials: "omit",
    next: { revalidate: 900 },
  });
  if (!response.ok) throw new Error("catalogue_unavailable");
  const payload = z
    .object({ ok: z.literal(true), data: z.array(z.unknown()) })
    .parse(await response.json());
  for (const value of payload.data) {
    const item = row.safeParse(value);
    if (!item.success) continue;
    const card = item.data;
    const grade = card.grade?.match(/^([A-Z]{2,8})\s+(10|[1-9](?:\.5)?)$/i);
    if (
      card.year > new Date().getUTCFullYear() ||
      normalizeSearch(card.player) !== normalizeSearch(query.playerName) ||
      publicCardImage.exec(card.imageUrl)?.[1] !== card.id ||
      !matchesCardFields(query, {
        year: card.year,
        brand: card.manufacturer,
        setName: card.set,
        cardNumber: card.cardNumber,
        gradingCompany: grade?.[1],
        grade: grade ? Number(grade[2]) : null,
      })
    )
      continue;

    const number = card.cardNumber.replace(/^#/, "");
    return {
      url: card.imageUrl,
      sourceUrl: API_URL + "/" + card.id,
      sourceName: "CardPricer",
      title: [card.year, card.set, card.player, "#" + number, card.grade]
        .filter(Boolean)
        .join(" "),
      matchType: "catalogue-candidate",
      metadata: {
        year: card.year,
        set: card.set,
        cardNumber: number,
        grade: card.grade,
      },
    };
  }
  return null;
}
