import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";

const fields = [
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
];
const positive = (x) => Number.isSafeInteger(x) && x > 0;
const norm = (x) =>
  x
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const round = (x) => Number(x.toFixed(1));
const sha256 = (x) => createHash("sha256").update(x).digest("hex");
const rate = ({ points, tenths }) =>
  tenths > 0 ? round((points * 1000) / tenths) : null;
const totals = () => ({ points: 0, tenths: 0, opponents: 0 });
const accumulate = (total, row) => {
  total.tenths += row[3];
  total.points += row[4];
  total.opponents++;
};

export function buildCourtMatchSeason({
  manifest,
  compressed,
  stats,
  teams,
  revision,
  season,
}) {
  assert.match(revision, /^[0-9a-f]{40}$/);
  assert.equal(manifest.league, "NBA");
  assert.equal(manifest.isDemo, false);
  assert.match(season, /^20\d{2}-\d{2}$/);
  assert.equal(
    Number(season.slice(5)),
    (Number(season.slice(0, 4)) + 1) % 100,
    "Invalid season",
  );
  const entries = manifest.matchupSeasons.filter(
    (x) => x.season === season && x.type === "regular",
  );
  assert.equal(entries.length, 1, "Missing or ambiguous regular season");
  const [ref] = entries;
  assert.equal(
    ref.file,
    "tracking-" + (Number(season.slice(0, 4)) + 1) + "-regular.json.gz",
  );
  const raw = gunzipSync(compressed, { maxOutputLength: 50 * 1024 * 1024 });
  assert.equal(sha256(raw), ref.sha256, "Invalid CourtMatch SHA-256");
  const file = JSON.parse(raw.toString("utf8"));
  assert.equal(file.version, 1);
  assert.equal(file.season, season);
  assert.equal(file.type, "regular");
  assert.deepEqual(file.fields, fields);
  assert.ok(Number.isFinite(Date.parse(ref.sourceUpdatedAt)));
  assert.equal(file.sourceUpdatedAt, ref.sourceUpdatedAt);
  assert.equal(file.rows.length, ref.recordCount);
  assert.equal(file.zeroPossessionEvents.length, ref.excludedZeroPossessions);
  assert.equal(
    file.rows.length + file.zeroPossessionEvents.length,
    ref.sourceRecordCount,
  );
  assert.ok(
    positive(ref.playerCount) && positive(ref.recordCount),
    "Empty tracking snapshot",
  );
  assert.equal(file.players.length, ref.playerCount);
  assert.equal(manifest.matchupSeasonsSource, "NBA Stats via SportsDataverse");
  const statsRef = manifest.seasonDataSources[season];
  assert.equal(statsRef.provider, "PBPStats");
  assert.equal(statsRef.seasonType, "regular");
  assert.ok(Number.isFinite(Date.parse(statsRef.updatedAt)));
  assert.equal(stats.length, manifest.playerStatsFileRecordCount);
  assert.ok(positive(statsRef.playerRows), "Empty PBPStats snapshot");
  assert.equal(teams.length, statsRef.teamRows);
  const codes = new Map();
  for (const { id, abbreviation } of teams) {
    assert.match(abbreviation, /^[A-Z]{2,3}$/);
    assert.ok(
      positive(Number(id)) && !codes.has(Number(id)),
      "Invalid team ID",
    );
    codes.set(Number(id), abbreviation);
  }
  assert.equal(new Set(codes.values()).size, codes.size);
  const index = new Map();
  for (const [id, name, stints] of file.players) {
    assert.ok(
      positive(id) && !index.has(id) && typeof name === "string" && norm(name),
      "Invalid player identity",
    );
    assert.ok(
      stints.length &&
        stints.every(([team, games]) => codes.has(team) && positive(games)),
      "Unknown team or invalid stint",
    );
    const teamCodes = stints.map(([team]) => codes.get(team));
    assert.equal(new Set(teamCodes).size, teamCodes.length);
    index.set(id, { name, teamCodes, offense: totals(), defense: totals() });
  }
  // Directed pairs are unique. Sum player points, not team points, in integer tenths.
  const seen = new Set();
  for (const rows of [file.rows, file.zeroPossessionEvents]) {
    for (const row of rows) {
      const [a, b, games, tenths] = row;
      assert.ok(
        row.length === fields.length &&
          row.every((x) => Number.isSafeInteger(x) && x >= 0) &&
          games > 0,
        "Invalid tracking row",
      );
      assert.ok(
        index.has(a) && index.has(b) && a !== b,
        "Unknown matchup player",
      );
      const key = a + "/" + b;
      assert.ok(!seen.has(key), "Duplicate matchup");
      seen.add(key);
      if (rows === file.zeroPossessionEvents) {
        assert.equal(tenths, 0);
        continue;
      }
      assert.ok(tenths > 0, "Invalid possession denominator");
      accumulate(index.get(a).offense, row);
      accumulate(index.get(b).defense, row);
    }
  }
  const box = new Map();
  for (const row of stats) {
    if (row.season !== season || row.seasonType !== "regular") continue;
    const id = Number(row.playerId);
    const player = index.get(id);
    assert.ok(
      player && row.playerId === String(id) && !box.has(id),
      "Unknown or duplicate PBPStats player",
    );
    const name = norm(row.playerName);
    assert.ok(
      name === norm(player.name) ||
        (id === 1642905 &&
          name === "hansenyang" &&
          norm(player.name) === "yanghansen"),
      "PBPStats player name conflict",
    );
    assert.equal(row.updatedAt, statsRef.updatedAt);
    assert.ok(
      codes.get(Number(row.teamId)) === row.teamAbbreviation &&
        player.teamCodes.includes(row.teamAbbreviation),
      "PBPStats team conflict",
    );
    assert.ok(
      positive(row.gamesPlayed) &&
        Number.isFinite(row.minutesPerGame) &&
        row.minutesPerGame >= 0,
      "Invalid games or minutes",
    );
    for (const metric of ["points", "rebounds", "assists"]) {
      const total = row[metric + "Total"];
      const perGame = row[metric + "PerGame"];
      assert.ok(
        Number.isSafeInteger(total) &&
          total >= 0 &&
          Number.isFinite(perGame) &&
          Math.abs(perGame * row.gamesPlayed - total) < 1e-6,
        "Inconsistent per-game data",
      );
    }
    box.set(id, {
      teamAbbreviation: row.teamAbbreviation,
      gamesPlayed: row.gamesPlayed,
      pointsPerGame: round(row.pointsPerGame),
      reboundsPerGame: round(row.reboundsPerGame),
      assistsPerGame: round(row.assistsPerGame),
      minutesPerGame: round(row.minutesPerGame),
    });
  }
  assert.equal(box.size, statsRef.playerRows);
  const players = Array.from(
    index,
    ([id, { name, teamCodes, offense, defense }]) => {
      assert.ok(offense.tenths + defense.tenths > 0, "No tracked possessions");
      return {
        playerId: String(id),
        name,
        teamAbbreviation: teamCodes.join(" / "),
        offensePointsPer100MatchupPossessions: rate(offense),
        offenseMatchupPossessions: offense.tenths / 10,
        offenseOpponentCount: offense.opponents,
        defensePointsAllowedPer100MatchupPossessions: rate(defense),
        defenseMatchupPossessions: defense.tenths / 10,
        defenseOpponentCount: defense.opponents,
        ...(box.has(id) ? { boxScore: box.get(id) } : {}),
      };
    },
  ).sort((a, b) => Number(a.playerId) - Number(b.playerId));
  return {
    source: "CourtMatch Analytics",
    league: "NBA",
    season,
    seasonType: "regular",
    status: "snapshot",
    sourceUrl: "https://gfthcode.github.io/courtmatch-analytics/matchups/",
    datasetUrl:
      "https://github.com/gfthcode/courtmatch-analytics/blob/" +
      revision +
      "/data/manifest.json",
    sourceRevision: revision,
    trackingSha256: ref.sha256,
    lastUpdated: ref.sourceUpdatedAt,
    dataSource: manifest.matchupSeasonsSource,
    statsSource: statsRef.provider,
    statsUpdatedAt: statsRef.updatedAt,
    standardPlayerStatsCount: box.size,
    playerCount: players.length,
    matchupRecordCount: ref.recordCount,
    excludedZeroPossessions: ref.excludedZeroPossessions,
    coverage: season + " NBA regular season",
    metricNote:
      "每百回合指标按球员的对位总得分和有效对位回合计算，排除零回合记录。场均统计独立更新。",
    players,
  };
}

async function main() {
  const [dir, output, revision, season = "2026-27"] = process.argv.slice(2);
  if (!dir || !output || !revision)
    throw Error(
      "Usage: node scripts/import-courtmatch-season.mjs <data-dir> <new-output.json> <CourtMatch commit SHA> [season]",
    );
  assert.match(season, /^20\d{2}-\d{2}$/);
  const json = async (file) =>
    JSON.parse(await readFile(resolve(dir, file), "utf8"));
  const [manifest, compressed, stats, teams] = await Promise.all([
    json("manifest.json"),
    readFile(
      resolve(
        dir,
        "tracking-" + (Number(season.slice(0, 4)) + 1) + "-regular.json.gz",
      ),
    ),
    json("player-stats.json"),
    json("teams.json"),
  ]);
  const { players, ...meta } = buildCourtMatchSeason({
    manifest,
    compressed,
    stats,
    teams,
    season,
    revision,
  });
  // One player per line keeps the generated snapshot diffable without copying every matchup.
  const out =
    JSON.stringify(meta, null, 2).slice(0, -2) +
    ',\n  "players": [\n' +
    players.map((p) => "    " + JSON.stringify(p)).join(",\n") +
    "\n  ]\n}\n";
  await writeFile(output, out, { flag: "wx" });
  console.log(
    meta.season,
    meta.playerCount,
    "players,",
    meta.standardPlayerStatsCount,
    "box scores,",
    meta.matchupRecordCount,
    "matchups",
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main();
