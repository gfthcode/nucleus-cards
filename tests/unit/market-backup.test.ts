import { describe, it, expect } from "vitest";
import { initialFilters } from "@/lib/market-browser";
import {
  backupFormat,
  mergeLocal,
  parseBackup,
  previewLocal,
  readLocal,
  serializeLocal,
  starsKey,
  viewsKey,
} from "@/lib/market-backup";

function fixture(block = false) {
  const map = new Map([
    [starsKey, '["photo-A"]'],
    [viewsKey, JSON.stringify([{ name: "Wemby", id: "1", query: "Wemby" }])],
  ]);
  const storage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (k === viewsKey && block) throw Error("space");
      map.set(k, v);
    },
    removeItem: (k: string) => map.delete(k),
  } as unknown as Storage;
  return { map, storage };
}
const allowed = new Set(["photo-A", "photo-B"]);
const example = JSON.stringify({
  format: backupFormat,
  stars: ["photo-A", "photo-B", "photo-X", "photo-B"],
  views: [
    { name: "Wemby", query: "Wemby" },
    {
      name: "SGA",
      id: "1",
      query: "SGA",
      notes: "private",
      url: "https://example.invalid",
    },
  ],
});
describe("market backup", () => {
  it("previews a deduplicated merge and keeps current IDs", () => {
    const { storage, map } = fixture();
    const saved = readLocal(storage),
      file = parseBackup(example);
    const preview = previewLocal(saved, file, allowed);
    expect(preview).toMatchObject({ addedStars: 1, addedViews: 1, skipped: 4 });
    expect(readLocal(storage)).toEqual(saved);
    mergeLocal(storage, saved, preview);
    expect(readLocal(storage)).toEqual(preview.combined);
    expect(preview.combined.views[0].id).toBe("1");
    expect(preview.combined.views[1].id).not.toBe("1");
    expect(map.get(viewsKey)).not.toMatch(/private|example.invalid/);
    expect(previewLocal(preview.combined, file, allowed)).toMatchObject({
      addedStars: 0,
      addedViews: 0,
    });
  });
  it("never overwrites a changed local list and restores after quota failure", () => {
    const { storage, map } = fixture(true);
    const initial = readLocal(storage),
      plan = previewLocal(initial, parseBackup(example), allowed);
    expect(() => mergeLocal(storage, initial, plan)).toThrow("space");
    expect(readLocal(storage)).toEqual(initial);
    map.set(starsKey, "[]");
    expect(() => mergeLocal(storage, initial, plan)).toThrow("changed");
    expect(map.get(starsKey)).toBe("[]");
  });
  it("drops folder IDs and unknown fields, rejects oversized or non-market data", () => {
    const { storage } = fixture();
    const file = serializeLocal(readLocal(storage));
    expect(file).not.toContain('"id"');
    expect(parseBackup(file).views[0].name).toBe("Wemby");
    for (const input of [
      "invalid",
      "{}",
      JSON.stringify({ format: "nucleus-collector-v1", stars: [], views: [] }),
      example.replace("photo-B", "/login"),
      example + " ".repeat(262145),
    ]) {
      expect(() => parseBackup(input)).toThrow();
    }
  });
  it("never displaces filters to fit imports", () => {
    const saved = {
      stars: [],
      views: Array.from({ length: 8 }, (_, i) => ({
        ...initialFilters,
        name: "Saved " + i,
        id: String(i),
      })),
    };
    const plan = previewLocal(saved, parseBackup(example), allowed);
    expect(plan.addedViews).toBe(0);
    expect(plan.combined.views).toEqual(saved.views);
  });
});
