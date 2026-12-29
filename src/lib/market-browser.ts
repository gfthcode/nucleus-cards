import type { TrackingRef } from "@/lib/courtmatch-links";
import type { Card, Player, Team } from "@/types/domain";
import { displayTeamName } from "@/i18n/display-names";
import { copyTarget, publicUrl } from "@/lib/public-links";

import type { PhotoRef } from "@/lib/card-images";

export const spotlight = [
  "Victor Wembanyama",
  "Luka Dončić",
  "Anthony Edwards",
  "Stephen Curry",
  "Shai Gilgeous-Alexander",
  "LeBron James",
];
type GalleryCard = Pick<
  Card,
  | "id"
  | "demo"
  | "draftYear"
  | "releaseYear"
  | "brand"
  | "productLine"
  | "cardNumber"
  | "parallel"
  | "autograph"
  | "rookie"
  | "grade"
  | "gradingCompany"
  | "condition"
  | "latestSaleCny"
  | "latestListingCny"
  | "change30d"
  | "sales30d"
  | "riskLevel"
  | "liquidity"
> & {
  image?: PhotoRef;
  photoEvidence?: Pick<
    NonNullable<Card["photoEvidence"]>,
    "sourceName" | "sourceUrl" | "retrievedAt"
  >;
};
export type MarketRow = GalleryCard & {
  tracking?: TrackingRef;
  player: Pick<Player, "name" | "displayNameZh" | "cohort">;
  team?: Team;
};

export type PlayerNumbers = {
  number?: string;
  cardTeam?: string;
  alternatives?: { number: string; cardTeam: string }[];
  hasChecklist?: boolean;
  selectedNumber?: string;
};

export type MissingPlayer = Pick<Player, "id" | "name" | "displayNameZh"> &
  PlayerNumbers & { team: string };

export function toMarketRow(
  card: Card,
  player: Player,
  team?: Team,
): MarketRow {
  const {
    id,
    demo,
    draftYear,
    releaseYear,
    brand,
    productLine,
    cardNumber,
    parallel,
    autograph,
    rookie,
    grade,
    gradingCompany,
    condition,
    latestSaleCny,
    latestListingCny,
    change30d,
    sales30d,
    riskLevel,
    liquidity,
    image,
    photoEvidence,
  } = card;
  const { name, displayNameZh, cohort } = player;
  return {
    id,
    demo,
    draftYear,
    releaseYear,
    brand,
    productLine,
    cardNumber,
    parallel,
    autograph,
    rookie,
    grade,
    gradingCompany,
    condition,
    latestSaleCny,
    latestListingCny,
    change30d,
    sales30d,
    riskLevel,
    liquidity,
    player: { name, displayNameZh, cohort },
    team,
    photoEvidence: photoEvidence && {
      sourceName: photoEvidence.sourceName,
      sourceUrl: photoEvidence.sourceUrl,
      retrievedAt: photoEvidence.retrievedAt,
    },
    image: image && {
      cardId: image.cardId,
      frontUrl: image.frontUrl,
      backUrl: image.backUrl,
      imageVerified: image.imageVerified,
      width: image.width,
      height: image.height,
    },
  };
}
export const sortOptions = [
  "featured",
  "name",
  "newest",
  "oldest",
  "grade",
  "price",
] as const;
export const cardKinds = [
  "all",
  "auto",
  "rookie",
  "gem",
  "graded",
  "back",
] as const;
export const scopes = ["photos", "demo", "all"] as const;
export const initialFilters = {
  query: "",
  brand: "all",
  draftYear: "all",
  year: "all",
  price: "all",
  cohort: "all",
  risk: "all",
  onlySales: false,
  highLiquidity: false,
  scope: "photos" as (typeof scopes)[number],
  source: "all",
  team: "all",
  kind: "all" as (typeof cardKinds)[number],
  sort: "featured" as (typeof sortOptions)[number],
};
export type Filters = typeof initialFilters;
export type View = "gallery" | "table";
export const comparisonLimit = 3;
export const viewLimit = 8;
export const maxQueryLength = 100;

export function hasAuthenticPhoto(row: GalleryCard) {
  return Boolean(
    !row.demo &&
    row.photoEvidence &&
    row.image?.imageVerified &&
    row.image.cardId === row.id &&
    row.image.frontUrl?.startsWith("https://"),
  );
}

export function knownSale(row: Pick<Card, "latestSaleCny">) {
  const value = row.latestSaleCny;
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : undefined;
}

export function matchesKind(row: GalleryCard, kind: Filters["kind"]) {
  switch (kind) {
    case "auto":
      return row.autograph;
    case "rookie":
      return row.rookie;
    case "gem":
      return row.grade === 10;
    case "graded":
      return row.condition === "graded";
    case "back":
      return Boolean(row.image?.backUrl);
    default:
      return true;
  }
}

export function normalizeSearch(text: string) {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[.'’·]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export const aliases: Record<string, string> = {
  "Victor Wembanyama": "文班亚马 文班亚玛 Wemby",
  "Shai Gilgeous-Alexander": "SGA 亚历山大 亚历山德 吉尔杰斯",
  "Stephen Curry": "库里 柯瑞 Steph",
  "LeBron James": "詹姆斯 勒布朗 老詹 LBJ",
  "Luka Dončić": "东契奇 卢卡 唐西奇 77",
  "Yang Hansen": "杨瀚森 杨翰森 Hansen Yang",
  "Kyle Anderson": "李凯尔 凯尔安德森",
  "Jalen Brunson": "布伦森 布朗森",
  "LaMelo Ball": "三球 拉梅洛鲍尔",
  "Kawhi Leonard": "伦纳德 莱昂纳德 小卡",
  "Tyrese Haliburton": "哈利伯顿 哈利波顿",
  "Alperen Sengun": "申京 申根",
  "Klay Thompson": "克莱 汤神",
  "Zion Williamson": "锡安 蔡恩 胖虎",
  "Nikola Jokić": "约基奇 约老师 Joker",
  "Giannis Antetokounmpo": "字母哥 阿德托昆博",
  "Anthony Edwards": "爱德华兹 华子 Ant",
  "Kevin Durant": "杜兰特 KD",
  "Cooper Flagg": "弗拉格",
  "Jayson Tatum": "塔图姆",
  "Ja Morant": "莫兰特",
  "Jalen Williams": "杰伦威廉姆斯 JDub",
  "Ace Bailey": "贝利",
  "Derrick White": "怀特",
  "Devin Booker": "布克",
  "Jimmy Butler III": "巴特勒",
  "Anthony Davis": "戴维斯 浓眉 AD",
  "Kyrie Irving": "欧文",
  "James Harden": "哈登",
  "Joel Embiid": "恩比德",
};

export function indexMarketRow(row: MarketRow) {
  const { player, team } = row;
  const number = normalizeSearch(row.cardNumber).replaceAll(" ", "");
  const text = normalizeSearch(
    [
      player.name,
      player.displayNameZh,
      aliases[player.name],
      row.releaseYear,
      row.brand,
      row.productLine,
      row.parallel,
      number,
      row.gradingCompany,
      row.grade,
      team?.abbreviation,
      team?.slug,
      displayTeamName(team, "zh-CN"),
      displayTeamName(team, "en"),
      row.photoEvidence?.sourceName,
      row.autograph ? "签字 签名 auto autograph" : "",
      row.rookie ? "RC 新秀 rookie" : "",
    ].join(" "),
  );
  const rank = spotlight.indexOf(player.name);
  const featured =
    rank >= 0
      ? rank
      : row.condition === "graded"
        ? spotlight.length
        : spotlight.length + 1;
  return {
    row,
    text,
    number,
    featured,
    sale: knownSale(row),
    photo: hasAuthenticPhoto(row),
  };
}
type IndexedRow = ReturnType<typeof indexMarketRow>;

export function matchesCardQuery(query: string) {
  const terms = query
    .normalize("NFKC")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => ({
      exact: part.startsWith("#"),
      term: normalizeSearch(part),
    }));

  return ({ text, number }: Pick<IndexedRow, "text" | "number">) =>
    terms.every(({ exact, term }) =>
      exact
        ? number === term.replaceAll(" ", "")
        : text.includes(term) || number === term.replaceAll(" ", ""),
    );
}

// Test the entire query against one version at a time, never across two cards.
export function matchPlayerNumber<T extends PlayerNumbers>(
  player: T,
  text: string,
  matches: ReturnType<typeof matchesCardQuery>,
): T | undefined {
  const accepts = (v: PlayerNumbers) =>
    matches({
      text,
      number: normalizeSearch(v.number ?? "").replaceAll(" ", ""),
    });
  if (accepts(player)) return player;
  const hit = player.alternatives?.find(accepts);
  if (hit) return { ...player, ...hit, selectedNumber: hit.number };
}

export function playerLeadHref(player: { id: string } & PlayerNumbers) {
  const path = "/players/" + player.id;
  return player.selectedNumber
    ? path + "?lead=" + encodeURIComponent(player.selectedNumber)
    : path;
}

// Deliberately exclude the number from text. DPA-CJ must not match DPA-CJH.
export function findMissingPlayers(players: MissingPlayer[], f: Filters) {
  if (
    !normalizeSearch(f.query) ||
    f.scope === "demo" ||
    (Object.keys(initialFilters) as (keyof Filters)[]).some(
      (key) =>
        !["scope", "sort", "query", "team"].includes(key) &&
        f[key] !== initialFilters[key],
    )
  )
    return [];
  const matches = matchesCardQuery(f.query);
  return players.flatMap((player) => {
    if (f.team !== "all" && player.team !== f.team) return [];
    const text = normalizeSearch(player.name + " " + player.displayNameZh);
    const hit = matchPlayerNumber(player, text, matches);
    return hit ? [hit] : [];
  });
}

export function browseCards(
  index: IndexedRow[],
  f: Filters,
  stars?: ReadonlySet<string>,
) {
  const matchesQuery = matchesCardQuery(f.query);
  const matches = index.filter(({ row, text, number, sale, photo }) => {
    if (stars && !stars.has(row.id)) return false;
    if ((f.scope === "photos" && !photo) || (f.scope === "demo" && !row.demo))
      return false;
    if (
      (f.brand !== "all" && f.brand !== row.brand) ||
      (f.source !== "all" && f.source !== row.photoEvidence?.sourceName) ||
      (f.team !== "all" && f.team !== row.team?.abbreviation) ||
      (f.year !== "all" && Number(f.year) !== row.releaseYear) ||
      (f.draftYear !== "all" && Number(f.draftYear) !== row.draftYear) ||
      (f.cohort !== "all" &&
        (f.cohort !== row.player.cohort || !row.draftYear)) ||
      (f.risk !== "all" &&
        (f.risk !== row.riskLevel || (!row.demo && !row.sales30d))) ||
      (f.onlySales && !row.sales30d) ||
      (f.highLiquidity && row.liquidity < 70) ||
      !matchesKind(row, f.kind)
    )
      return false;
    if (
      f.price !== "all" &&
      (sale === undefined ||
        (f.price === "under1k" && sale >= 1000) ||
        (f.price === "1k5k" && (sale < 1000 || sale > 5000)) ||
        (f.price === "over5k" && sale <= 5000))
    )
      return false;
    return matchesQuery({ text, number });
  });
  return matches
    .sort((a, b) => {
      let order = 0;
      switch (f.sort) {
        case "newest":
          order = b.row.releaseYear - a.row.releaseYear;
          break;
        case "oldest":
          order = a.row.releaseYear - b.row.releaseYear;
          break;
        case "grade":
          order = (b.row.grade ?? -1) - (a.row.grade ?? -1);
          break;
        case "price":
          order = (b.sale ?? -1) - (a.sale ?? -1);
          break;
        case "featured":
          order =
            Number(b.photo) - Number(a.photo) ||
            a.featured - b.featured ||
            (b.sale ?? -1) - (a.sale ?? -1);
          break;
      }
      return (
        order ||
        a.row.player.name.localeCompare(b.row.player.name, "en") ||
        a.row.id.localeCompare(b.row.id, "en")
      );
    })
    .map(({ row }) => row);
}

function option<T extends string>(
  value: unknown,
  options: readonly T[],
  fallback: T,
) {
  return options.find((item) => item === value) ?? fallback;
}

export function cleanFilters(raw: Record<string, unknown>): Filters {
  const safe = { ...initialFilters };
  for (const key of [
    "query",
    "brand",
    "year",
    "draftYear",
    "source",
    "team",
  ] as const) {
    const value = raw[key];
    if (typeof value === "string" && value)
      safe[key] = value.slice(0, maxQueryLength);
  }
  safe.scope = option(raw.scope, scopes, "photos");
  safe.kind = option(raw.kind, cardKinds, "all");
  safe.sort = option(raw.sort, sortOptions, "featured");
  safe.risk = option(raw.risk, ["low", "medium", "high"], "all");
  safe.cohort = option(
    raw.cohort,
    [
      "core_rookie",
      "recent_rookie",
      "young_core",
      "prime",
      "veteran",
      "retired_legend",
    ],
    "all",
  );
  safe.price = option(raw.price, ["under1k", "1k5k", "over5k"], "all");
  safe.onlySales = raw.onlySales === true || raw.onlySales === "1";
  safe.highLiquidity = raw.highLiquidity === true || raw.highLiquidity === "1";
  return safe;
}

export function readMarketState(params: Pick<URLSearchParams, "get">) {
  const raw = Object.fromEntries(
    Object.keys(initialFilters).map((key) => [
      key,
      params.get(key === "query" ? "q" : key),
    ]),
  );
  const filters = cleanFilters(raw);
  const view: View = params.get("view") === "table" ? "table" : "gallery";
  const selected = [
    ...new Set((params.get("compare") ?? "").split(",").filter(Boolean)),
  ].slice(0, comparisonLimit);
  return { filters, view, selected };
}
export type MarketState = ReturnType<typeof readMarketState>;

export function marketHref({ filters, view, selected }: MarketState) {
  const params = new URLSearchParams();
  for (const key of Object.keys(initialFilters) as (keyof Filters)[]) {
    const value = filters[key];
    if (value !== initialFilters[key])
      params.set(
        key === "query" ? "q" : key,
        value === true ? "1" : String(value),
      );
  }
  if (view === "table") params.set("view", view);
  if (selected.length)
    params.set("compare", selected.slice(0, comparisonLimit).join(","));
  return params.size ? "/market?" + params.toString() : "/market";
}

/** Rebuild public filter state only. Never send a preview hostname or auth params. */
export function marketShareUrl(href: string, origin: string) {
  const base = copyTarget(publicUrl("/market"), origin);
  const parsed = new URL(href, base);
  const state = readMarketState(parsed.searchParams);
  state.selected = state.selected.filter((id) =>
    /^(?:photo-[A-Za-z0-9_-]{1,80}|[0-9]{1,8})$/.test(id),
  );
  const anchor =
    parsed.hash === "#compare" && state.selected.length >= 2 ? "#compare" : "";
  return new URL(marketHref(state) + anchor, base).href;
}

export function readSavedViews(
  raw: string | null,
): (Filters & { id: string; name: string })[] {
  try {
    const views: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(views)) return [];
    return views
      .flatMap((item) => {
        if (
          !item ||
          typeof item.id !== "string" ||
          typeof item.name !== "string" ||
          !item.name.trim()
        )
          return [];
        return [
          { ...cleanFilters(item), id: item.id, name: item.name.slice(0, 48) },
        ];
      })
      .slice(0, viewLimit);
  } catch {
    return [];
  }
}
