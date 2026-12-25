// These are explicit name variants, not a general suffix-removal rule.
// Never collapse Tim Hardaway Jr., Gary Payton II, Kenyon Martin Jr., etc.
const NAME_GROUPS = [
  ["Stephen Curry", "Steph Curry"],
  ["Alex Sarr", "Alexandre Sarr"],
  ["Nic Claxton", "Nicolas Claxton"],
  ["Cameron Thomas", "Cam Thomas"],
  ["Cameron Whitmore", "Cam Whitmore"],
  ["Herbert Jones", "Herb Jones"],
  ["Nicolas Batum", "Nic Batum"],
  ["GG Jackson", "GG Jackson II"],
  ["Bronny James", "Bronny James Jr."],
  ["Bobby Portis Jr.", "Bobby Portis"],
  ["Vladislav Goldin", "Vlad Goldin"],
  ["Jimmy Butler III", "Jimmy Butler"],
  ["Tre Johnson", "Tre Johnson III"],
  ["P.J. Washington", "PJ Washington Jr."],
];
const NAME_KEY_CACHE = new Map();

export function normalizeName(value) {
  return String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[.’']/g, "").replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ").trim();
}

function nameKeys(name) {
  if (NAME_KEY_CACHE.has(name)) return NAME_KEY_CACHE.get(name);
  const normalized = normalizeName(name);
  const group = NAME_GROUPS.find((names) => names.some((n) => normalizeName(n) === normalized));
  const keys = new Set((group ?? [name]).map(normalizeName));
  NAME_KEY_CACHE.set(name, keys);
  return keys;
}

function yearOf(value) {
  const year = Number(value);
  return Number.isInteger(year) && year >= 1900 && year <= new Date().getFullYear() + 1 ? year : null;
}

function plausibleYear(card, player) {
  const year = yearOf(card.year);
  const draft = Number(player?.draftYear);
  // Permit genuine pre-draft college cards, but reject a parent's 1990s card.
  return year !== null && (!Number.isInteger(draft) || draft < 1947 || year >= draft - 4);
}

function disallowedTitle(title) {
  return /[a-z]\s*\/\s*[a-z]/i.test(title)
    || /\b(duals?|triple|combo talents|king.s court|rebound leaders|scoring leaders|autographed jersey|signed.*jersey|basketball signed|ticket|playmat)\b/i.test(title)
    || /\s(?:&|and|versus|vs\.?)\s/i.test(title);
}

export function matchPlayer(card, players) {
  if (!card.title || disallowedTitle(card.title)) return null;
  const title = ` ${normalizeName(card.title)} `;
  const matches = players.filter((p) => [...nameKeys(p.name)].some((key) => title.includes(` ${key} `)));
  return matches.length === 1 && plausibleYear(card, matches[0]) ? matches[0] : null;
}
