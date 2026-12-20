import archive from "@/data/courtmatch-player-context.json";
import current from "@/data/courtmatch-season.json";
import { matchupLink } from "@/lib/courtmatch-links";

export type SeasonBoxScore = {
  source: string;
  updatedAt: string;
  teamAbbreviation: string;
  gamesPlayed: number;
  pointsPerGame: number;
  reboundsPerGame: number;
  assistsPerGame: number;
  minutesPerGame: number;
};

export type CourtMatchPlayerContext = {
  playerId: string;
  name: string;
  teamAbbreviation: string;
  season: string;
  seasonType: "regular";
  offensePointsPer100MatchupPossessions: number | null;
  offenseMatchupPossessions: number;
  offenseOpponentCount: number;
  defensePointsAllowedPer100MatchupPossessions: number | null;
  defenseMatchupPossessions: number;
  defenseOpponentCount: number;
  source: string;
  sourceUrl: string;
  datasetUrl: string;
  status: "snapshot" | "stale";
  lastUpdated: string;
  dataSource: string;
  coverage: string;
  metricNote: string;
  boxScore?: SeasonBoxScore;
};

function normalize(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

// Two verified source spellings, scoped to their NBA IDs. Never drop suffixes globally.
function sameName(context: CourtMatchPlayerContext, name: string) {
  const key = normalize(name);
  return (
    key === normalize(context.name) ||
    (context.playerId === "1642889" &&
      key === "labaronphilon" &&
      normalize(context.name) === "labaronphilonjr") ||
    (context.playerId === "1642905" &&
      key === "hansenyang" &&
      normalize(context.name) === "yanghansen")
  );
}

const byId = new Map<string, CourtMatchPlayerContext>();
const byName = new Map<string, string | null>();
for (const file of [current, archive]) {
  for (const row of file.players) {
    const key = normalize(row.name);
    if (!byName.has(key)) byName.set(key, row.playerId);
    else if (byName.get(key) !== row.playerId) byName.set(key, null);
    // Do not mix seasons: even a current player without a box score keeps the current matchup.
    if (byId.has(row.playerId)) continue;
    const recent = file === current;
    const {
      playerId,
      name,
      teamAbbreviation,
      offensePointsPer100MatchupPossessions,
      offenseMatchupPossessions,
      offenseOpponentCount,
      defensePointsAllowedPer100MatchupPossessions,
      defenseMatchupPossessions,
      defenseOpponentCount,
    } = row;
    const boxScore =
      recent && "boxScore" in row && row.boxScore
        ? {
            ...row.boxScore,
            source: current.statsSource,
            updatedAt: current.statsUpdatedAt,
          }
        : undefined;
    byId.set(playerId, {
      playerId,
      name,
      teamAbbreviation,
      offensePointsPer100MatchupPossessions,
      offenseMatchupPossessions,
      offenseOpponentCount,
      defensePointsAllowedPer100MatchupPossessions,
      defenseMatchupPossessions,
      defenseOpponentCount,
      season: file.season,
      seasonType: "regular",
      source: file.source,
      sourceUrl: matchupLink({ playerId, season: file.season }),
      datasetUrl: file.datasetUrl,
      status: recent ? "snapshot" : "stale",
      lastUpdated: file.lastUpdated,
      dataSource: file.dataSource,
      coverage: file.coverage,
      metricNote: file.metricNote,
      ...(boxScore ? { boxScore } : {}),
    });
  }
}

/** Require ID and name for official players. Only legacy demo IDs use unambiguous names. */
export function getCourtMatchPlayerContext(
  playerName: string,
  playerId?: string,
): CourtMatchPlayerContext | undefined {
  const id =
    playerId === undefined || playerId.startsWith("p-")
      ? byName.get(normalize(playerName))
      : playerId.replace(/^nba-/, "");
  const context = id ? byId.get(id) : undefined;
  return context && sameName(context, playerName) ? context : undefined;
}
