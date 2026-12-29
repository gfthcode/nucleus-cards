import leads from "@/data/card-photo-leads.json";
import sheets from "@/data/card-issuer-checklists.json";

// These are references for research, never Card records or photo evidence.
const byPlayer = new Map(leads.map((row) => ["nba-" + row.personId, row]));

export function getPhotoLead(id: string, name: string) {
  const row = byPlayer.get(id);
  return row?.name === name ? row : undefined;
}

type Citation = { sheet: string; page: number };

export function checklistUrl(issuer?: Citation) {
  if (!issuer || !Object.hasOwn(sheets, issuer.sheet)) return;
  const { url, pages } = sheets[issuer.sheet as keyof typeof sheets];
  const { page } = issuer;
  if (Number.isInteger(page) && page > 0 && page <= pages)
    return url + "#page=" + page;
}

// Only the numbers and teams are needed by the client-side search.
export function photoLeadIndex(id: string, name: string) {
  const lead = getPhotoLead(id, name);
  if (!lead) return;
  const { number, cardTeam, issuer, alternatives } = lead;
  return {
    number,
    cardTeam,
    hasChecklist: !!issuer || !!alternatives?.length,
    alternatives: alternatives?.map(({ number, cardTeam }) => ({
      number,
      cardTeam,
    })),
  };
}

export type CardReference = {
  number: string;
  series: string;
  cardTeam?: string;
  sourceUrl?: string;
  trackerUrl?: string;
  postUrl?: string;
  issuerUrl?: string;
  page?: number;
};

export function getCardReferences(
  id: string,
  name: string,
  selectedNumber?: string,
): CardReference[] {
  const lead = getPhotoLead(id, name);
  if (!lead) return [];
  const { series, number, cardTeam, sourceUrl, trackerUrl, postUrl, issuer } =
    lead;
  const references = [
    {
      series,
      number,
      cardTeam,
      sourceUrl,
      trackerUrl,
      postUrl,
      issuerUrl: checklistUrl(issuer),
      page: issuer?.page,
    },
    ...(lead.alternatives ?? []).map(
      ({ series, number, cardTeam, issuer }) => ({
        series,
        number,
        cardTeam,
        issuerUrl: checklistUrl(issuer),
        page: issuer.page,
      }),
    ),
  ];
  // Only reorder reviewed records. Never use query input as card data or a link.
  const index = references.findIndex((row) => row.number === selectedNumber);
  if (index > 0) references.unshift(...references.splice(index, 1));
  return references;
}
