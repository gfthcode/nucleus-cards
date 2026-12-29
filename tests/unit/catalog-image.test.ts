import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/cards/catalog-image/route";
import {
  resolveCardPlayer,
  matchesCardFields,
  findReviewedImage,
  matchesListing,
} from "@/lib/catalog-image";
import {
  searchActiveEbayListings,
  type MarketObservation,
} from "@/lib/providers/ebay";
import { photoCatalogSnapshot } from "@/lib/public-card-catalog";

vi.mock("@/lib/providers/ebay", () => ({ searchActiveEbayListings: vi.fn() }));

const query = (player: string, extra: Record<string, string> = {}) =>
  GET(
    new Request(
      "https://example.test/api/cards/catalog-image?" +
        new URLSearchParams({ player, ...extra }),
    ),
  );
const fixture = photoCatalogSnapshot.records.find(
  (r) => r.playerName === "Al Horford",
)!;
const candidate = {
  sport: "basketball",
  player: "Al Horford",
  id: fixture.sourceId,
  year: 2007,
  set: "Finest",
  cardNumber: "121",
  imageUrl: fixture.imageUrl,
  grade: "PSA 9",
  price: 200,
  lastSold: "not a verified sale",
};
const listing = {
  title: "2007 Topps Finest Al Horford #121 PSA 9",
  sourceUrl: "https://www.ebay.com/itm/123456",
  imageUrl: "https://i.ebayimg.com/images/g/test/s-l500.jpg",
  cardIdentity: {
    year: 2007,
    setName: "Finest",
    manufacturer: "Topps",
    cardNumber: "121",
    identityConfidence: "HIGH",
    gradingCompany: "PSA",
    grade: 9,
  },
} as MarketObservation;
const request = { playerName: "Al Horford", year: 2007, cardNumber: "121" };
const ebay = vi.mocked(searchActiveEbayListings);
function external(data: unknown[]) {
  const fetcher = vi.fn().mockResolvedValue(Response.json({ ok: true, data }));
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("catalogue photo lookup", () => {
  it("finds the reviewed Leaf photograph with or without the manufacturer in the series", async () => {
    const fields = {
      brand: "Leaf", set: "Vivid Inside Painting Autographs", year: "2022", cardNumber: "IP-AK1",
    };
    const response = await query("亚瑟·卡卢马", fields);
    expect(response.status).toBe(200);
    expect((await response.json()).image).toMatchObject({
      sourceName: "Sports Stuff Hub", cardId: "photo-ssh-6471064f180d8c1e2ab5832f",
    });
    expect(searchActiveEbayListings).not.toHaveBeenCalled();
    const card = { playerName: "Arthur Kaluma", ...fields, year: 2022 };
    expect(findReviewedImage({ ...card, setName: "Leaf " + fields.set })).not.toBeNull();
    expect(findReviewedImage({ ...card, setName: "Topps " + fields.set })).toBeNull();
    expect(findReviewedImage({ ...card, cardNumber: "5" })).toBeNull();
  });

  it("uses bilingual identities and strict card numbers before any outgoing request", async () => {
    const source = external([]);
    expect(resolveCardPlayer("SGA")).toBe("Shai Gilgeous-Alexander");
    expect(resolveCardPlayer("Luka Doncic")).toBe("Luka Dončić");
    const response = await query("艾尔·霍福德", {
      year: "2006",
      number: "#103",
      set: "Finest",
      grade: "PSA 10",
      parallel: "Refractor",
    });
    expect(response.status).toBe(200);
    expect((await response.json()).image).toMatchObject({
      cardId: "photo-" + fixture.sourceId,
      sourceUrl: fixture.sourceUrl,
      matchType: "reviewed-catalogue",
      url: fixture.imageUrl,
    });
    expect(
      findReviewedImage({ playerName: "Al Horford", cardNumber: "10" }),
    ).toBeNull();
    expect(
      findReviewedImage({ playerName: "Al Horford", grade: 9 }),
    ).toBeNull();
    expect(
      findReviewedImage({
        playerName: "Al Horford",
        parallel: "Green Refractor",
      }),
    ).toBeNull();
    expect(ebay).not.toHaveBeenCalled();
    expect(source).not.toHaveBeenCalled();
  });
  it("rejects unknown names and invalid parameters without external requests", async () => {
    const source = external([]);
    expect((await query("Horfor")).status).toBe(404);
    expect((await query("")).status).toBe(400);
    expect((await query("Al Horford", { year: "bad" })).status).toBe(400);
    expect((await query("Al Horford", { cardNumber: "#" })).status).toBe(400);
    expect(
      (await query("Al Horford", { grade: "PSA 9", gradingCompany: "BGS" }))
        .status,
    ).toBe(400);
    expect(ebay).not.toHaveBeenCalled();
    expect(source).not.toHaveBeenCalled();
  });
  it("checks the whole series and brand, not a common token", () => {
    const source = { setName: "Panini Donruss Optic", year: 2017 };
    const playerName = "Lauri Markkanen";
    expect(
      matchesCardFields(
        { playerName, setName: "Donruss Optic Basketball" },
        source,
      ),
    ).toBe(true);
    expect(
      matchesCardFields({ playerName, setName: "Panini Prizm" }, source),
    ).toBe(false);
    expect(
      matchesCardFields({ playerName, setName: "Topps Donruss Optic" }, source),
    ).toBe(false);
    expect(matchesCardFields({ playerName, setName: "Donruss" }, source)).toBe(
      false,
    );
    expect(matchesCardFields({ playerName, year: 2018 }, source)).toBe(false);
  });
  it("treats a listing as an unreviewed candidate only and rejects conflicting printed identities", async () => {
    const fetcher = external([]);
    expect(matchesListing(request, listing)).toBe(true);
    for (const name of [
      "Al Horford Jr.",
      "Al Horfordson",
      "Al Horford lot",
      "Al Horford reprint",
      "Another player",
      "Al Horford #17",
    ]) {
      expect(
        matchesListing(request, {
          ...listing,
          title: listing.title.replace("Al Horford", name),
        }),
      ).toBe(false);
    }
    expect(matchesListing({ ...request, cardNumber: "12" }, listing)).toBe(
      false,
    );
    expect(matchesListing({ ...request, grade: 10 }, listing)).toBe(false);
    expect(
      matchesListing(request, {
        ...listing,
        imageUrl: "http://example.test/card",
      }),
    ).toBe(false);
    ebay.mockResolvedValue([listing]);
    const res = await query("Al Horford", { year: "2007", cardNumber: "121" });
    expect((await res.json()).image.matchType).toBe("listing-candidate");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("falls through an unrelated result and uses strict provider fields without copying price data", async () => {
    ebay.mockResolvedValue([
      { ...listing, title: "2007 Topps Finest Different Player #121" },
    ]);
    const fetcher = external([
      null,
      { ...candidate, player: "Al Horford Jr." },
      { ...candidate, set: "Topps Chrome" },
      { ...candidate, cardNumber: "12" },
      { ...candidate, sport: "baseball" },
      { ...candidate, grade: "PSA 10" },
      { ...candidate, imageUrl: "https://example.test/x.jpg" },
      candidate,
    ]);
    const res = await query("Al Horford", {
      year: "2007",
      cardNumber: "121",
      set: "Finest",
      grade: "PSA 9",
    });
    const image = (await res.json()).image;
    expect(res.status).toBe(200);
    expect(image.title).toBe("2007 Finest Al Horford #121 PSA 9");
    expect(image.sourceUrl).toBe(
      "https://cardpricer.co/api/v1/cards/" + fixture.sourceId,
    );
    expect(image.matchType).toBe("catalogue-candidate");
    expect(image.metadata).not.toHaveProperty("price");
    expect(image.metadata).not.toHaveProperty("lastSold");
    expect(new URL(fetcher.mock.calls[0][0]).searchParams.get("player")).toBe(
      "Al Horford",
    );
  });
  it("distinguishes empty, untrusted and unavailable sources", async () => {
    ebay.mockResolvedValue([]);
    external([
      { ...candidate, imageUrl: candidate.imageUrl.replace("a11a", "abcd") },
    ]);
    expect((await query("Al Horford", { year: "2007" })).status).toBe(404);
    ebay.mockRejectedValue(new Error("unavailable"));
    external([]);
    expect((await query("Al Horford", { year: "2007" })).status).toBe(404);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("", { status: 429 })),
    );
    expect((await query("Al Horford", { year: "2007" })).status).toBe(502);
  });
});
