import { describe, expect, it } from "vitest";
import leads from "@/data/card-photo-leads.json";
import { GET as getCoverage } from "@/app/api/cards/photo-coverage/route";
import {
  checklistUrl,
  getCardReferences,
  getPhotoLead,
  photoLeadIndex,
} from "@/lib/card-photo-leads";
import { getPlayer, getPlayerCards, getTeam } from "@/lib/demo-data";
import {
  findMissingPlayers,
  initialFilters,
  playerLeadHref,
  type Filters,
} from "@/lib/market-browser";

const entries = leads.map((lead) => {
  const id = "nba-" + lead.personId;
  const player = getPlayer(id)!;
  return {
    id,
    name: player.name,
    displayNameZh: player.displayNameZh,
    team: getTeam(player.currentTeamId!)!.abbreviation,
    ...photoLeadIndex(id, player.name),
  };
});
const find = (query: string, extra: Partial<Filters> = {}) =>
  findMissingPlayers(entries, { ...initialFilters, query, ...extra }).map(
    (player) => player.name,
  );

describe("player checklist references", () => {
  it("links each lead to a unique unphotographed NBA identity", () => {
    expect(new Set(entries.map((p) => p.id)).size).toBe(leads.length);
    entries.forEach(({ id, name }, i) => {
      expect(getPhotoLead(id, name)).toEqual(leads[i]);
      expect(getPhotoLead(id, "different name")).toBeUndefined();
      expect(getPhotoLead("different ID", name)).toBeUndefined();
      expect(getPlayerCards(id)).toHaveLength(0);
    });
  });

  it("keeps sources external and separate from photo and sale data", () => {
    for (const lead of leads) {
      expect(lead.number).toMatch(/^[A-Z0-9-]+$/);
      expect(lead.sourceUrl).toMatch(
        /^https:\/\/(www\.(cardchecklisthq|tcdb|ebay|fanaticscollect|mercari|sportscardspro)\.com|verdict\.cards|college\.paniniamerica\.net|upperdeck\.com)\//,
      );
      if (lead.trackerUrl)
        expect(lead.trackerUrl).toMatch(
          /^https:\/\/www\.breakinganalytics\.com\/has-it-been-pulled\/nba-debut-patch\//,
        );
      if (lead.postUrl) {
        expect(lead.trackerUrl).toBeTruthy();
        expect(lead.postUrl).toMatch(
          /^https:\/\/www\.instagram\.com\/p\/[\w-]+\/$/,
        );
      }
      expect(lead).not.toHaveProperty("imageUrl");
      expect(lead).not.toHaveProperty("latestSaleCny");
    }
  });

  it("preserves shared checklist numbers without matching longer ones", () => {
    for (const query of ["#DPA-CJ", "dpa-cj", "＃ＤＰＡ－ＣＪ"])
      expect(find(query)).toEqual(["Chaney Johnson", "Curtis Jones"]);
    expect(find("Chaney #DPA-CJ")).toEqual(["Chaney Johnson"]);
    expect(find("#DPA-CJ", { team: "CLE" })).toEqual(["Curtis Jones"]);
    expect(find("#DPA-CJH")).toEqual(["CJ Huntley"]);
    expect(find("#DPA-CJ2")).toEqual([]);
    expect(find("chris manon")).toEqual(["Chris Mañon"]);
    expect(find("钱尼约翰逊")).toEqual(["Chaney Johnson"]);
  });

  it("never suggests a lead for an empty, demo, grade or sales search", () => {
    expect(find("")).toEqual([]);
    expect(find("#")).toEqual([]);
    expect(find("Chaney", { scope: "demo" })).toEqual([]);
    expect(find("Chaney", { onlySales: true })).toEqual([]);
    expect(find("Chaney", { kind: "gem" })).toEqual([]);
    expect(find("Chaney", { price: "under1k" })).toEqual([]);
    expect(find("Chaney", { source: "Collector Crypt" })).toEqual([]);
    expect(find("Chaney", { team: "DEN" })).toEqual([]);
  });

  it("links only reviewed checklist pages to the corresponding card", () => {
    for (const { id, name, hasChecklist } of entries) {
      const refs = getCardReferences(id, name);
      expect(getCardReferences(id, "another player")).toEqual([]);
      expect(new Set(refs.map((r) => r.number)).size).toBe(refs.length);
      expect(refs.some((r) => !!r.issuerUrl)).toBe(hasChecklist);
      for (const ref of refs) {
        expect(ref.number).toMatch(/^[A-Z0-9-]+$/);
        expect(ref.sourceUrl || ref.issuerUrl).toBeTruthy();
        if (ref.page !== undefined) {
          expect(ref.issuerUrl).toMatch(
            /^https:\/\/cdn\.shopify\.com\/s\/files\/1\/[\d/]+files\/[\w.-]+\.pdf\?v=\d+#page=\d+$/,
          );
          expect(ref.issuerUrl).toContain("#page=" + ref.page);
        }
        expect(getCardReferences(id, name, ref.number)[0]).toEqual(ref);
        expect(ref).not.toHaveProperty("imageUrl");
        expect(ref).not.toHaveProperty("latestSaleCny");
      }
    }
    for (const page of [0, -1, 3.5, 29, NaN]) {
      expect(checklistUrl({ sheet: "debut25", page })).toBeUndefined();
    }
    for (const sheet of ["constructor", "https://example.org/", "unknown"]) {
      expect(checklistUrl({ sheet, page: 1 })).toBeUndefined();
    }
    expect(getCardReferences("nba-1642938", "Curtis Jones")[0].page).toBe(25);
    expect(getCardReferences("nba-1643052", "Chaney Johnson")[0].page).toBe(26);
  });

  it("returns one result per player with the matching version and team", () => {
    expect(find("Meechie")).toEqual(["Meechie Johnson"]);
    expect(find("#59")).toEqual(["Alex Morales", "Elijah Harkless"]);
    expect(find("＃ＢＶ－３１")).toEqual(["Cormac Ryan"]);
    expect(find("Cormac #BV-31 #DPA-CR")).toEqual([]);
    expect(find("Meechie #CVA-MJ")).toEqual(["Meechie Johnson"]);
    expect(find("#BV-31", { onlySales: true })).toEqual([]);
    const [hit] = findMissingPlayers(entries, {
      ...initialFilters,
      query: "Ryan #BV-31",
    });
    expect(hit).toMatchObject({
      number: "BV-31",
      cardTeam: "Oklahoma City Blue",
    });
    expect(playerLeadHref(hit)).toBe("/players/nba-1642504?lead=BV-31");
    const refs = getCardReferences(hit.id, hit.name, hit.selectedNumber);
    expect(refs[0].sourceUrl).toBeUndefined();
    expect(refs[0].issuerUrl).toMatch(/#page=3$/);
    expect(refs[1].number).toBe("127");
    expect(getCardReferences(hit.id, hit.name, "unknown")[0]).toEqual(refs[1]);
    expect(getCardReferences(hit.id, hit.name, "DPA-CR")[0]).toMatchObject({
      cardTeam: "Milwaukee Bucks",
      page: 27,
    });
  });

  it("keeps research totals exclusive to the missing list", async () => {
    const payload = await getCoverage().json();
    expect(payload.research.playersWithLeads).toBe(entries.length);
    expect(payload.research.playersWithIssuerChecklist).toBe(
      entries.filter((e) => e.hasChecklist).length,
    );
    expect(payload.research.references).toBe(
      entries.reduce((n, e) => n + 1 + (e.alternatives?.length ?? 0), 0),
    );
    for (const p of payload.missingPlayers) {
      expect(p.references).toEqual(
        getCardReferences("nba-" + p.personId, p.name),
      );
    }
    expect(payload.photos + payload.missingPlayers.length).toBe(
      payload.roster.players,
    );
  });
});
