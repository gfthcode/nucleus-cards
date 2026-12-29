import leads from "@/data/card-photo-leads.json";

// These are references for research, never Card records or photo evidence.
const byPlayer = new Map(leads.map((row) => ["nba-" + row.personId, row]));

export function getPhotoLead(id: string, name: string) {
  const row = byPlayer.get(id);
  return row?.name === name ? row : undefined;
}
