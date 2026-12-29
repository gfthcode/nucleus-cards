import { describe, expect, it } from "vitest";
import leads from "@/data/card-photo-leads.json";
import { getPhotoLead } from "@/lib/card-photo-leads";
import { getPlayer, getPlayerCards, getTeam } from "@/lib/demo-data";
import {
  findMissingPlayers,
  initialFilters,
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
    number: lead.number,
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
});
