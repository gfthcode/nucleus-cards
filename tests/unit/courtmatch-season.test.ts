import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { buildCourtMatchSeason } from "../../scripts/import-courtmatch-season.mjs";
import current from "@/data/courtmatch-season.json";
import { getPlayer, publicPhotoCards } from "@/lib/demo-data";
import { getCourtMatchPlayerContext as lookup } from "@/lib/courtmatch-context";
import { pairMatchupLink } from "@/lib/courtmatch-links";
import { DeterministicDemoAI } from "@/lib/ai-analysis";
import { researchCard } from "@/lib/card-research-agent";

const season = "2026-27";
const date = "2026-12-02T00:00:00Z";
const row = (a: number, b: number, tenths: number, points: number) => [
  a,
  b,
  1,
  tenths,
  points,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  98,
  0,
];
function fixture({ duplicate = false, zero = false } = {}) {
  const file = {
    version: 1,
    season,
    type: "regular",
    sourceUpdatedAt: date,
    fields: [
      "offense",
      "defense",
      "games",
      "possTenths",
      "points",
      "assists",
      "turnovers",
      "blocks",
      "fgm",
      "fga",
      "fg3m",
      "fg3a",
      "ftm",
      "fta",
      "timeTenths",
      "teamPoints",
      "shootingFouls",
    ],
    players: [
      [
        1,
        "Player A",
        [
          [4, 1],
          [5, 2],
        ],
      ],
      [2, "Player B", [[4, 2]]],
      [3, "Player C", [[5, 1]]],
    ],
    rows: [row(1, 2, zero ? 0 : 10, 1), row(1, duplicate ? 2 : 3, 90, 4)],
    zeroPossessionEvents: [row(2, 1, 0, 10)],
  };
  const raw = Buffer.from(JSON.stringify(file));
  const manifest = {
    isDemo: false,
    league: "NBA",
    matchupSeasonsSource: "NBA Stats via SportsDataverse",
    playerStatsFileRecordCount: 1,
    matchupSeasons: [
      {
        season,
        type: "regular",
        file: "tracking-2027-regular.json.gz",
        sha256: createHash("sha256").update(raw).digest("hex"),
        sourceUpdatedAt: date,
        playerCount: 3,
        recordCount: 2,
        excludedZeroPossessions: 1,
        sourceRecordCount: 3,
      },
    ],
    seasonDataSources: {
      [season]: {
        provider: "PBPStats",
        updatedAt: date,
        teamRows: 2,
        playerRows: 1,
        seasonType: "regular",
      },
    },
  };
  return {
    revision: "a".repeat(40),
    season,
    manifest,
    compressed: gzipSync(raw),
    teams: [
      { id: "4", abbreviation: "OKC" },
      { id: "5", abbreviation: "SAS" },
    ],
    stats: [
      {
        season,
        seasonType: "regular",
        playerId: "1",
        playerName: "Player A",
        teamId: "4",
        teamAbbreviation: "OKC",
        gamesPlayed: 2,
        minutesPerGame: 32,
        pointsTotal: 33,
        pointsPerGame: 16.5,
        assistsTotal: 5,
        assistsPerGame: 2.5,
        reboundsTotal: 4,
        reboundsPerGame: 2,
        updatedAt: date,
      },
    ],
  };
}
describe("CourtMatch snapshot integrity", () => {
  it("aggregates player points and integer tenths, excluding zero-possession events", () => {
    const snapshot = buildCourtMatchSeason(fixture());
    expect(snapshot.players[0]).toMatchObject({
      playerId: "1",
      teamAbbreviation: "OKC / SAS",
      offenseMatchupPossessions: 10,
      offenseOpponentCount: 2,
      offensePointsPer100MatchupPossessions: 50,
      defensePointsAllowedPer100MatchupPossessions: null,
      boxScore: {
        teamAbbreviation: "OKC",
        gamesPlayed: 2,
        pointsPerGame: 16.5,
      },
    });
    expect(snapshot.players[1]).not.toHaveProperty("boxScore");
  });
  it("rejects broken datasets, duplicate pairs, incorrect names and invalid averages", () => {
    const invalid = fixture();
    invalid.manifest.matchupSeasons[0].sha256 = "bad";
    expect(() => buildCourtMatchSeason(invalid)).toThrow(/SHA-256/);
    expect(() => buildCourtMatchSeason(fixture({ duplicate: true }))).toThrow(
      /Duplicate/,
    );
    expect(() => buildCourtMatchSeason(fixture({ zero: true }))).toThrow(
      /denominator/,
    );
    const mismatch = fixture();
    mismatch.stats[0].playerName = "Player B";
    expect(() => buildCourtMatchSeason(mismatch)).toThrow(/name/);
    const perGame = fixture();
    perGame.stats[0].pointsTotal = 89;
    expect(() => buildCourtMatchSeason(perGame)).toThrow(/per-game/);
    const demo = fixture();
    demo.manifest.isDemo = true;
    expect(() => buildCourtMatchSeason(demo)).toThrow();
  });
  it("matches both ID and name and keeps archive, current and absent cases distinct", () => {
    expect(lookup("Victor Wembanyama", "nba-1628983")).toBeUndefined();
    expect(lookup("Victor Wembanyama", "nba-99999999")).toBeUndefined();
    expect(lookup("Labaron Philon", "nba-1642889")?.playerId).toBe("1642889");
    expect(lookup("Hansen Yang", "nba-1642905")?.name).toBe("Yang Hansen");
    expect(lookup("Dereck Lively II", "nba-1641726")).toMatchObject({
      season: "2025-26",
      status: "stale",
    });
    expect(lookup("Keon Johnson", "nba-1630553")).toBeUndefined();
    const trackingOnly = lookup("Jalen Wilson", "nba-1630592");
    expect(trackingOnly?.season).toBe("2026-27");
    expect(trackingOnly?.boxScore).toBeUndefined();
    expect(trackingOnly?.offensePointsPer100MatchupPossessions).toBe(0);
  });
  it("audits real catalogue coverage rather than counting unrelated players", () => {
    expect(current).toMatchObject({
      playerCount: 499,
      matchupRecordCount: 61501,
      excludedZeroPossessions: 851,
      standardPlayerStatsCount: 491,
    });
    const contexts = publicPhotoCards.map((c) =>
      lookup(getPlayer(c.playerId)!.name, c.playerId),
    );
    expect(contexts.filter((c) => c?.status === "snapshot")).toHaveLength(447);
    expect(contexts.filter((c) => c?.boxScore)).toHaveLength(444);
    expect(lookup("Vít Krejčí", "nba-1630249")?.status).toBe("snapshot");
    expect(contexts.filter((c) => c?.status === "stale")).toHaveLength(34);
    expect(lookup("Henri Veesaar", "nba-1643539")).toBeUndefined();
    expect(lookup("Tamar Bates", "nba-1642926")).toBeUndefined();
    expect(lookup("Arthur Kaluma", "nba-1641751")).toBeUndefined();
    expect(contexts.filter((c) => !c)).toHaveLength(29);
  });
  it("keeps dated, independently computed performance separate from price evidence", async () => {
    const card = publicPhotoCards.find((c) => c.playerId === "nba-1641705")!;
    const player = getPlayer(card.playerId)!;
    const context = lookup(player.name, player.id)!;
    expect(context.offensePointsPer100MatchupPossessions).toBeCloseTo(
      (797 * 1000) / 15454,
      1,
    );
    expect(context.defensePointsAllowedPer100MatchupPossessions).toBeCloseTo(
      (399 * 1000) / 15085,
      1,
    );
    expect(context).toMatchObject({
      offenseMatchupPossessions: 1545.4,
      offenseOpponentCount: 189,
      boxScore: { gamesPlayed: 22, pointsPerGame: 31.4 },
    });
    const engine = new DeterministicDemoAI();
    const plain = await engine.analyze(card, player, "7-30d");
    const withStats = await engine.analyze(
      card,
      player,
      "7-30d",
      null,
      context,
    );
    expect(withStats.marketEvidence).toEqual(plain.marketEvidence);
    expect(withStats.observedPriceChangePct).toBeNull();
    expect(
      withStats.evidence.find((e) => e.source.includes("PBPStats"))?.updatedAt,
    ).toContain("2026-12-08");
    const result = researchCard(card.id, "这名球员的场均和对位表现如何？", {
      collectionQuantity: 47,
      positionQuantity: 28,
    })!;
    expect(result.answer).toContain("31.4 分");
    expect(result.answer).toContain("2026-12-18");
    expect(result.answer).not.toContain("私有收藏");
    expect(result.toolTrace.some((t) => t.name === "collection_match")).toBe(
      false,
    );
    expect(
      result.evidence.find((e) => e.label === "赛季场均")?.sampleSize,
    ).toBe(22);
    expect(
      researchCard("photo-2026071658C204555", "场均如何？")?.answer,
    ).toContain("没有对应的场均");
    expect(
      researchCard("photo-2023071341C679", "Season performance?")?.answer,
    ).toContain("No unique matchup");
  });
  it("only links two identified players from a single season", () => {
    const a = { playerId: "1641705", season },
      b = { playerId: "1628983", season };
    expect(pairMatchupLink([a, b])).toBe(
      "https://gfthcode.github.io/courtmatch-analytics/matchups/player/?season=2026-27&type=regular&leftPlayer=1641705&rightPlayer=1628983",
    );
    for (const rows of [
      [a, a],
      [a, undefined],
      [a, b, a],
      [a, { ...b, season: "2025-26" }],
      [a, { ...b, playerId: "x&secret" }],
    ])
      expect(pairMatchupLink(rows)).toBeUndefined();
  });
});
