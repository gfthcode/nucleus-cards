import { examplePath } from "@/lib/public-links";
import type { MetadataRoute } from "next";
import {
  cards,
  officialRosterRecords,
  players,
  publicPhotoCards,
  teams,
  rosterUpdatedAt,
} from "@/lib/demo-data";
import { productConfig } from "@/config/product";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = productConfig.siteUrl;
  const paths = [
    "/",
    "/market",
    examplePath,
    "/teams",
    "/momentum",
    "/auction-radar",
    "/analysis",
    "/methodology",
    ...[2020, 2021, 2022, 2023, 2024, 2025, 2026].map(
      (year) => "/rookies/" + year,
    ),
  ];
  const playerIds = new Set([
    ...players.map((p) => p.id),
    ...officialRosterRecords.map((p) => "nba-" + p.personId),
  ]);
  return [
    ...paths.map((path) => ({ url: base + path })),
    ...teams.map((team) => ({
      url: base + "/teams/" + team.slug,
      lastModified: rosterUpdatedAt,
    })),
    ...Array.from(playerIds, (id) => ({ url: base + "/players/" + id })),
    ...[...publicPhotoCards, ...cards].map((card) => ({
      url: base + "/cards/" + card.id,
      lastModified:
        card.photoEvidence?.retrievedAt ?? productConfig.demoUpdatedAt,
    })),
  ];
}
