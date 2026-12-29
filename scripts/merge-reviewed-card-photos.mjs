/**
 * Append reviewed public card photos without replacing an existing representative.
 *
 * node scripts/merge-reviewed-card-photos.mjs --existing existing.json
 *   --candidates reviewed.json --roster roster.json [--output new-manifest.json]
 *   [--delay-ms 350]
 *
 * No --output means dry-run (including image verification). An output must be a
 * new, independent file; this script never writes back to any input. Reviewers
 * must establish that the source metadata describes a basketball trading card.
 * Pixel decoding proves image integrity, NOT identity, licensing, or a sale.
 * New sources require an explicit code-reviewed policy below, never a CLI host.
 * Public GET only, no redirects/retries/credentials; 403/429 stop that source.
 */
import { readFile, writeFile, realpath, lstat } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { matchPlayer, normalizeName } from "./match-card-player.mjs";

const cardPricerVault = "voscmualbmrysptjnbhd.supabase.co";
const cardPricerVaultFile = /^\/storage\/v1\/object\/public\/vault-card-images\/(?:courtyard|collector-crypt)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.webp$/i;

export const SOURCE_POLICIES = Object.freeze({
  "Collector Crypt": Object.freeze({
    docs: "https://docs.collectorcrypt.com/marketplace/api",
    sourceHost: "collectorcrypt.com",
    sourcePath: /^\/assets\/solana\/[1-9A-HJ-NP-Za-km-z]{32,44}$/,
    imageHosts: Object.freeze(["d1xpxki1g4htqu.cloudfront.net", "collectorcrypt-prod.s3.us-west-2.amazonaws.com", "arweave.net"]),
    imagePath: /^\/[^\s]+$/,
    id: /^[a-zA-Z0-9_-]{1,100}$/,
  }),
  CardPricer: Object.freeze({
    docs: "https://cardpricer.co/docs/api",
    sourceHost: "cardpricer.co",
    sourcePath: /^\/api\/v1\/cards\/[a-f0-9-]+$/i,
    imageHosts: Object.freeze([cardPricerVault, "static.courtyard.io", "i2c.seadn.io", "arweave.net"]),
    imagePath: /^\/[^\s]+$/,
    id: /^(?:cardpricer-)?[a-f0-9-]+$/i,
  }),
  Phygitals: Object.freeze({
    docs: "https://www.phygitals.com/docs/public-api",
    sourceHost: "api.phygitals.com",
    sourcePath: /^\/api\/vm\/chase\/[a-z0-9-]+$/,
    imageHosts: Object.freeze(["img.phygitals.com"]),
    imagePath: /^\/[a-zA-Z0-9_-]+$/,
    id: /^phygitals-[1-9A-HJ-NP-Za-km-z]{32,44}$/,
  }),
  HobbyScan: Object.freeze({
    docs: "https://www.hobbyscan.com/cards",
    sourceHost: "www.hobbyscan.com",
    sourcePath: /^\/card\/\d+$/,
    imageHosts: Object.freeze(["hobbyscan-images-prod.s3.us-east-2.amazonaws.com"]),
    imagePath: /^\/scans\/[a-zA-Z0-9_.-]+\.jpg$/i,
    id: /^hobbyscan-\d+$/,
  }),
  "Grumpy Dad Cards": Object.freeze({
    docs: "https://grumpydadcards.com/terms-and-conditions/",
    sourceHost: "grumpydadcards.com",
    sourcePath: /^\/basketball\/[a-z0-9-]+\/[a-z0-9-]+\/$/,
    imageHosts: Object.freeze(["pub-bbacd6c319574a3c9702e0c3a9f14382.r2.dev"]),
    imagePath: /^\/cards\/(?:[a-z0-9_-]+_)?unprocessed-\d+-\d+\.webp$/,
    id: /^gdc-\d+$/,
  }),
  "Singlecards.eu": Object.freeze({
    docs: "https://singlecards.eu/general-terms-conditions/",
    sourceHost: "singlecards.eu",
    sourcePath: /^\/product\/\d{4}-\d{2}-[a-z0-9-]+-basketball-\d+-[a-z0-9-]+\/$/,
    imageHosts: Object.freeze(["singlecards.eu"]),
    imagePath: /^\/wp-content\/uploads\/\d{4}\/basketball\/[a-z0-9-]+\/[a-z0-9-]+-front\.jpg$/,
    id: /^sce-\d+$/,
  }),
  Tradenatics: Object.freeze({
    docs: "https://tradenatics.com/terms-and-conditions/",
    sourceHost: "tradenatics.com",
    sourcePath: /^\/shop\/basketball-nba-trading-cards-jersey-memorabilia\/[a-z0-9-]+\/[a-z0-9-]+\/$/,
    imageHosts: Object.freeze(["tradenatics.com"]),
    imagePath: /^\/wp-content\/uploads\/\d{4}\/\d{2}\/ebay-\d+\.jpg$/,
    id: /^tn-\d+$/,
  }),
  Taliko: Object.freeze({
    docs: "https://taliko.de/policies/terms-of-service",
    sourceHost: "taliko.de",
    sourcePath: /^\/products\/basketball-nba-[a-z0-9-]+-trading-card-original$/,
    imageHosts: Object.freeze(["cdn.shopify.com"]),
    imagePath: /^\/s\/files\/1\/0978\/9856\/1868\/files\/AA\d{2}-\d{3}-rgl-[FB]\.png$/,
    id: /^taliko-\d{14}$/,
  }),
  Cardora: Object.freeze({
    docs: "https://cardora.gr/en/oroi-xrisis",
    sourceHost: "cardora.gr",
    sourcePath: /^\/en\/proion\/[a-z0-9-]+$/,
    imageHosts: Object.freeze(["cardora.gr"]),
    imagePath: /^\/storage\/uploads\/listings\/\d{4}\/\d{2}\/[a-zA-Z0-9]{40}\.webp$/,
    id: /^cardora-\d+$/,
  }),
  Sammelgeist: Object.freeze({
    docs: "https://sammelgeist.de/rechtliches/agb",
    sourceHost: "sammelgeist.de",
    sourcePath: /^\/[a-z0-9-]+-topps-(?:chrome-ote|g-league)-base-set-\d{4}(?:-\d{2})?-nr\.-\d+(?:-rookie-card)?\/SG\d{6}$/,
    imageHosts: Object.freeze(["sammelgeist.de"]),
    imagePath: /^\/thumbnail\/(?:[a-f0-9]{2}\/){3}\d{10}\/[a-z0-9_-]+-(?:front|back)_\d{3}x800\.jpg$/,
    id: /^sg\d{6}$/,
  }),
  "Aloha Card Shop": Object.freeze({
    docs: "https://www.alohacardshop.com/policies/terms-of-service",
    sourceHost: "www.alohacardshop.com",
    sourcePath: /^\/products\/[a-z0-9-]+$/,
    imageHosts: Object.freeze(["cdn.shopify.com"]),
    imagePath: /^\/s\/files\/1\/0570\/4820\/3439\/files\/\d+-(?:front|back)\.jpg$/,
    id: /^aloha-\d{13}$/,
  }),
  "Cardsnation.cz": Object.freeze({
    docs: "https://www.cardsnation.cz/obchodni-podminky/",
    sourceHost: "www.cardsnation.cz",
    sourcePath: /^\/[a-z0-9-]+\/$/,
    imageHosts: Object.freeze(["www.cardsnation.cz"]),
    imagePath: /^\/user\/shop\/big\/\d+(?:-1)?_[a-z0-9-]+\.jpg$/,
    id: /^cncz-\d+$/,
  }),
  CardEmpire: Object.freeze({
    docs: "https://www.cardempire.hu/altalanos-szerzodesi-feltetelek/",
    sourceHost: "www.cardempire.hu",
    sourcePath: /^\/[a-z0-9-]+\/$/,
    imageHosts: Object.freeze(["www.cardempire.hu"]),
    imagePath: /^\/user\/shop\/big\/\d+(?:-1)?_[a-z0-9-]+\.jpg$/,
    id: /^cehu-\d+$/,
  }),
  "Hobby House London": Object.freeze({
    docs: "https://hobbyhouselondon.com/about",
    sourceHost: "hobbyhouselondon.com",
    sourcePath: /^\/card\/[a-z0-9-]+-[0-9a-f]{16}$/,
    imageHosts: Object.freeze(["hobbyhouselondon.com"]),
    imagePath: /^\/uploads\/[0-9a-f]{20}\.jpg$/,
    id: /^hhl-[a-f0-9]{16}$/,
  }),
  "Card Hunter Collectibles": Object.freeze({
    docs: "https://cardhuntercollect.com/terms-of-service",
    sourceHost: "cardhuntercollect.com",
    sourcePath: /^\/shop\/p\/[a-z0-9-]+$/,
    imageHosts: Object.freeze(["images.squarespace-cdn.com"]),
    imagePath: /^\/content\/v1\/6a3ff65af5d99e4efb29ecc6\/\d{13}-[A-Z0-9]{20}\/[0-9a-f]{24}_[01]\.jpg$/,
    id: /^chc-[a-f0-9]{24}$/,
  }),
  "Big Apple Collects": Object.freeze({
    docs: "https://www.bigapplecollects.com/about",
    sourceHost: "www.bigapplecollects.com",
    sourcePath: /^\/nba\/cards\/[a-z0-9-]+$/,
    imageHosts: Object.freeze(["cdn.bigapplecollects.com"]),
    imagePath: /^\/cards\/[a-z0-9-]+-(?:front|back)\.webp$/,
    id: /^bac-[a-z0-9-]+$/,
  }),
  "Hoops Hobby": Object.freeze({
    docs: "https://hoopshobby.com/2024/07/28/pacers-autographs-by-the-letter-j-part-1/",
    sourceHost: "hoopshobby.com",
    sourcePath: /^\/2024\/07\/28\/pacers-autographs-by-the-letter-j-part-1\/$/,
    imageHosts: Object.freeze(["hoopshobby.com"]),
    imagePath: /^\/wp-content\/uploads\/2024\/07\/quenton_jackson_01\.jpg$/,
    id: /^hh-4641$/,
  }),
  "Sportovní archiv Zálesí": Object.freeze({
    docs: "https://www.autogramy-sport.cz/cz-nba/",
    sourceHost: "www.autogramy-sport.cz",
    sourcePath: /^\/cz-nba\/$/,
    imageHosts: Object.freeze(["www.autogramy-sport.cz"]),
    imagePath: /^\/A1%20-%20Sport\/e%20-%20Cz%20NBA\/4a%20Krejci\.jpg$/,
    id: /^saz-4a-krejci$/,
  }),
  "MK Cards": Object.freeze({
    docs: "https://mkkards.com/pages/about-us",
    sourceHost: "mkkards.com",
    sourcePath: /^\/products\/2021-22-ousmane-dieng-bowman-chrome-university-pink-refractors-9-copy$/,
    imageHosts: Object.freeze(["cdn.shopify.com"]),
    imagePath: /^\/s\/files\/1\/0591\/5364\/5732\/files\/(?:front-2025-06-14T121446\.024|back-2025-06-14T121443\.088)\.jpg$/,
    id: /^mk-10256654303396$/,
  }),
  "Sports Stuff Hub": Object.freeze({
    docs: "https://www.sportsstuffhub.com/our-story",
    sourceHost: "www.sportsstuffhub.com",
    sourcePath: /^\/cardshop\/p\/2022-23-leaf-vivid-arthur-kaluma-inside-painting-autographs-ip-ak1$/,
    imageHosts: Object.freeze(["images.squarespace-cdn.com"]),
    imagePath: /^\/content\/v1\/5fe807f45f85887630f85ece\/\d{13}-[A-Z0-9]{20}\/Arthur\+Kaluma\+Leaf\+Vivid\+Inside\+Painting\+Auto\+White\+[FB]\.JPG$/,
    id: /^ssh-6471064f180d8c1e2ab5832f$/,
  }),
});

// These stores use opaque image names unrelated to their product IDs.
// Bind the front and back to the inspected listing, including the printed number.
const reviewedPairs = new Map([
  // The back shows both IP-AK1 (checklist number) and 5/25 (copy number).
  ["ssh-6471064f180d8c1e2ab5832f", ["1641751", 2022, "IP-AK1",
    "/cardshop/p/2022-23-leaf-vivid-arthur-kaluma-inside-painting-autographs-ip-ak1",
    "/content/v1/5fe807f45f85887630f85ece/1685128812202-G8GNFX2QFR5JQ4S656RJ/Arthur+Kaluma+Leaf+Vivid+Inside+Painting+Auto+White+F.JPG",
    "/content/v1/5fe807f45f85887630f85ece/1685128815922-WQ8JSQTD1BJAJOXBVKFF/Arthur+Kaluma+Leaf+Vivid+Inside+Painting+Auto+White+B.JPG"]],
  // The seller copied a URL slug from another card. The title and both
  // scans on product 10256654303396 identify Tamar Bates, printed #39.
  ["mk-10256654303396", ["1642926", 2021, "39",
    "/products/2021-22-ousmane-dieng-bowman-chrome-university-pink-refractors-9-copy",
    "/s/files/1/0591/5364/5732/files/front-2025-06-14T121446.024.jpg",
    "/s/files/1/0591/5364/5732/files/back-2025-06-14T121443.088.jpg"]],
  ["hhl-84685ede0ce93003", ["1641761", 2024, "PDRA-GN",
    "/card/2024-25-topps-bowman-university-s-best-prospect-dual-relic-autograph-grant-nelson-pdra-gn--84685ede0ce93003",
    "/uploads/7c2177cb0005226fa844.jpg",
    "/uploads/7a86d6cf79ad182e83f2.jpg"]],
  ["hhl-c8b2a2dbfd2eabb7", ["1631255", 2024, "248",
    "/card/2024-25-panini-prizm-black-karlo-matkovic-248-red-236-299-rc-c8b2a2dbfd2eabb7",
    "/uploads/1bc89050eafe792ce96e.jpg",
    "/uploads/c790e714373f98a908c9.jpg"]],
  ["hhl-97aa6435c6c70e00", ["1629723", 2023, "MS-KON",
    "/card/2023-24-panini-mosaic-scripts-john-konchar-ms-kon-silver-mosaic-prizm-auto-97aa6435c6c70e00",
    "/uploads/4f2fe4e1a1782323eb75.jpg",
    "/uploads/fbcbd9700da31aeadb4b.jpg"]],
  ["chc-6b04c9edd31e6936ab0b0bff", ["1643570", 2026, "81BKC-91",
    "/shop/p/2026-27-topps-flagship-bruce-thornton-81bkc-91-1981-chrome-rc",
    "/content/v1/6a3ff65af5d99e4efb29ecc6/1795475953965-B8EBNBN8NFSVUV1YRGQ9/6b04c9edd31e6936ab0b0bff_0.jpg",
    "/content/v1/6a3ff65af5d99e4efb29ecc6/1795475961293-RLNDNJEGGR7FKLQHFB5G/6b04c9edd31e6936ab0b0bff_1.jpg"]],
  ["bac-diawara-c14", ["1642885", 2026, "C14",
    "/nba/cards/mohamed-diawara-2026-topps-now-basketball-c14-nba-finals",
    "/cards/mohamed-diawara-2026-topps-now-basketball-c14-nba-finals-front.webp",
    "/cards/mohamed-diawara-2026-topps-now-basketball-c14-nba-finals-back.webp"]],
  ["cncz-10211", ["1629111", 2021, "149",
    "/2021-22-panini-spectra-jock-landale-san-antonio-spurs-rc-asia-red-parallel--149/",
    "/user/shop/big/10211_0018cardsnation-copy0137.jpg",
    "/user/shop/big/10211-1_0018cardsnation-copy0138.jpg"]],
  // The back reads #161. 088/129 on the front is the limited print serial.
  ["cehu-13829", ["1642348", 2024, "161",
    "/topps-chrome-justin-edwards-limit-088-129-rookie-geometric/",
    "/user/shop/big/13829_13829-topps-chrome-justin-edwards-limit-088-129-rookie-geometric.jpg",
    "/user/shop/big/13829-1_13829-1-topps-chrome-justin-edwards-limit-088-129-rookie-geometric.jpg"]],
  ["aloha-8251097120943", ["1641747", 2024, "RA-HOL",
    "/products/2024-25-panini-revolution-ra-hol-daron-holmes-ii-auto10012725-ghj3n",
    "/s/files/1/0570/4820/3439/files/27691763-front.jpg",
    "/s/files/1/0570/4820/3439/files/27691763-back.jpg"]],
  ["sg106094", ["1631230", 2022, "18",
    "/dominick-barlow-topps-chrome-ote-base-set-2022-nr.-18-rookie-card/SG106094",
    "/thumbnail/35/c6/fc/1794462808/2026-09-02_202139-card_0015-front_579x800.jpg",
    "/thumbnail/44/4a/16/1794420508/2026-09-02_202139-card_0015-back_571x800.jpg"]],
  ["tn-9910", ["1631127", 2025, "TNS-HI",
    "/shop/basketball-nba-trading-cards-jersey-memorabilia/san-antonio-spurs-nba-tradenatics/harrison-ingram-2025-topps-notch-signatures-auto-signed-tns-hi-spurs-nm-mt/",
    "/wp-content/uploads/2026/06/ebay-608.jpg", "/wp-content/uploads/2026/06/ebay-609.jpg"]],
  ["taliko-16353230651724", ["1630311", 2026, "196",
    "/products/basketball-nba-pat-spencer-2025-26-topps-nba-flagship-2026-golden-state-warriors-196-trading-card-original",
    "/s/files/1/0978/9856/1868/files/AA66-040-rgl-F.png", "/s/files/1/0978/9856/1868/files/AA66-040-rgl-B.png"]],
  ["taliko-16422743966028", ["1630574", 2024, "RSI-AHK",
    "/products/basketball-nba-ariel-hukporti-rookie-2024-25-panini-prizm-basketball-rookie-signatures-new-york-knicks-rsi-ahk-trading-card-original",
    "/s/files/1/0978/9856/1868/files/AA92-008-rgl-F.png", "/s/files/1/0978/9856/1868/files/AA92-008-rgl-B.png"]],
  ["cardora-190", ["1643813", 2024, "13",
    "/en/proion/alpha-diallo-2024-25-panini-prizm-euroleague-13-orange-prizms-49",
    "/storage/uploads/listings/2026/04/GJxxUU1PTbm8s6zsGVECuErfcXXdlLp0Kc7qnBUb.webp",
    "/storage/uploads/listings/2026/04/zXhgooRPyTHIEtWmso3RPmYy6LaaVJxdO3tRUIks.webp"]],
]);

// Player pages can contain several prints. Only display the inspected spread.
const reviewedSpreads = new Map([
  ["gdc-30379", ["1643539", "299", "2026_topps_flagship_unprocessed-1794843254433-2.webp"]],
  ["gdc-31084", ["1642350", "81BK-TB", "unprocessed-1794848473908-2.webp"]],
  ["gdc-31103", ["1643530", "RC-12", "unprocessed-1794848549128-1.webp"]],
  ["gdc-31113", ["1643590", "81BK-FO", "unprocessed-1794848584831-1.webp"]],
  ["gdc-21323", ["202699", "124", "unprocessed-1793194710326-1.webp"]],
  ["gdc-31090", ["1642394", "RC-32", "unprocessed-1794848496405-4.webp"]],
  ["gdc-30299", ["1643547", "81BK-SD", "2026_topps_flagship_unprocessed-1794842996927-3.webp"]],
  ["gdc-31028", ["1643419", "NL-14", "unprocessed-1794848247862-2.webp"]],
  ["gdc-31110", ["1643413", "81BK-KW", "unprocessed-1794848568784-0.webp"]],
  ["gdc-30304", ["1643512", "RC-19", "2026_topps_flagship_unprocessed-1794843012076-1.webp"]],
  ["gdc-30305", ["1643538", "RC-28", "2026_topps_flagship_unprocessed-1794843013368-4.webp"]],
  ["gdc-31054", ["1643510", "81BKC-81", "unprocessed-1794848339846-4.webp"]],
  ["gdc-30284", ["1641759", "NL-39", "2026_topps_flagship_unprocessed-1794842947287-3.webp"]],
  ["gdc-32138", ["1630194", "SCBA-PR", "2025_topps_stadium-club_unprocessed-1796692516952-0.webp"]],
  ["gdc-31076", ["1643536", "GN-17", "unprocessed-1794848438108-4.webp"]],
  ["gdc-32468", ["1643588", "NL-32", "2025_topps_flagship_unprocessed-1796693771698-4.webp"]],
  ["gdc-32087", ["1626171", "83", "2025_topps_stadium-club_unprocessed-1796692310169-0.webp"]],
  ["gdc-31135", ["1643418", "NL-24", "unprocessed-1794848656129-2.webp"]],
  ["gdc-11688", ["1643018", "85", "2025_panini_donruss_unprocessed-1783477031270-4.webp"]],
  ["gdc-11573", ["1642884", "100", "2025_panini_donruss_unprocessed-1783304741918-4.webp"]],
]);

export class PhotoIntakeError extends Error {
  /** @param {string} code @param {string} message @param {number | null} status */
  constructor(code, message, status = null) {
    super(message);
    this.name = "PhotoIntakeError";
    this.code = code;
    this.status = status;
  }
}

function reject(code, message) { throw new PhotoIntakeError(code, message); }
function text(value, field, max = 600) {
  if (typeof value !== "string" || !value.trim() || value.length > max || /[\u0000-\u001f]/.test(value)) reject("invalid-field", `Invalid ${field}`);
  return value.trim();
}
function optionalText(value, field) { return value == null ? null : text(value, field, 200); }
function recordsOf(manifest, label) {
  const records = Array.isArray(manifest) ? manifest : manifest?.records;
  if (!Array.isArray(records)) reject("invalid-manifest", `${label} must contain a records array`);
  return records;
}
function timestamp(value) {
  const date = new Date(value ?? Date.now());
  if (!Number.isFinite(date.getTime())) reject("invalid-time", "Invalid verification time");
  return date.toISOString();
}
function safeUrl(value, field) {
  let url;
  try { url = new URL(text(value, field, 2048)); } catch { reject("invalid-url", `Invalid ${field}`); }
  if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash || url.search) reject("invalid-url", `Non-public or non-canonical ${field}`);
  return url;
}

export function validateImageUrl(value, sourceName) {
  const policy = SOURCE_POLICIES[sourceName];
  if (!policy) reject("unknown-source", "Unknown image source");
  const url = safeUrl(value, "image URL");
  if (!policy.imageHosts.includes(url.hostname) || !policy.imagePath.test(url.pathname)) reject("image-source-mismatch", "Image host/path does not belong to this source policy");
  if (url.hostname === cardPricerVault && !cardPricerVaultFile.test(url.pathname)) reject("image-source-mismatch", "Expected a public CardPricer card image");
  if (/placeholder|no[-_]?image|missing[-_]?image|default[-_]?image|avatar|headshot|\.svg$/i.test(decodeURIComponent(url.pathname))) reject("placeholder-image", "Placeholder or portrait image is not a card photo");
  return url.href;
}

/** Pure validation/whitelisting: untrusted price, insurance, owner and URL fields never spread. */
export function validateCandidate(row, roster, now = new Date().toISOString()) {
  if (!row || typeof row !== "object" || Array.isArray(row)) reject("invalid-record", "Candidate must be an object");
  const players = recordsOf(roster, "Roster");
  const personId = String(row.personId ?? "");
  if (!/^\d+$/.test(personId)) reject("invalid-player", "Invalid personId");
  const player = players.find((entry) => String(entry.personId) === personId);
  if (!player || normalizeName(text(row.playerName, "playerName")) !== normalizeName(player.name)) reject("player-mismatch", "Candidate name/personId must match the roster");
  const title = text(row.title, "title");
  const year = row.year;
  if (!Number.isInteger(year) || year < 1900 || year > new Date(timestamp(now)).getUTCFullYear()) reject("invalid-year", "Invalid or future card year");
  if (!new RegExp(`\\b${year}(?:\\b|-)`).test(title)) reject("year-mismatch", "Card year is absent from the source title");
  // PDRA-GN has two fabric swatches from one athlete. Keep all other multi-player guards.
  const identityTitle = row.sourceId === "hhl-84685ede0ce93003"
    ? title.replace("Prospect Dual Relic Autograph", "Prospect Relic Autograph")
    : title;
  const matched = matchPlayer({ title: identityTitle, year }, players);
  if (!matched || String(matched.personId) !== personId) reject("title-mismatch", "Source title does not uniquely identify this player and era");
  if (row.category != null && !/^basketball$/i.test(row.category)) reject("not-basketball", "Source category is not Basketball");
  if (row.cardType != null && !/^card$/i.test(row.cardType)) reject("not-card", "Source item is not a trading card");
  const cardNumber = text(String(row.cardNumber ?? ""), "cardNumber", 100).replace(/^#/, "");
  if (!/^[a-zA-Z0-9][a-zA-Z0-9-]*$/.test(cardNumber) || /^(?:NBA-|unknown$|none$|na$|n-a$)/i.test(cardNumber)) reject("invalid-card-number", "Missing or invented card number");
  const escapedNumber = cardNumber.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // An unlabelled number could be a grade or print run (PSA 10, /99), not a card number.
  if (!new RegExp(`(?:^|[\\s(])(?:#\\s*|(?:card(?:\\s+no\\.?|\\s+number)?|no\\.?)\\s+)${escapedNumber}(?=$|[\\s,;)])`, "i").test(title)) reject("card-number-mismatch", "Explicit card number is absent from the source title");
  const sourceName = row.sourceName ?? "Collector Crypt";
  const policy = SOURCE_POLICIES[sourceName];
  if (!policy) reject("unknown-source", "Source has no reviewed policy");
  const sourceUrl = safeUrl(row.sourceUrl, "source URL");
  if (sourceUrl.hostname !== policy.sourceHost || !policy.sourcePath.test(sourceUrl.pathname)) reject("source-url-mismatch", "Source URL is outside the reviewed catalogue");
  const sourceId = text(row.sourceId, "sourceId", 120);
  if (!policy.id.test(sourceId)) reject("invalid-source-id", "Source ID is invalid");
  if (sourceName === "CardPricer") {
    const uuid = sourceId.replace(/^cardpricer-/, "");
    if (uuid !== sourceUrl.pathname.split("/").at(-1)) reject("source-id-mismatch", "Wrong CardPricer detail link");
    for (const value of [row.imageUrl, row.fullImageUrl, row.backImageUrl].filter(Boolean)) {
      const image = safeUrl(value, "image URL");
      if (image.hostname === cardPricerVault && cardPricerVaultFile.exec(image.pathname)?.[1] !== uuid) reject("source-id-mismatch", "Wrong CardPricer image");
    }
  }
  if (sourceName === "HobbyScan" && sourceId !== `hobbyscan-${sourceUrl.pathname.split("/").at(-1)}`) reject("source-id-mismatch", "HobbyScan ID does not match the source page");
  if (row.id != null && row.id !== sourceId) reject("source-id-mismatch", "Record and source IDs disagree");
  if (row.sourceDocs != null && row.sourceDocs !== policy.docs) reject("source-docs-mismatch", "Unrecognized source documentation");
  const imageUrl = validateImageUrl(row.imageUrl, sourceName);
  // The article shows other Jacksons. Attachment 4641 is Quenton's Texas A&M
  // Silver Prizm. Only its front was published. 2024 is the article date.
  if (sourceName === "Hoops Hobby" &&
      (personId !== "1631245" || year !== 2022 || cardNumber !== "CP-QJA" ||
       row.set !== "Panini Prizm Draft Picks College Penmanship" || row.parallel !== "Silver Prizm" ||
       row.autographed !== true || row.grade != null || row.gradingCompany != null ||
       row.backImageUrl != null || (row.fullImageUrl ?? imageUrl) !== imageUrl)) {
    reject("source-id-mismatch", "Unexpected identity or reverse for the Hoops Hobby front");
  }
  // The Czech archive shows several players together. Only 4a depicts
  // Krejčí. The checklist identifies the number, but not this print run.
  if (sourceName === "Sportovní archiv Zálesí" &&
      (personId !== "1630249" || year !== 2021 || cardNumber !== "NPS-VIT" ||
       row.set !== "Panini Chronicles National Pride Signatures" ||
       title !== "2021-22 Panini Chronicles National Pride Signatures #NPS-VIT Vít Krejčí" ||
       row.autographed !== true || row.grade != null || row.gradingCompany != null ||
       row.parallel != null || row.backImageUrl != null || (row.fullImageUrl ?? imageUrl) !== imageUrl)) {
    reject("source-id-mismatch", "Unexpected identity or variant for the Krejčí front");
  }
  if (sourceName === "MK Cards" &&
      (title !== "2021-22 - Tamar Bates - Bowman Chrome University Pink Refractors - #39" ||
       row.set !== "Bowman Chrome University" || row.parallel !== "Pink Refractor" ||
       row.autographed || row.grade != null || row.gradingCompany != null)) {
    reject("source-id-mismatch", "Unexpected MK Cards checklist entry or variant");
  }
  if (sourceName === "Sports Stuff Hub" &&
      (title !== "2022-23 Leaf Vivid Arthur Kaluma Inside Painting Autographs #IP-AK1" ||
       row.set !== "Leaf Vivid Inside Painting Autographs" || row.parallel !== "White" ||
       row.autographed !== true || row.grade != null || row.gradingCompany != null)) {
    reject("source-id-mismatch", "Unexpected identity or variant for the Kaluma autograph");
  }
  if (reviewedPairs.has(sourceId) || [
    "Tradenatics", "Taliko", "Cardora", "Aloha Card Shop", "Cardsnation.cz", "CardEmpire",
    "Big Apple Collects", "Hobby House London", "Card Hunter Collectibles", "Sports Stuff Hub",
  ].includes(sourceName)) {
    const expected = reviewedPairs.get(sourceId);
    const pair = [personId, year, cardNumber, sourceUrl.pathname, new URL(imageUrl).pathname,
      row.backImageUrl && new URL(validateImageUrl(row.backImageUrl, sourceName)).pathname];
    if (!expected || pair.some((value, i) => value !== expected[i]) || (row.fullImageUrl ?? imageUrl) !== imageUrl) {
      reject("source-id-mismatch", "Unreviewed scan pair");
    }
  }
  if (sourceName === "Sammelgeist" && !reviewedPairs.has(sourceId)) {
    const [, slug, sku] = sourceUrl.pathname.split("/");
    const playerSlug = normalizeName(player.name).replaceAll(" ", "-");
    const file = sourceId + "-" + slug.replace("nr.-", "nr-");
    const matchesSide = (url, side) => url && new URL(validateImageUrl(url, sourceName))
      .pathname.split("/").at(-1).replace(/_\d{3}x800\.jpg$/, "") === file + "-" + side;
    if (sourceId !== sku.toLowerCase() || !slug.startsWith(playerSlug + "-topps-") ||
        !slug.includes("-base-set-" + year) || !slug.endsWith("-nr.-" + cardNumber) ||
        !matchesSide(imageUrl, "front") || !matchesSide(row.backImageUrl, "back") ||
        (row.fullImageUrl ?? imageUrl) !== imageUrl) {
      reject("source-id-mismatch", "Sammelgeist SKU, player and both card sides must agree");
    }
  }
  if (sourceName === "Grumpy Dad Cards") {
    // Each reviewed original is a single spread. Its two halves must stay paired.
    const slug = sourceUrl.pathname.split("/").at(-2);
    const compact = (value) => normalizeName(value).replaceAll(" ", "");
    const [owner, number, filename] = reviewedSpreads.get(sourceId) ?? [];
    if (personId !== owner || cardNumber !== number || new URL(imageUrl).pathname !== "/cards/" + filename ||
        !compact(title).startsWith(compact(slug) + year) ||
        row.backImageUrl !== imageUrl || (row.fullImageUrl ?? imageUrl) !== imageUrl) {
      reject("source-id-mismatch", "Expected the player's original two-sided scan");
    }
  }
  if (sourceName === "Singlecards.eu") {
    const slug = sourceUrl.pathname.split("/").at(-2);
    const [series, identity] = slug.split("-basketball-");
    const expectedPath = "/wp-content/uploads/" + year + "/basketball/" + series + "-basketball/" + slug + "-front.jpg";
    if (!series.startsWith(year + "-") || identity.split("-")[0].replace(/^0+(?=\d)/, "") !== cardNumber ||
        !normalizeName(title).replaceAll(" ", "").endsWith(identity.slice(identity.indexOf("-") + 1).replaceAll("-", "")) ||
        new URL(imageUrl).pathname !== expectedPath || (row.fullImageUrl ?? imageUrl) !== imageUrl || row.backImageUrl != null) {
      reject("source-id-mismatch", "Singlecards product and original front must agree");
    }
  }
  return {
    id: sourceId, sourceId, personId, playerName: player.name, title, year,
    set: text(row.set, "set", 250), cardNumber,
    parallel: optionalText(row.parallel, "parallel"), grade: optionalText(row.grade, "grade"),
    gradingCompany: optionalText(row.gradingCompany, "gradingCompany"), autographed: row.autographed === true,
    imageUrl, fullImageUrl: validateImageUrl(row.fullImageUrl ?? imageUrl, sourceName),
    backImageUrl: row.backImageUrl == null ? null : validateImageUrl(row.backImageUrl, sourceName),
    sourceUrl: sourceUrl.href, sourceName, sourceDocs: policy.docs,
  };
}

/** Fully decodes every pixel; metadata or a resized thumbnail alone are insufficient. */
export async function decodeImageBytes(bytes) {
  const sharp = createRequire(import.meta.resolve("next"))("sharp");
  const options = { failOn: "warning", limitInputPixels: 25_000_000, animated: false };
  const metadata = await sharp(bytes, options).metadata();
  if (!["jpeg", "png", "webp", "avif", "heif", "tiff"].includes(metadata.format) || (metadata.pages ?? 1) > 1) reject("invalid-image-format", "Expected a non-animated raster card scan");
  if (!metadata.width || !metadata.height || metadata.width < 200 || metadata.height < 250) reject("image-too-small", "Card image must be at least 200 × 250 pixels");
  const { data, info } = await sharp(bytes, options).raw().toBuffer({ resolveWithObject: true });
  if (data.length !== info.width * info.height * info.channels) reject("incomplete-image", "Image pixel buffer is incomplete");
  return { width: info.width, height: info.height };
}

export async function verifyRemoteImage(url, sourceName, { fetchImpl = globalThis.fetch, maxBytes = 20_000_000, decode = decodeImageBytes } = {}) {
  const allowedUrl = validateImageUrl(url, sourceName);
  const response = await fetchImpl(allowedUrl, {
    method: "GET", redirect: "error", credentials: "omit", signal: AbortSignal.timeout(20_000),
    headers: { Accept: "image/avif,image/webp,image/png,image/jpeg", "User-Agent": "NucleusCards-ReviewedPhotoIntake/1.0" },
  });
  if (response.status === 429 || response.status === 403) throw new PhotoIntakeError("source-stopped", `HTTP ${response.status}: source stopped without retry`, response.status);
  if (!response.ok) throw new PhotoIntakeError("image-http-error", `Image HTTP ${response.status}`, response.status);
  if (response.redirected || (response.url && response.url !== allowedUrl)) reject("image-redirect", "Image response unexpectedly redirected");
  const mime = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!/^image\/(?:jpeg|png|webp|avif|heif|tiff)$/.test(mime) && mime !== "application/octet-stream") reject("image-content-type", "Response is not an approved raster image");
  if (Number(response.headers.get("content-length")) > maxBytes) { await response.body?.cancel(); reject("image-too-large", "Image exceeds byte limit"); }
  if (!response.body) reject("empty-image", "Empty image response");
  const chunks = [];
  let length = 0;
  const reader = response.body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) { await reader.cancel(); reject("image-too-large", "Image exceeds byte limit"); }
      chunks.push(Buffer.from(value));
    }
  } finally { reader.releaseLock(); }
  return decode(Buffer.concat(chunks));
}

/**
 * Attach a reverse only to the exact physical card already on display.
 * Pass the publicNft card object, never pick a reverse by player or set alone.
 * A changed front requires a separate review and an explicit front update first.
 */
export async function attachCollectorBack(record, card, {
  verifyImage = verifyRemoteImage, now = new Date().toISOString(),
} = {}) {
  const source = "Collector Crypt";
  const { frontM, backM, cardId } = card?.images ?? {};
  if ((record.sourceName ?? source) !== source || record.backImageUrl ||
      !record.sourceId || record.id !== record.sourceId || cardId !== record.id || card?.id !== record.id ||
      card.type !== "Card" || card.category !== "Basketball" ||
      record.sourceUrl !== "https://collectorcrypt.com/assets/solana/" + card.nftAddress ||
      record.cardNumber !== card.serial || record.year !== card.year || record.title !== card.itemName ||
      record.set !== card.set || record.parallel !== card.parallel || frontM !== record.imageUrl) {
    reject("source-id-mismatch", "The public card must match the existing single-sided scan");
  }
  for (const url of [frontM, backM]) {
    if (!/^https:\/\/d1xpxki1g4htqu\.cloudfront\.net\/[\w-]{43}$/.test(url) || validateImageUrl(url, source) !== url) {
      reject("invalid-url", "Expected a Collector Crypt medium scan");
    }
  }
  if (frontM === backM || record.fullImageUrl === backM) reject("duplicate-side", "Back cannot repeat a front");
  const front = await verifyImage(frontM, source);
  if (front.width !== record.width || front.height !== record.height) reject("front-changed", "Review changed front dimensions");
  await verifyImage(backM, source);
  return { ...record, backImageUrl: backM, checkedAt: timestamp(now) };
}

/** In-memory merge, with an injected verifier for deterministic offline tests. */
export async function mergeReviewedPhotos(existing, candidates, roster, {
  verifyImage = verifyRemoteImage, now = new Date().toISOString(),
  delayMs = verifyImage === verifyRemoteImage ? 350 : 0,
  sleep = (milliseconds) => new Promise((done) => setTimeout(done, milliseconds)),
} = {}) {
  const previous = recordsOf(existing, "Existing manifest");
  const incoming = recordsOf(candidates, "Candidate manifest");
  const players = recordsOf(roster, "Roster");
  const checkedAt = timestamp(now);
  if (!Number.isInteger(delayMs) || delayMs < 0 || delayMs > 60_000) reject("invalid-delay", "Image request delay must be 0..60000 ms");
  if (new Set(players.map((player) => String(player.personId))).size !== players.length) reject("invalid-roster", "Roster contains duplicate player IDs");
  const records = structuredClone(previous);
  const covered = new Set(previous.map((row) => String(row.personId)));
  const sourceIds = new Set(previous.map((row) => row.sourceId));
  if (covered.size !== previous.length || sourceIds.size !== previous.length) reject("invalid-existing", "Existing manifest has duplicate player or source IDs; nothing changed");
  const added = [], rejected = [], skipped = [], stoppedSources = new Set();
  const lastRequestAt = new Map();
  const verifyWithSpacing = async (url, sourceName) => {
    const last = lastRequestAt.get(sourceName);
    const wait = last == null ? 0 : Math.max(0, delayMs - (Date.now() - last));
    if (wait) await sleep(wait);
    lastRequestAt.set(sourceName, Date.now());
    return verifyImage(url, sourceName);
  };
  for (const row of incoming) {
    const identity = { personId: row?.personId ?? null, sourceId: row?.sourceId ?? null, playerName: row?.playerName ?? null };
    if (covered.has(String(row?.personId))) { skipped.push({ ...identity, code: "already-covered" }); continue; }
    try {
      const candidate = validateCandidate(row, players, checkedAt);
      if (sourceIds.has(candidate.sourceId)) reject("duplicate-source-id", "Source ID is already assigned to another player");
      if (stoppedSources.has(candidate.sourceName)) reject("source-stopped", "Earlier 403/429 stopped this source; request not made");
      const dimensions = await verifyWithSpacing(candidate.imageUrl, candidate.sourceName);
      // Any retained alternate image also needs a complete decode before publication.
      for (const url of new Set([candidate.fullImageUrl, candidate.backImageUrl].filter((value) => value && value !== candidate.imageUrl))) await verifyWithSpacing(url, candidate.sourceName);
      if (!Number.isInteger(dimensions?.width) || !Number.isInteger(dimensions?.height) || dimensions.width < 200 || dimensions.height < 250) reject("invalid-dimensions", "Verifier did not return valid decoded dimensions");
      const record = { ...candidate, width: dimensions.width, height: dimensions.height, checkedAt };
      records.push(record);
      covered.add(record.personId);
      sourceIds.add(record.sourceId);
      added.push({ ...identity, sourceName: record.sourceName });
    } catch (error) {
      const sourceName = row?.sourceName ?? "Collector Crypt";
      if (error?.status === 429 || error?.status === 403) stoppedSources.add(sourceName);
      rejected.push({ ...identity, sourceName, code: error?.code ?? "image-validation-failed", message: error instanceof Error ? error.message : "Validation failed" });
    }
  }
  const missing = players.filter((player) => !covered.has(String(player.personId))).map((player) => ({ personId: String(player.personId), name: player.name }));
  const report = {
    checkedAt, previous: previous.length, candidateCount: incoming.length,
    added: added.length, rejected: rejected.length, skipped: skipped.length,
    total: records.length, rosterPlayers: players.length,
    coveredPlayers: players.length - missing.length, missing: missing.length,
    stoppedSources: [...stoppedSources], additions: added, failures: rejected,
    skippedCandidates: skipped, missingPlayers: missing,
  };
  const base = Array.isArray(existing) ? {} : structuredClone(existing);
  return { manifest: { ...base, fetchedAt: checkedAt, records, intakeReport: report }, report };
}

export function parseArguments(args) {
  const config = { existing: null, candidates: null, roster: null, output: null, delayMs: 350 };
  let hasDelay = false;
  for (let index = 0; index < args.length; index++) {
    if (args[index] === "--delay-ms") {
      if (hasDelay || !/^\d+$/.test(args[index + 1] ?? "")) reject("invalid-arguments", "Invalid --delay-ms");
      config.delayMs = Number(args[++index]);
      hasDelay = true;
      if (config.delayMs < 350 || config.delayMs > 60_000) reject("invalid-delay", "CLI delay must be 350..60000 ms");
      continue;
    }
    const name = args[index].replace(/^--/, "");
    if (!["existing", "candidates", "roster", "output"].includes(name) || !args[index].startsWith("--") || !args[index + 1] || args[index + 1].startsWith("--") || config[name]) reject("invalid-arguments", `Invalid argument: ${args[index]}`);
    config[name] = resolve(args[++index]);
  }
  if (!config.existing || !config.candidates || !config.roster) reject("invalid-arguments", "Required: --existing --candidates --roster; optional: --output (new file only)");
  if (config.output && [config.existing, config.candidates, config.roster].includes(config.output)) reject("unsafe-output", "Output cannot replace an input file");
  return config;
}

export async function main(args = process.argv.slice(2)) {
  const config = parseArguments(args);
  const inputs = await Promise.all([config.existing, config.candidates, config.roster].map((path) => realpath(path)));
  if (config.output) {
    const resolvedOutput = resolve(await realpath(dirname(config.output)), config.output.split("/").at(-1));
    if (inputs.includes(resolvedOutput)) reject("unsafe-output", "Output resolves to an input file");
    const exists = await lstat(config.output).then(() => true).catch((error) => { if (error.code === "ENOENT") return false; throw error; });
    if (exists) reject("EEXIST", "Output already exists; no image requests made and no file replaced");
  }
  const manifests = await Promise.all(inputs.map(async (path) => JSON.parse(await readFile(path, "utf8"))));
  const result = await mergeReviewedPhotos(...manifests, { delayMs: config.delayMs });
  // Exclusive creation prevents replacing an old manifest, even through a symlink.
  if (config.output) await writeFile(config.output, JSON.stringify(result.manifest, null, 2) + "\n", { flag: "wx" });
  console.log(JSON.stringify({ dryRun: !config.output, output: config.output, ...result.report }, null, 2));
  return result;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
