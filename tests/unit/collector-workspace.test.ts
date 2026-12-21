import { describe, it, expect } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  formatAmount,
  getPayload,
  loadWorkspace,
  priceRule,
  removeEntry,
  saveEntry,
  type Draft,
} from "@/lib/collector-workspace";
import { workspaceCards } from "@/lib/workspace-catalog";
import { matchesCardQuery } from "@/lib/market-browser";
import { safeReturnTo } from "@/lib/supabase/server";

const options = workspaceCards("en");
const wemby = options.find((o) => o.id === "photo-202609027C240427")!;
const draft: Draft = {
  cardId: wemby.id,
  quantity: "2",
  amount: "125.60",
  currency: "HKD",
};
const entry = {
  id: "row-1",
  card_id: wemby.id,
  quantity: 2,
  purchase_price: 125.6,
  purchase_currency: "HKD" as const,
};
type Result = { data: unknown; error?: { code: string } };
// Record the exact client operations. No network, credentials or real accounts.
function fixture(responses: Result[], id: string | null = "owner") {
  const calls: unknown[][] = [];
  const client = {
    auth: { getUser: async () => ({ data: { user: id ? { id } : null } }) },
    from(table: string) {
      calls.push(["from", table]);
      const chain: Record<string, unknown> = {};
      for (const op of [
        "select",
        "eq",
        "order",
        "limit",
        "insert",
        "delete",
        "single",
        "maybeSingle",
      ]) {
        chain[op] = (...args: unknown[]) => {
          calls.push([op, ...args]);
          return chain;
        };
      }
      chain.then = (resolve: (response: Result) => void) => {
        const response = responses.shift();
        if (!response) throw new Error("Unexpected request");
        resolve(response);
      };
      return chain;
    },
  } as unknown as SupabaseClient;
  return { client, calls };
}

describe("shared card identity and ledger values", () => {
  it("keeps photos and demos distinct in both languages", () => {
    const zh = workspaceCards("zh-CN");
    expect(wemby.label).toContain("Wembanyama");
    expect(wemby.photo).toMatch(/^https:/);
    expect(zh.find((o) => o.id === wemby.id)?.label).toContain("文班亚马");
    expect(zh.map((o) => o.id)).toEqual(options.map((o) => o.id));
    expect(zh.filter((o) => o.photo).length).toBeGreaterThanOrEqual(441);
    expect(
      zh
        .filter((o) => o.demo)
        .every((o) => !o.photo && o.label.includes("演示")),
    ).toBe(true);
    expect(
      options
        .filter(matchesCardQuery("ＳＧＡ"))
        .some((o) => o.label.includes("Gilgeous")),
    ).toBe(true);
    expect(
      options.filter(matchesCardQuery("文班亚马 #" + wemby.number)),
    ).toContain(wemby);
    expect(matchesCardQuery("#" + wemby.number + "00")(wemby)).toBe(false);
  });
  it("stores the original amount, preserves zero and does not guess missing values", () => {
    expect(getPayload("portfolio", draft, options)).toEqual({
      card_id: draft.cardId,
      quantity: 2,
      purchase_currency: "HKD",
      purchase_price: 125.6,
    });
    expect(
      getPayload("collection", { ...draft, amount: "" }, options),
    ).toMatchObject({ purchase_price: null });
    expect(
      getPayload(
        "watchlist",
        { ...draft, amount: "", currency: "CNY" },
        options,
      ),
    ).toEqual({ card_id: draft.cardId, target_price: null });
    expect(
      getPayload("alerts", { ...draft, currency: "CNY" }, options),
    ).toMatchObject({ target_value: 125.6, condition_type: "price_below" });
    expect(formatAmount(0, "HKD", false)).toBe("HKD 0.00");
    expect(formatAmount(125.6, "CNY", true)).toBe("CNY 125.60");
    expect(formatAmount(4, null, true)).toContain("Currency unknown");
    expect(formatAmount(undefined, "USD", false)).toBe("未设置");
    expect(
      priceRule(
        { ...entry, condition_type: "daily_change", target_value: 5 },
        true,
      ),
    ).toBe("Daily change 5%");
    expect(priceRule({ ...entry, condition_type: "new_sale" }, false)).toBe(
      "新成交",
    );
  });
  it("rejects invalid amounts, quantities, unknown identities and unsupported conversions", () => {
    for (const amount of [
      "",
      "1e5",
      "-1",
      "NaN",
      "1.235",
      "1000000000000.00",
      "  ",
    ]) {
      expect(() =>
        getPayload("portfolio", { ...draft, amount }, options),
      ).toThrow("invalid");
    }
    for (const quantity of ["", "-1", "1.5", "0", "2147483648"]) {
      expect(() =>
        getPayload("collection", { ...draft, quantity }, options),
      ).toThrow("invalid");
    }
    expect(() =>
      getPayload("alerts", { ...draft, amount: "0", currency: "CNY" }, options),
    ).toThrow("invalid");
    expect(() => getPayload("watchlist", draft, options)).toThrow("invalid");
    expect(() =>
      getPayload("portfolio", { ...draft, cardId: "not-in-catalog" }, options),
    ).toThrow("invalid");
  });
});
describe("owner bound reads and mutations", () => {
  it("reading an empty collection never creates a folder", async () => {
    const { client, calls } = fixture([{ data: null }]);
    expect(await loadWorkspace(client, "owner", "collection")).toEqual({
      collectionId: null,
      entries: [],
    });
    expect(calls).toContainEqual(["eq", "is_public", false]);
    expect(calls).toContainEqual(["eq", "user_id", "owner"]);
    expect(calls.some(([op]) => op === "insert")).toBe(false);
  });
  it("creates a first private collection only on explicit save and verifies the inserted row", async () => {
    const { client, calls } = fixture([
      { data: null },
      { data: { id: "private-1" } },
      { data: entry },
    ]);
    expect(
      await saveEntry(client, "owner", "collection", draft, options, null),
    ).toEqual({ entry, collectionId: "private-1" });
    expect(calls).toContainEqual([
      "insert",
      { name: "My Collection", user_id: "owner", is_public: false },
    ]);
    expect(calls).toContainEqual([
      "insert",
      expect.objectContaining({
        user_id: "owner",
        collection_id: "private-1",
        purchase_currency: "HKD",
        card_id: draft.cardId,
      }),
    ]);
  });
  it("reads only private folder entries matching both owner and folder", async () => {
    const { client, calls } = fixture([
      { data: { id: "only-me" } },
      { data: [entry] },
    ]);
    expect(
      (await loadWorkspace(client, "owner", "collection")).entries,
    ).toEqual([entry]);
    expect(calls.filter((row) => row[1] === "user_id")).toHaveLength(2);
    expect(calls).toContainEqual(["eq", "collection_id", "only-me"]);
    expect(calls).not.toContainEqual(["select", "*"]);
  });
  it("stops if a different private collection became active", async () => {
    const { client, calls } = fixture([{ data: { id: "other" } }]);
    await expect(
      saveEntry(client, "owner", "collection", draft, options, "old"),
    ).rejects.toThrow("load");
    expect(calls.some(([op]) => op === "insert")).toBe(false);
  });
  it.each(["another-account", null])(
    "blocks stale sessions before any access (%s)",
    async (id) => {
      const { client, calls } = fixture([], id);
      await expect(loadWorkspace(client, "owner", "portfolio")).rejects.toThrow(
        "signedOut",
      );
      await expect(
        saveEntry(client, "owner", "collection", draft, options, null),
      ).rejects.toThrow("signedOut");
      await expect(
        removeEntry(client, "owner", "alerts", "row-1"),
      ).rejects.toThrow("signedOut");
      expect(calls).toHaveLength(0);
    },
  );
  it("requires a matching deleted row and enforces an owner predicate", async () => {
    const { client, calls } = fixture([
      { data: null },
      { data: { id: "wrong" } },
      { data: { id: entry.id } },
    ]);
    for (let i = 0; i < 2; i++)
      await expect(
        removeEntry(client, "owner", "portfolio", entry.id),
      ).rejects.toThrow("delete");
    await expect(
      removeEntry(client, "owner", "portfolio", entry.id),
    ).resolves.toBeUndefined();
    expect(calls).toContainEqual(["eq", "id", entry.id]);
    expect(calls).toContainEqual(["eq", "user_id", "owner"]);
  });
  it("does not silently replace failures with an empty account or false success", async () => {
    const { client } = fixture([
      { data: [{ id: "row-2", card_id: null }] },
      { data: [], error: { code: "42501" } },
      { data: null, error: { code: "23505" } },
      { data: { ...entry, card_id: "other" } },
    ]);
    await expect(loadWorkspace(client, "owner", "alerts")).rejects.toThrow(
      "load",
    );
    await expect(loadWorkspace(client, "owner", "portfolio")).rejects.toThrow(
      "load",
    );
    await expect(
      saveEntry(
        client,
        "owner",
        "watchlist",
        { ...draft, currency: "CNY" },
        options,
        null,
      ),
    ).rejects.toThrow("duplicate");
    await expect(
      saveEntry(client, "owner", "portfolio", draft, options, null),
    ).rejects.toThrow("write");
  });
});
it("keeps login destinations on this site and preserves the selected card", () => {
  for (const path of [
    null,
    "https://other.invalid",
    "//other.invalid",
    "/\\other.invalid",
    "/\n/other.invalid",
    "/%2fother.invalid",
    "/a/..//other.invalid",
    "/login?returnTo=/login",
    "/auth/confirm",
    "/admin",
  ]) {
    expect(safeReturnTo(path)).toBe("/portfolio");
  }
  const chosen = "/portfolio?card=" + wemby.id + "#add-holding";
  expect(safeReturnTo(chosen)).toBe(chosen);
});
