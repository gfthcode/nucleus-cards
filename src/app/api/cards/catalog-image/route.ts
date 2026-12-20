import { NextResponse } from "next/server";
import { searchActiveEbayListings } from "@/lib/providers/ebay";
import { searchCardPricerImage } from "@/lib/providers/cardpricer";
import {
  resolveCardPlayer,
  findReviewedImage,
  matchesListing,
  type CardQuery,
} from "@/lib/catalog-image";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function result(image: object) {
  return NextResponse.json(
    { image },
    {
      headers: {
        "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
      },
    },
  );
}
function missing() {
  return NextResponse.json(
    { image: null, reason: "no_verified_image_match" },
    { status: 404 },
  );
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const field = (name: string) => params.get(name)?.trim() || undefined;
  const player = field("player");
  if (!player)
    return NextResponse.json({ error: "player_required" }, { status: 400 });
  const year = field("year");
  const cardNumber = (field("cardNumber") ?? field("number"))?.replace(
    /^#/,
    "",
  );
  const brand = field("brand");
  const setName = field("set");
  const parallel = field("parallel");
  const gradingCompany = field("gradingCompany")?.toUpperCase();
  const grade = field("grade")
    ?.toUpperCase()
    .match(/^(?:([A-Z]{2,8})\s*)?(10|[1-9](?:\.5)?)$/);
  if (
    (field("grade") && !grade) ||
    (gradingCompany &&
      (!/^[A-Z]{2,8}$/.test(gradingCompany) ||
        (grade?.[1] && grade[1] !== gradingCompany))) ||
    player.length > 120 ||
    (year &&
      (!/^(19|20)\d{2}$/.test(year) ||
        Number(year) > new Date().getUTCFullYear())) ||
    (cardNumber != null &&
      !/^[a-zA-Z0-9][a-zA-Z0-9-]{0,39}$/.test(cardNumber)) ||
    [brand, setName, parallel].some(
      (s) => s && !/^[\p{L}\p{N}][\p{L}\p{N} .&’'/-]{0,99}$/u.test(s),
    )
  ) {
    return NextResponse.json({ error: "invalid_card_query" }, { status: 400 });
  }
  const playerName = resolveCardPlayer(player);
  if (!playerName) return missing();
  const query: CardQuery = {
    playerName,
    year: year ? Number(year) : undefined,
    cardNumber,
    brand,
    setName,
    parallel,
    gradingCompany: gradingCompany ?? grade?.[1],
    grade: grade ? Number(grade[2]) : undefined,
  };
  const reviewed = findReviewedImage(query);
  if (reviewed) return result(reviewed);

  // Bound external work per running instance. Local matches above require no network quota.
  for (const [key, limit, ms] of [
    ["catalog-minute", 48, 60_000],
    ["catalog-hour", 850, 3_600_000],
  ] as const) {
    const rate = checkRateLimit(key, limit, ms);
    if (!rate.allowed)
      return NextResponse.json(
        { error: "catalog_rate_limited" },
        { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
      );
  }
  try {
    const rows = await searchActiveEbayListings({ ...query, limit: 12 });
    const match = rows.find((item) => matchesListing(query, item));
    if (match)
      return result({
        url: match.imageUrl,
        sourceUrl: match.sourceUrl,
        sourceName: "eBay Browse API listing image",
        title: match.title,
        retrievedAt: match.retrievedAt,
        matchType: "listing-candidate",
      });
  } catch {
    // Continue on provider errors and on empty or mismatched listings.
  }
  try {
    const match = await searchCardPricerImage(query);
    return match ? result(match) : missing();
  } catch {
    return NextResponse.json(
      { error: "catalog_providers_unavailable" },
      { status: 502 },
    );
  }
}
