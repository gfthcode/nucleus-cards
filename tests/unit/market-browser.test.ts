import { describe, expect, it } from "vitest";
import {
  cards,
  publicPhotoCards,
  officialRosterRecords,
  demoPortfolio,
  getPlayer,
  getTeam,
} from "@/lib/demo-data";
import {
  browseCards,
  indexMarketRow,
  initialFilters,
  knownSale,
  marketHref,
  marketShareUrl,
  readMarketState,
  readSavedViews,
  cleanFilters,
  hasAuthenticPhoto,
  toMarketRow,
  type Filters,
} from "@/lib/market-browser";
import { portfolioItemValue } from "@/lib/market-math";
import { researchCard } from "@/lib/card-research-agent";
import { matchesPlayerHeadline } from "@/lib/providers/nba-news";
import sitemap from "@/app/sitemap";
import { publicUrl } from "@/lib/public-links";
import { displayPlayerName } from "@/i18n/display-names";
import { playerNamesZh } from "@/i18n/player-names-zh";

const rows = [...cards, ...publicPhotoCards].map((card) => {
  const player = getPlayer(card.playerId)!;
  return toMarketRow(
    card,
    player,
    player.currentTeamId ? getTeam(player.currentTeamId) : undefined,
  );
});
const index = rows.map(indexMarketRow);
const find = (filters: Partial<Filters>) =>
  browseCards(index, { ...initialFilters, ...filters });

describe("collector catalogue", () => {
  it("keeps every real photo separate from demo listings", () => {
    const actual = find({});
    expect(actual.length).toBe(publicPhotoCards.length);
    expect(actual.every(hasAuthenticPhoto)).toBe(true);
    expect(actual.some(knownSale)).toBe(false);
    expect(find({ scope: "demo" })).toHaveLength(cards.length);
    expect(find({ scope: "all" })).toHaveLength(rows.length);
    expect(find({ price: "under1k" })).toHaveLength(0);
    expect(find({ onlySales: true })).toHaveLength(0);
    expect(find({ scope: "all", sort: "price" })[0].demo).toBe(true);
    const first = actual[0];
    expect(
      hasAuthenticPhoto({
        ...first,
        image: { ...first.image!, cardId: "other" },
      }),
    ).toBe(false);
    expect(
      hasAuthenticPhoto({
        ...first,
        image: { ...first.image!, imageVerified: false },
      }),
    ).toBe(false);
  });
  it("keys Chinese labels by NBA id and preserves the original English identity", () => {
    for (const record of officialRosterRecords) {
      const person = getPlayer("nba-" + record.personId)!;
      expect(playerNamesZh[record.personId], record.name).toMatch(
        /\p{Script=Han}/u,
      );
      expect(displayPlayerName(person, "zh-CN")).toBe(
        playerNamesZh[record.personId],
      );
      expect(displayPlayerName(person, "en")).toBe(record.name);
    }
    expect(getPlayer("nba-1629029")?.displayNameZh).toBe("卢卡·东契奇");
    expect(getPlayer("nba-1630568")?.displayNameZh).toBe("卢卡·加尔扎");
  });
  it("searches bilingual names, aliases, accents, and exact card numbers", () => {
    for (const [q, name] of [
      ["文班亚马 #172", "Victor Wembanyama"],
      ["SGA #184", "Shai Gilgeous-Alexander"],
      ["luka doncic", "Luka Dončić"],
      ["卢卡·东契奇", "Luka Dončić"],
      ["唐西奇", "Luka Dončić"],
      ["#INS-15", "Ace Bailey"],
    ]) {
      expect(
        find({ query: q }).map((row) => row.player.name),
        q,
      ).toContain(name);
    }
    expect(
      find({ query: "#1721" }).some((row) => row.cardNumber === "172"),
    ).toBe(false);
    const first = find({})[0];
    expect(
      find({
        team: first.team!.abbreviation,
        year: String(first.releaseYear),
        source: first.photoEvidence!.sourceName,
      }),
    ).toContain(first);
    expect(find({ kind: "back" })).toHaveLength(
      publicPhotoCards.filter((card) => card.image?.backUrl).length,
    );
    expect(browseCards(index, initialFilters, new Set([first.id]))).toEqual([
      first,
    ]);
  });
  it("shares only the public market origin and supports each real photo id", () => {
    const path = "/market?q=SGA&team=OKC&compare=photo-aa_1%2C2";
    expect(
      marketShareUrl(
        path + "&stars=private&token=example#compare",
        "https://branch.example.org",
      ),
    ).toBe(publicUrl(path + "#compare"));
    const mirror = "https://nucleus-cards-gfthcode.netlify.app";
    expect(
      marketShareUrl(
        "https://example.org/account?compare=2,../#compare",
        mirror,
      ),
    ).toBe(mirror + "/market?compare=2");
    for (const { id } of publicPhotoCards) {
      const href = "/market?compare=" + encodeURIComponent(id);
      expect(marketShareUrl(href, mirror)).toBe(mirror + href);
    }
  });
  it("shares just the public filters and at most three distinct cards", () => {
    const filters = cleanFilters({
      query: "SGA #184 & RC",
      team: "OKC",
      scope: "all",
      sort: "grade",
      onlySales: true,
      stars: ["not-a-public-id"],
    });
    const href = marketHref({
      filters,
      view: "table",
      selected: ["one", "two", "three", "four"],
    });
    expect(href).not.toContain("not-a-public-id");
    expect(
      readMarketState(new URL(href, "https://example.org").searchParams),
    ).toEqual({ filters, view: "table", selected: ["one", "two", "three"] });
    expect(
      readMarketState(
        new URLSearchParams("sort=bad&scope=etc&view=list&compare=a,a,,b,c,d"),
      ),
    ).toEqual({
      filters: initialFilters,
      view: "gallery",
      selected: ["a", "b", "c"],
    });
    expect(
      marketHref({ filters: initialFilters, view: "gallery", selected: [] }),
    ).toBe("/market");
  });
  it("ignores malformed saved views and bounds browser state", () => {
    expect(readSavedViews("{")).toEqual([]);
    expect(readSavedViews('[null, {"id":"a"}]')).toEqual([]);
    const views = readSavedViews(
      JSON.stringify(
        Array.from({ length: 12 }, (_, n) => ({
          id: String(n),
          name: "Name",
          scope: "bad",
          query: "a".repeat(120),
        })),
      ),
    );
    expect(views.length).toBe(8);
    expect(views[0].query.length).toBe(100);
    expect(views[0].scope).toBe("photos");
  });
  it("exposes public cards and roster pages once without private pages", () => {
    const paths = sitemap().map((item) => new URL(item.url).pathname);
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths.filter((path) => path.startsWith("/cards/"))).toHaveLength(
      rows.length,
    );
    expect(
      paths.filter((path) => path.startsWith("/players/nba-")),
    ).toHaveLength(officialRosterRecords.length);
    expect(paths.filter((path) => path.startsWith("/teams/"))).toHaveLength(30);
    expect(
      paths.some((path) =>
        /^\/(portfolio|settings|login|api|admin|collections|watchlist)/.test(
          path,
        ),
      ),
    ).toBe(false);
  });
});

describe("evidence and missing prices", () => {
  it("never converts a missing comparable into a total loss", () => {
    for (const price of [undefined, 0, NaN, -1, Infinity]) {
      expect(portfolioItemValue(demoPortfolio[0], price)).toMatchObject({
        current: null,
        profit: null,
        profitRate: null,
      });
    }
    expect(portfolioItemValue(demoPortfolio[0], 100).current).toBe(
      100 * demoPortfolio[0].quantity,
    );
  });
  it("uses dated source evidence and records the absence of sales", () => {
    const card = find({})[0];
    const answer = researchCard(card.id, "最近有成交证据吗")!;
    expect(answer).toMatchObject({
      evidenceStrength: "limited",
      observation: "insufficient",
    });
    expect(answer.evidence[0].updatedAt).toBe(card.photoEvidence!.retrievedAt);
    expect(answer.evidence[1]).toMatchObject({
      sampleSize: 0,
      status: "limited",
    });
    expect(answer.toolTrace.every((tool) => tool.status === "read-only")).toBe(
      true,
    );
  });
  it("does not assign team headlines or shared surnames to unrelated players", () => {
    expect(
      matchesPlayerHeadline("Luka Dončić", "Luka Doncic leads the Lakers"),
    ).toBe(true);
    expect(
      matchesPlayerHeadline(
        "Jaren Jackson Jr.",
        "Michael Porter Jr. rejoins team",
      ),
    ).toBe(false);
    expect(
      matchesPlayerHeadline("Jalen Williams", "Jaylin Williams is back"),
    ).toBe(false);
  });
});
