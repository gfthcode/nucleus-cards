import type { SupabaseClient } from "@supabase/supabase-js";
import { getCard, getPlayer } from "@/lib/demo-data";

// Export only the collector ledger. Do not include login identity, free-form notes,
// billing fields, research sessions, uploads or storage URLs.
const columns = {
  collections: ["name", "is_public", "created_at"],
  collection_items: [
    "card_id",
    "quantity",
    "grade",
    "purchase_price",
    "purchase_currency",
    "purchase_date",
    "created_at",
  ],
  portfolio_positions: [
    "card_id",
    "quantity",
    "purchase_price",
    "purchase_currency",
    "purchase_date",
    "fees",
    "shipping",
    "tax",
    "grading_cost",
    "created_at",
  ],
  watchlist_items: ["card_id", "target_price", "created_at"],
  price_alerts: [
    "card_id",
    "condition_type",
    "target_value",
    "enabled",
    "created_at",
  ],
} as const;
type Table = keyof typeof columns;
type Row = Record<string, unknown>;
const pageSize = 200;
const maxRows = 10000;
export class ExportLimit extends Error {}
async function readRows(client: SupabaseClient, owner: string, name: Table) {
  const rows: Row[] = [];
  const ids = new Set<string>();
  const fields = ["id", "user_id", ...columns[name]];
  if (name === "collection_items") fields.push("collection_id");
  let expected: number | undefined;
  do {
    const start = rows.length;
    const result = await client
      .from(name)
      .select(fields.join(","), { count: "exact" })
      .eq("user_id", owner)
      .order("id", { ascending: true })
      .range(start, start + pageSize - 1);
    const page: unknown = result.data;
    if (
      result.error ||
      !Array.isArray(page) ||
      result.count === null ||
      !Number.isSafeInteger(result.count) ||
      result.count < 0
    )
      throw new Error("read");
    if (result.count > maxRows) throw new ExportLimit();
    expected ??= result.count;
    if (
      result.count !== expected ||
      start + page.length > expected ||
      (!page.length && start !== expected)
    )
      throw new Error("changed");
    for (const row of page) {
      if (
        !row ||
        typeof row.id !== "string" ||
        row.user_id !== owner ||
        ids.has(row.id) ||
        fields.some((key) => !Object.hasOwn(row, key))
      )
        throw new Error("row");
      ids.add(row.id);
      rows.push(row);
    }
  } while (rows.length < expected);
  return rows;
}
export async function collectorExport(client: SupabaseClient, owner: string) {
  if (!owner) throw new Error("identity");
  const names = Object.keys(columns) as Table[];
  const batches = await Promise.all(
    names.map((name) => readRows(client, owner, name)),
  );
  const folderKeys = new Map(
    batches[names.indexOf("collections")].map((row, i) => [row.id, i + 1]),
  );
  const cardIds = new Set<string>();
  const data = Object.fromEntries(
    names.map((name, i) => [
      name,
      batches[i].map((row) => {
        const item = Object.fromEntries(
          columns[name].map((key) => [key, row[key]]),
        );
        if (name === "collections" || name === "collection_items") {
          const k = folderKeys.get(
            name === "collections" ? row.id : row.collection_id,
          );
          if (!k) throw new Error("folder");
          item.folder = k;
        }
        if (typeof item.card_id === "string") cardIds.add(item.card_id);
        return item;
      }),
    ]),
  );
  const catalogue = [...cardIds].map((id) => {
    const card = getCard(id);
    if (!card) return { id, matched: false };
    const player = getPlayer(card.playerId);
    return {
      id,
      matched: true,
      demo: !!card.demo,
      player: player?.name ?? null,
      year: card.releaseYear,
      brand: card.brand,
      set: card.productLine,
      number: card.cardNumber,
      parallel: card.parallel,
      grader: card.gradingCompany ?? null,
      grade: card.grade ?? null,
    };
  });
  const body = JSON.stringify({
    format: "nucleus-collector-v1",
    exportedAt: new Date().toISOString(),
    priceTargetCurrency: "CNY",
    ...data,
    catalogue,
  });
  if (new TextEncoder().encode(body).length > 3500000) throw new ExportLimit();
  return body;
}
