// Only public NBA identifiers and a season may cross sites, never an inbound query string.
const matchupBase = "https://gfthcode.github.io/courtmatch-analytics/matchups/";
export type TrackingRef = { playerId: string; season: string };

export function matchupLink({ playerId, season }: TrackingRef) {
  const params = new URLSearchParams({
    season,
    type: "regular",
    player: playerId,
  });
  return matchupBase + "?" + params;
}

export function pairMatchupLink(selected: (TrackingRef | undefined)[]) {
  const [first, second] = selected;
  if (
    selected.length !== 2 ||
    !first ||
    !second ||
    first.season !== second.season ||
    first.playerId === second.playerId
  )
    return;
  if (
    !/^\d{4}-\d{2}$/.test(first.season) ||
    ![first, second].every((p) => /^[1-9]\d*$/.test(p.playerId))
  )
    return;
  const params = new URLSearchParams({
    season: first.season,
    type: "regular",
    leftPlayer: first.playerId,
    rightPlayer: second.playerId,
  });
  return matchupBase + "player/?" + params;
}
