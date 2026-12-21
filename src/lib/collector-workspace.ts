import type { Currency } from "@/config/product";
import type { SupabaseClient } from "@supabase/supabase-js";

export const workspacePaths = {
  portfolio: "/portfolio",
  collection: "/collections",
  watchlist: "/watchlist",
  alerts: "/alerts",
} as const;
export type WorkspaceMode = keyof typeof workspacePaths;
export type CardOption = {
  id: string;
  label: string;
  text: string;
  number: string;
  demo: boolean;
  photo?: string;
};
export type Entry = {
  id: string;
  card_id: string;
  quantity?: number;
  purchase_price?: number | null;
  purchase_currency?: Currency | null;
  target_price?: number | null;
  condition_type?: string;
  target_value?: number | null;
  enabled?: boolean;
};
export type Draft = {
  cardId: string;
  quantity: string;
  amount: string;
  currency: Currency;
};
type Store = { collectionId: string | null; entries: Entry[] };
const table = {
  portfolio: "portfolio_positions",
  collection: "collection_items",
  watchlist: "watchlist_items",
  alerts: "price_alerts",
} as const;
const fields: Record<WorkspaceMode, string> = {
  portfolio: "id,card_id,quantity,purchase_price,purchase_currency",
  collection: "id,card_id,quantity,purchase_price,purchase_currency",
  watchlist: "id,card_id,target_price",
  alerts: "id,card_id,condition_type,target_value,enabled",
} as const;
export type WorkspaceFailure =
  "signedOut" | "load" | "invalid" | "write" | "duplicate" | "delete";
export class WorkspaceError extends Error {
  constructor(public code: WorkspaceFailure) {
    super(code);
  }
}

export function getPayload(
  mode: WorkspaceMode,
  draft: Draft,
  options: CardOption[],
) {
  const { quantity, amount, currency, cardId } = draft;
  if (
    !options.some((opt) => opt.id === cardId) ||
    !["CNY", "HKD", "USD"].includes(currency)
  )
    throw new WorkspaceError("invalid");
  const value = amount === "" ? null : Number(amount);
  if (
    value !== null &&
    (!/^\d{1,12}(?:\.\d{1,2})?$/.test(amount) || !Number.isFinite(value))
  )
    throw new WorkspaceError("invalid");
  const card_id = cardId;
  if ((mode === "watchlist" || mode === "alerts") && currency !== "CNY")
    throw new WorkspaceError("invalid");
  if (mode === "watchlist") return { card_id, target_price: value };
  if (mode === "alerts") {
    if (value === null || value <= 0) throw new WorkspaceError("invalid");
    return {
      card_id,
      condition_type: "price_below",
      target_value: value,
      enabled: true,
    };
  }
  const count = Number(quantity);
  if (
    !/^[1-9]\d{0,9}$/.test(quantity) ||
    count > 2147483647 ||
    (mode === "portfolio" && value === null)
  )
    throw new WorkspaceError("invalid");
  return {
    card_id,
    quantity: count,
    purchase_price: value,
    purchase_currency: currency,
  };
}

export function formatAmount(
  value: number | null | undefined,
  currency: Currency | null | undefined,
  en: boolean,
) {
  if (value == null || !Number.isFinite(value))
    return en ? "Not set" : "未设置";
  return (
    (currency ?? (en ? "Currency unknown" : "币种未记录")) +
    " " +
    value.toLocaleString(en ? "en-US" : "zh-CN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}
export function priceRule(entry: Entry, en: boolean) {
  const value = entry.target_value;
  switch (entry.condition_type) {
    case "price_above":
      return (en ? "Above " : "高于 ") + formatAmount(value, "CNY", en);
    case "price_below":
      return (en ? "Below " : "低于 ") + formatAmount(value, "CNY", en);
    case "daily_change":
      return (en ? "Daily change " : "单日变动 ") + (value ?? "–") + "%";
    case "volume_spike":
      return (en ? "Volume spike " : "成交量变动 ") + (value ?? "–");
    case "new_sale":
      return en ? "New sale" : "新成交";
    default:
      return en ? "Existing rule" : "原有规则";
  }
}

function isEntry(row: unknown): row is Entry {
  if (!row || typeof row !== "object" || !("id" in row) || !("card_id" in row))
    return false;
  return (
    typeof row.id === "string" &&
    row.id.length > 0 &&
    typeof row.card_id === "string" &&
    row.card_id.length > 0 &&
    (!("quantity" in row) || Number.isSafeInteger(row.quantity)) &&
    (!("purchase_currency" in row) ||
      row.purchase_currency == null ||
      row.purchase_currency === "CNY" ||
      row.purchase_currency === "HKD" ||
      row.purchase_currency === "USD") &&
    (!("enabled" in row) || typeof row.enabled === "boolean") &&
    (!("condition_type" in row) || typeof row.condition_type === "string") &&
    (!("target_value" in row) ||
      row.target_value == null ||
      Number.isFinite(row.target_value)) &&
    (!("target_price" in row) ||
      row.target_price == null ||
      Number.isFinite(row.target_price)) &&
    (!("purchase_price" in row) ||
      row.purchase_price == null ||
      Number.isFinite(row.purchase_price))
  );
}

export async function verifyOwner(client: SupabaseClient, owner: string) {
  const { data, error } = await client.auth.getUser();
  if (error || !owner || data.user?.id !== owner)
    throw new WorkspaceError("signedOut");
}
async function privateCollection(client: SupabaseClient, owner: string) {
  const res = await client
    .from("collections")
    .select("id")
    .eq("user_id", owner)
    .eq("is_public", false)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (res.error) throw new WorkspaceError("load");
  return res.data?.id as string | undefined;
}
export async function loadWorkspace(
  client: SupabaseClient,
  owner: string,
  mode: WorkspaceMode,
): Promise<Store> {
  await verifyOwner(client, owner);
  const collectionId =
    mode === "collection" ? await privateCollection(client, owner) : null;
  if (mode === "collection" && !collectionId)
    return { collectionId: null, entries: [] };
  let query = client
    .from(table[mode])
    .select(fields[mode])
    .eq("user_id", owner);
  if (collectionId) query = query.eq("collection_id", collectionId);
  const result = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  const entries: unknown = result.data;
  if (result.error || !Array.isArray(entries) || !entries.every(isEntry))
    throw new WorkspaceError("load");
  return {
    collectionId: collectionId ?? null,
    entries,
  };
}
export async function saveEntry(
  client: SupabaseClient,
  owner: string,
  mode: WorkspaceMode,
  draft: Draft,
  options: CardOption[],
  collectionId: string | null,
): Promise<{ entry: Entry; collectionId: string | null }> {
  const payload = getPayload(mode, draft, options);
  await verifyOwner(client, owner);
  if (mode === "collection") {
    // Resolve again on an explicit save so a missing initial folder never blocks submission.
    const active = await privateCollection(client, owner);
    if (collectionId && collectionId !== active)
      throw new WorkspaceError("load");
    collectionId = active ?? null;
    if (!collectionId) {
      const created = await client
        .from("collections")
        .insert({ user_id: owner, name: "My Collection", is_public: false })
        .select("id")
        .single();
      if (created.error || !created.data?.id) throw new WorkspaceError("write");
      collectionId = created.data.id;
    }
  }
  // RLS verifies an explicit owner as well as the selected folder. A tab switching
  // accounts mid-request must not save an old form into the newly signed-in account.
  const row: Omit<Entry, "id"> & {
    user_id: string;
    collection_id?: string | null;
  } = {
    ...payload,
    user_id: owner,
    ...(mode === "collection" ? { collection_id: collectionId } : {}),
  };
  const res = await client
    .from(table[mode])
    .insert(row)
    .select(fields[mode])
    .single();
  if (res.error?.code === "23505") throw new WorkspaceError("duplicate");
  if (res.error || !isEntry(res.data) || res.data.card_id !== draft.cardId)
    throw new WorkspaceError("write");
  return { entry: res.data, collectionId };
}
export async function removeEntry(
  client: SupabaseClient,
  owner: string,
  mode: WorkspaceMode,
  id: string,
) {
  await verifyOwner(client, owner);
  const res = await client
    .from(table[mode])
    .delete()
    .eq("user_id", owner)
    .eq("id", id)
    .select("id")
    .single();
  if (res.error || res.data?.id !== id) throw new WorkspaceError("delete");
}
