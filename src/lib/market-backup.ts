import {
  cleanFilters,
  readSavedViews,
  viewLimit,
  type Filters,
} from "./market-browser";

export const starsKey = "nucleus-market-stars-v1";
export const viewsKey = "nucleus-market-saved-views";
export const backupFormat = "nucleus-market-v1";
export const maxBackupBytes = 262144;
export { viewLimit };
type LocalView = Filters & { name: string; id: string };
type ExportView = Filters & { name: string };
type Saved = { stars: string[]; views: LocalView[] };
type Backup = { stars: string[]; views: ExportView[] };
export function readStars(raw: string | null): string[] {
  try {
    const list: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(list)
      ? [...new Set(list.filter((id) => typeof id === "string"))]
      : [];
  } catch {
    return [];
  }
}
export function readLocal(storage: Storage): Saved {
  return {
    stars: readStars(storage.getItem(starsKey)),
    views: readSavedViews(storage.getItem(viewsKey)),
  };
}
function cleaned({ name, ...fields }: ExportView): ExportView {
  return { ...cleanFilters(fields), name: name.trim().slice(0, 48) };
}
export function serializeLocal(current: Saved) {
  return JSON.stringify(
    {
      format: backupFormat,
      stars: current.stars,
      views: current.views.map(cleaned),
    },
    null,
    2,
  );
}
export function parseBackup(text: string): Backup {
  if (new TextEncoder().encode(text).length > maxBackupBytes)
    throw new Error("size");
  const value = JSON.parse(text);
  if (
    !value ||
    value.format !== backupFormat ||
    !Array.isArray(value.stars) ||
    value.stars.length > 2000 ||
    !value.stars.every(
      (v: unknown) =>
        typeof v === "string" &&
        /^(?:photo-[A-Za-z0-9_-]{1,80}|[0-9]{1,8})$/.test(v),
    ) ||
    !Array.isArray(value.views) ||
    value.views.length > viewLimit ||
    !value.views.every(
      (v: unknown) =>
        v &&
        typeof v === "object" &&
        "name" in v &&
        typeof v.name === "string" &&
        !!v.name.trim() &&
        v.name.length <= 48,
    )
  )
    throw new Error("format");
  return { stars: value.stars, views: value.views.map(cleaned) };
}
export function previewLocal(
  saved: Saved,
  imported: Backup,
  allowed: ReadonlySet<string>,
) {
  const stars = new Set(saved.stars);
  for (const id of imported.stars) if (allowed.has(id)) stars.add(id);
  const views = saved.views.slice();
  const seen = new Set(views.map((v) => JSON.stringify(cleaned(v))));
  const taken = new Set(views.map((v) => v.id));
  let next = 0;
  for (const v of imported.views) {
    if (views.length >= viewLimit) break;
    const clean = cleaned(v),
      key = JSON.stringify(clean);
    if (seen.has(key)) continue;
    seen.add(key);
    while (taken.has("import-" + next)) next++;
    const id = "import-" + next++;
    taken.add(id);
    views.push({ ...clean, id });
  }
  const addedStars = stars.size - saved.stars.length;
  const addedViews = views.length - saved.views.length;
  return {
    addedStars,
    addedViews,
    skipped:
      imported.stars.length + imported.views.length - addedStars - addedViews,
    combined: { stars: [...stars], views },
  };
}
export function mergeLocal(
  storage: Storage,
  expected: Saved,
  plan: ReturnType<typeof previewLocal>,
) {
  const rawStars = storage.getItem(starsKey);
  const rawViews = storage.getItem(viewsKey);
  if (JSON.stringify(readLocal(storage)) !== JSON.stringify(expected))
    throw new Error("changed");
  // A corrupt or future storage format must not be silently overwritten.
  if (
    (plan.addedStars &&
      rawStars !== null &&
      (!Array.isArray(JSON.parse(rawStars)) ||
        JSON.parse(rawStars).length !== expected.stars.length)) ||
    (plan.addedViews &&
      rawViews !== null &&
      (!Array.isArray(JSON.parse(rawViews)) ||
        JSON.parse(rawViews).length !== expected.views.length))
  )
    throw new Error("storage");
  const next = JSON.stringify(plan.combined.stars);
  if (plan.addedStars) storage.setItem(starsKey, next);
  try {
    if (plan.addedViews)
      storage.setItem(viewsKey, JSON.stringify(plan.combined.views));
  } catch (error) {
    if (plan.addedStars && storage.getItem(starsKey) === next) {
      if (rawStars === null) storage.removeItem(starsKey);
      else storage.setItem(starsKey, rawStars);
    }
    throw error;
  }
}
