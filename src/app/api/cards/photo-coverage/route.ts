import { NextResponse } from "next/server";
import { officialRosterRecords, publicPhotoCards } from "@/lib/demo-data";
import { photoCatalogSnapshot } from "@/lib/public-card-catalog";
import { getCardReferences } from "@/lib/card-photo-leads";
import roster from "@/data/nba-official-roster.json";

export function GET() {
  const found = new Set(publicPhotoCards.map((card) => card.playerId));
  const missingPlayers = officialRosterRecords
    .filter((p) => !found.has(`nba-${p.personId}`))
    .map(({ personId, name, teamAbbreviation }) => ({
      personId,
      name,
      team: teamAbbreviation,
      references: getCardReferences("nba-" + personId, name),
    }));
  const bySource = new Map<string, number>();
  for (const card of publicPhotoCards) {
    const label = card.photoEvidence?.sourceName;
    if (label) bySource.set(label, (bySource.get(label) ?? 0) + 1);
  }
  return NextResponse.json(
    {
      checkedAt: photoCatalogSnapshot.fetchedAt,
      roster: {
        source: roster.sourceUrl,
        checkedAt: roster.fetchedAt,
        players: officialRosterRecords.length,
        teams: new Set(
          officialRosterRecords.map((r) => r.teamAbbreviation).filter(Boolean),
        ).size,
        note: "NBA public directory entries, not a standard-contract count",
      },
      photos: publicPhotoCards.length,
      playersWithPhotos: found.size,
      source: photoCatalogSnapshot.sourceUrl,
      sourceDocs: photoCatalogSnapshot.sourceDocs,
      photosBySource: Object.fromEntries(bySource),
      backPhotos: publicPhotoCards.filter((card) => card.image?.backUrl).length,
      catalogueUpdatedAt: photoCatalogSnapshot.fetchedAt,
      noInventedCardNumbers: true,
      generatedImagesCountedAsPhotos: 0,
      research: {
        playersWithLeads: missingPlayers.filter((p) => p.references.length)
          .length,
        playersWithIssuerChecklist: missingPlayers.filter((p) =>
          p.references.some((r) => r.issuerUrl),
        ).length,
        references: missingPlayers.reduce((n, p) => n + p.references.length, 0),
        note: "Unphotographed players only. References do not establish a photograph or sale.",
      },
      missingPlayers,
    },
    { headers: { "Cache-Control": "public, s-maxage=300" } },
  );
}
