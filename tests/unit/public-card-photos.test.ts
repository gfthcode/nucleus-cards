import { describe, expect, it } from "vitest";
import { GET as getCoverage } from "@/app/api/cards/photo-coverage/route";
import { getCardImage } from "@/lib/card-images";
import {
  cards,
  getCard,
  getCardSales,
  getPlayer,
  getPlayerCards,
  officialRosterRecords,
  players,
  publicPhotoCards,
} from "@/lib/demo-data";
import { getFeaturedCards } from "@/lib/featured-cards";
import { buildPublicPhotoCards, photoCatalogSnapshot } from "@/lib/public-card-catalog";

const PHOTO_HOSTS = new Set([
  "d1xpxki1g4htqu.cloudfront.net", "collectorcrypt-prod.s3.us-west-2.amazonaws.com",
  "voscmualbmrysptjnbhd.supabase.co", "arweave.net", "i2c.seadn.io", "img.phygitals.com",
  "hobbyscan-images-prod.s3.us-east-2.amazonaws.com", "pub-bbacd6c319574a3c9702e0c3a9f14382.r2.dev",
  "singlecards.eu", "tradenatics.com", "cdn.shopify.com", "cardora.gr", "sammelgeist.de",
  "www.cardsnation.cz", "www.cardempire.hu", "cdn.bigapplecollects.com",
  "hobbyhouselondon.com", "images.squarespace-cdn.com", "hoopshobby.com",
  "www.autogramy-sport.cz",
]);
const ARCHIVE_HOSTS = new Set([...PHOTO_HOSTS]);
const SOURCE_NAME_ALIASES: Record<string, string> = { "Alex Sarr": "Alexandre Sarr", "Vladislav Goldin": "Vlad Goldin" };

function normalizeName(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

describe("public card photograph catalogue", () => {
  it("retains independently decoded photos and unique source, card and player identities", () => {
    const records = photoCatalogSnapshot.records;
    expect(records.length).toBeGreaterThanOrEqual(510);
    const backs = records.filter((row) => row.backImageUrl);
    expect(backs.length).toBeGreaterThanOrEqual(257);
    expect(new Set(backs.map((row) => row.backImageUrl)).size).toBe(backs.length);
    const fronts = new Set(records.flatMap((row) => [row.imageUrl, row.fullImageUrl]));
    for (const row of backs) {
      if (row.sourceName !== "Grumpy Dad Cards") expect(fronts.has(row.backImageUrl!)).toBe(false);
    }
    const currentRosterIds = new Set(officialRosterRecords.map((player) => player.personId));
    const currentRecords = records.filter((record) => currentRosterIds.has(record.personId));
    expect(publicPhotoCards).toHaveLength(currentRecords.length);
    expect(new Set(records.map((record) => record.sourceId)).size).toBe(records.length);
    expect(new Set(records.map((record) => record.personId)).size).toBe(records.length);
    expect(new Set(publicPhotoCards.map((card) => card.id)).size).toBe(currentRecords.length);
    expect(new Set([...cards, ...publicPhotoCards].map((card) => card.id)).size).toBe(cards.length + currentRecords.length);

    for (const record of records) {
      // The importer records these dimensions only after sharp fully decodes the pixels.
      expect(record.width, record.sourceId).toBeGreaterThanOrEqual(200);
      expect(record.height, record.sourceId).toBeGreaterThanOrEqual(250);
      expect(Number.isFinite(Date.parse(record.checkedAt))).toBe(true);
      expect(Date.parse(record.checkedAt)).toBeLessThanOrEqual(Date.parse(photoCatalogSnapshot.fetchedAt));
      expect(record.cardNumber).toBeTruthy();
      expect(record.cardNumber).not.toMatch(/^#?NBA-/i);
      expect(record.year).toBeGreaterThan(1900);
      expect(record.year).toBeLessThanOrEqual(new Date(photoCatalogSnapshot.fetchedAt).getUTCFullYear());
      const player = officialRosterRecords.find((entry) => entry.personId === record.personId);
      if (player) expect(player.name, record.sourceId).toBe(record.playerName);
      const title = normalizeName(record.title);
      const sourceName = SOURCE_NAME_ALIASES[record.playerName] ?? record.playerName;
      const name = normalizeName(sourceName.replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/i, ""));
      expect(title, `${record.playerName}: ${record.title}`).toContain(name);
    }
  });

  it("only uses documented public source pages and approved HTTPS photo hosts", () => {
    for (const record of photoCatalogSnapshot.records) {
      const source = new URL(record.sourceUrl);
      expect(source.protocol).toBe("https:");
      if (record.sourceName === "CardPricer") {
        expect(source.hostname).toBe("cardpricer.co");
        expect(source.pathname).toBe("/api/v1/cards/" + record.sourceId);
        expect(new URL(record.imageUrl).pathname).toMatch(/^\/storage\/v1\/object\/public\/vault-card-images\//);
        expect(record.imageUrl.endsWith("/" + record.sourceId + ".webp")).toBe(true);
      } else if (record.sourceName === "Phygitals") {
        expect(source.hostname).toBe("api.phygitals.com");
        expect(source.pathname).toMatch(/^\/api\/vm\/chase\/[a-z0-9-]+$/);
        expect(new URL(record.imageUrl).hostname).toBe("img.phygitals.com");
      } else if (record.sourceName === "HobbyScan") {
        expect(source.hostname).toBe("www.hobbyscan.com");
        expect(source.pathname).toMatch(/^\/card\/\d+$/);
        expect(new URL(record.imageUrl).hostname).toBe("hobbyscan-images-prod.s3.us-east-2.amazonaws.com");
      } else if (record.sourceName === "Grumpy Dad Cards") {
        expect(source.hostname).toBe("grumpydadcards.com");
        expect(record.id).toMatch(/^gdc-\d+$/);
        expect(record.backImageUrl).toBe(record.imageUrl);
        expect(new URL(record.imageUrl).hostname).toBe("pub-bbacd6c319574a3c9702e0c3a9f14382.r2.dev");
      } else if (record.sourceName === "Tradenatics") {
        expect(source.hostname).toBe("tradenatics.com");
        expect(record.sourceId).toBe("tn-9910");
        expect(record.cardNumber).toBe("TNS-HI");
        expect(new URL(record.imageUrl).hostname).toBe(source.hostname);
        expect(record.backImageUrl).not.toBe(record.imageUrl);
      } else if (record.sourceName === "Aloha Card Shop") {
        expect(source.hostname).toBe("www.alohacardshop.com");
        expect(record.imageUrl).toMatch(/^https:\/\/cdn\.shopify\.com\/s\/files\/1\/0570\/4820\/3439\/files\/\d+-front\.jpg$/);
        expect(record.backImageUrl).toBe(record.imageUrl.replace("-front.jpg", "-back.jpg"));
      } else if (record.sourceName === "Taliko") {
        expect(source.hostname).toBe("taliko.de");
        expect(record.imageUrl).toMatch(/^https:\/\/cdn\.shopify\.com\/s\/files\/1\/0978\/9856\/1868\/files\/AA\d{2}-\d{3}-rgl-F\.png$/);
        expect(record.backImageUrl).toBe(record.imageUrl.replace("-F.png", "-B.png"));
      } else if (record.sourceName === "Sammelgeist") {
        expect(source.hostname).toBe("sammelgeist.de");
        expect(source.pathname.split("/").at(-1)?.toLowerCase()).toBe(record.sourceId);
        expect(record.imageUrl).toMatch(/-front_\d+x800\.jpg$/);
        expect(record.backImageUrl).toMatch(/-back_\d+x800\.jpg$/);
      } else if (record.sourceName === "Cardora") {
        expect(source.hostname).toBe("cardora.gr");
        expect(new URL(record.imageUrl).hostname).toBe(source.hostname);
        expect(record.backImageUrl).toBeTruthy();
        expect(record.backImageUrl).not.toBe(record.imageUrl);
      } else if (record.sourceName === "Hobby House London") {
        expect(source.hostname).toBe("hobbyhouselondon.com");
        expect(source.pathname.endsWith("-" + record.sourceId.slice(4))).toBe(true);
        for (const url of [record.imageUrl, record.backImageUrl]) {
          expect(url).toMatch(/^https:\/\/hobbyhouselondon\.com\/uploads\/[0-9a-f]{20}\.jpg$/);
        }
      } else if (record.sourceName === "Card Hunter Collectibles") {
        expect(source.hostname).toBe("cardhuntercollect.com");
        const sku = record.sourceId.slice(4);
        expect(record.imageUrl.endsWith("/" + sku + "_0.jpg")).toBe(true);
        expect(record.backImageUrl?.endsWith("/" + sku + "_1.jpg")).toBe(true);
      } else if (record.sourceName === "Sportovní archiv Zálesí") {
        expect(record.sourceUrl).toBe("https://www.autogramy-sport.cz/cz-nba/");
        expect(record.imageUrl).toBe("https://www.autogramy-sport.cz/A1%20-%20Sport/e%20-%20Cz%20NBA/4a%20Krejci.jpg");
        expect(record.backImageUrl).toBeNull();
      } else if (record.sourceName === "Sports Stuff Hub") {
        expect(source.hostname).toBe("www.sportsstuffhub.com");
        expect(record.sourceId).toBe("ssh-6471064f180d8c1e2ab5832f");
        expect(record.imageUrl).toContain("1685128812202-G8GNFX2QFR5JQ4S656RJ/Arthur+Kaluma");
        expect(record.backImageUrl).toContain("1685128815922-WQ8JSQTD1BJAJOXBVKFF/Arthur+Kaluma");
      } else if (record.sourceName === "MK Cards") {
        expect(source.hostname).toBe("mkkards.com");
        expect(record.sourceId).toBe("mk-10256654303396");
        expect(record.imageUrl).toContain("/0591/5364/5732/files/front-2025-06-14T121446.024.jpg");
        expect(record.backImageUrl).toContain("/0591/5364/5732/files/back-2025-06-14T121443.088.jpg");
      } else if (record.sourceName === "Hoops Hobby") {
        expect(record.sourceUrl).toBe("https://hoopshobby.com/2024/07/28/pacers-autographs-by-the-letter-j-part-1/");
        expect(record.imageUrl).toBe("https://hoopshobby.com/wp-content/uploads/2024/07/quenton_jackson_01.jpg");
        expect(record.backImageUrl).toBeNull();
      } else if (record.sourceName === "Big Apple Collects") {
        expect(source.hostname).toBe("www.bigapplecollects.com");
        const stem = "https://cdn.bigapplecollects.com" + source.pathname.replace(/^\/nba/, "");
        expect(record.imageUrl).toBe(stem + "-front.webp");
        expect(record.backImageUrl).toBe(stem + "-back.webp");
      } else if (record.sourceName === "Cardsnation.cz" || record.sourceName === "CardEmpire") {
        expect(source.hostname).toBe(record.sourceName === "Cardsnation.cz" ? "www.cardsnation.cz" : "www.cardempire.hu");
        const sku = record.sourceId.split("-")[1];
        expect(record.imageUrl).toContain(source.origin + "/user/shop/big/" + sku + "_");
        expect(record.backImageUrl).toContain(source.origin + "/user/shop/big/" + sku + "-1_");
      } else if (record.sourceName === "Singlecards.eu") {
        expect(source.hostname).toBe("singlecards.eu");
        expect(record.id).toMatch(/^sce-\d+$/);
        expect(new URL(record.imageUrl).hostname).toBe(source.hostname);
        expect(record.imageUrl.split("/").at(-1)).toBe(source.pathname.split("/").at(-2) + "-front.jpg");
      } else {
        expect(source.hostname).toBe("collectorcrypt.com");
        expect(source.pathname).toMatch(/^\/assets\/solana\/[1-9A-HJ-NP-Za-km-z]+$/);
      }
      expect(PHOTO_HOSTS.has(new URL(record.imageUrl).hostname)).toBe(true);
      for (const value of [record.imageUrl, record.fullImageUrl, record.backImageUrl].filter((url): url is string => Boolean(url))) {
        const url = new URL(value);
        expect(url.protocol).toBe("https:");
        expect(ARCHIVE_HOSTS.has(url.hostname), value).toBe(true);
        expect(url.username).toBe("");
        expect(url.password).toBe("");
      }
    }
  });

  it("preserves each source identity without inventing prices, insured values or historical printed teams", () => {
    for (const card of publicPhotoCards) {
      const record = photoCatalogSnapshot.records.find((item) => item.sourceId === card.photoEvidence?.sourceId)!;
      expect(record).toBeDefined();
      expect(card).toBeDefined();
      expect(card.demo).toBe(false);
      expect(card.playerId).toBe(`nba-${record.personId}`);
      expect(card.releaseYear).toBe(record.year);
      expect(card.productLine).toBe(record.set);
      expect(card.cardNumber).toBe(record.cardNumber);
      expect(card.parallel).toBe(record.parallel || "Unspecified");
      if (record.parallel === "Base" && !card.autograph) expect(card.type).toBe("Base");
      expect(card.printedTeamId).toBeUndefined();
      for (const key of ["latestSaleCny", "latestListingCny", "insuredValue", "insured_value", "sourcePrice", "price", "purchasePrice", "change30d", "change90d", "change1y"]) {
        expect(card).not.toHaveProperty(key);
        expect(record).not.toHaveProperty(key);
      }
      expect(card.sales30d).toBe(0);
      expect(card.listingsCount).toBe(0);
      expect(getCardSales(card.id)).toEqual([]);
      expect(card.photoEvidence).toMatchObject({ sourceId: record.sourceId, sourceUrl: record.sourceUrl, title: record.title, retrievedAt: record.checkedAt });
      const image = getCardImage(card);
      expect(image.cardId).toBe(card.id);
      expect(image.frontUrl).toBe(record.imageUrl);
      expect(image.sourceUrl).toBe(record.sourceUrl);
      expect(image.imageVerified).toBe(true);
      expect(image.matchConfidence).toBe(100);
      expect(image.gradingCompany).toBe(card.gradingCompany);
      expect(image.grade).toBe(card.grade);
      if (record.gradingCompany) expect(card.condition, record.title).toBe("graded");
      expect(image.isSlabbed).toBe(card.condition === "graded");
    }
    expect(buildPublicPhotoCards([])).toEqual([]);
  });

  it("recognizes Leaf for the Kaluma autograph and earlier catalogue entries", () => {
    const leaf = publicPhotoCards.filter((c) => c.brand === "Leaf");
    expect(leaf.map((c) => c.photoEvidence?.sourceId)).toEqual(expect.arrayContaining([
      "ssh-6471064f180d8c1e2ab5832f", "hobbyscan-960122", "hobbyscan-877732", "hobbyscan-98882",
    ]));
    expect(leaf.find((c) => c.playerId === "nba-1641751")).toMatchObject({
      autograph: true, type: "Auto", condition: "raw", cardNumber: "IP-AK1", parallel: "White",
    });
  });

  it("preserves prefix-numbered grades and authenticated slabs", () => {
    for (const record of photoCatalogSnapshot.records) {
      const leadingGrade = Number(record.grade?.split(/[\s-]/)[0]);
      const authenticated = record.grade?.toLowerCase() === "auth";
      if (!authenticated && (!Number.isFinite(leadingGrade) || leadingGrade <= 0 || leadingGrade > 10)) continue;
      const card = getCard(`photo-${record.sourceId}`);
      // A roster update can remove a source-catalogue player from the active directory.
      if (!card) continue;
      expect(card.grade, record.title).toBe(authenticated ? undefined : leadingGrade);
      expect(card.condition, record.title).toBe("graded");
      expect(getCardImage(card).isSlabbed, record.title).toBe(true);
    }
  });

  it("resolves photo detail and player card routes through the shared lookups", () => {
    for (const card of publicPhotoCards) {
      expect(getCard(card.id)).toBe(card);
      expect(getPlayer(card.playerId)).toBeDefined();
    }
    for (const card of [publicPhotoCards[0], publicPhotoCards[Math.floor(publicPhotoCards.length / 2)], publicPhotoCards.at(-1)!]) {
      expect(getPlayerCards(card.playerId)).toContain(card);
    }
    for (const player of players) {
      const match = publicPhotoCards.find((card) => getPlayer(card.playerId)?.name === player.name);
      if (match) expect(getPlayerCards(player.id)).toContain(match);
    }
    expect(getCard("photo-missing-source-record")).toBeUndefined();
  });

  it("uses real source-linked photos for every homepage featured card", () => {
    const featured = getFeaturedCards();
    expect(featured.length).toBeGreaterThanOrEqual(3);
    expect(new Set(featured.map((row) => row.player.id)).size).toBe(featured.length);
    for (const row of featured) {
      expect(row.card.demo).toBe(false);
      expect(row.card.photoEvidence).toBeDefined();
      expect(row.image.imageVerified).toBe(true);
      expect(row.image.cardId).toBe(row.card.id);
      expect(row.image.sourceUrl).toBe(row.card.photoEvidence?.sourceUrl);
      expect(row.image.frontUrl).toMatch(/^https:\/\//);
      expect(getCard(row.card.id)).toBe(row.card);
      expect(row.card.playerId).toBe(row.player.id);
    }
  });

  it("reconciles the coverage endpoint with the full NBA directory and missing-player list", async () => {
    const response = getCoverage();
    expect(response.status).toBe(200);
    const coverage = await response.json();
    const found = new Set(publicPhotoCards.map((card) => card.playerId));
    expect(coverage.photos).toBe(publicPhotoCards.length);
    expect(coverage.playersWithPhotos).toBe(found.size);
    expect(coverage.roster.players).toBe(officialRosterRecords.length);
    expect(coverage.roster.teams).toBe(new Set(officialRosterRecords.map((player) => player.teamAbbreviation).filter(Boolean)).size);
    expect(coverage.playersWithPhotos + coverage.missingPlayers.length).toBe(officialRosterRecords.length);
    expect(coverage.generatedImagesCountedAsPhotos).toBe(0);
    expect(coverage.photosBySource.CardPricer).toBeGreaterThanOrEqual(10);
    expect(coverage.sourceDocs).toHaveLength(Object.keys(coverage.photosBySource).length);
    expect(coverage.photosBySource["Cardsnation.cz"]).toBeGreaterThanOrEqual(1);
    expect(coverage.photosBySource.CardEmpire).toBeGreaterThanOrEqual(1);
    expect(coverage.photosBySource["Aloha Card Shop"]).toBeGreaterThanOrEqual(1);
    expect(coverage.photosBySource.Sammelgeist).toBeGreaterThanOrEqual(6);
    expect(coverage.photosBySource.Taliko).toBeGreaterThanOrEqual(2);
    expect(coverage.photosBySource.Cardora).toBeGreaterThanOrEqual(1);
    expect(coverage.photosBySource["Grumpy Dad Cards"]).toBeGreaterThanOrEqual(20);
    expect(coverage.photosBySource["Singlecards.eu"]).toBeGreaterThanOrEqual(16);
    expect(Object.values<number>(coverage.photosBySource).reduce((a,b)=>a+b,0)).toBe(coverage.photos);
    expect(coverage.backPhotos).toBe(publicPhotoCards.filter(card=>card.image?.backUrl).length);
    expect(coverage.missingPlayers.map((player: { personId: string }) => player.personId).sort()).toEqual(
      officialRosterRecords.filter((player) => !found.has(`nba-${player.personId}`)).map((player) => player.personId).sort(),
    );
  });
});
