import { beforeEach, describe, it, expect, vi } from "vitest";
import { GET } from "@/app/api/account/export/route";
import { getAuthenticatedUser } from "@/lib/supabase/server";
vi.mock("@/lib/supabase/server", () => ({ getAuthenticatedUser: vi.fn() }));
const owner = "mock-collector-account";
const auth = vi.mocked(getAuthenticatedUser);
const request = (id = owner, origin = "same-origin") =>
  new Request("https://app.invalid/api/account/export", {
    headers: { "Sec-Fetch-Site": origin, "X-Nucleus-Account": id },
  });
type Result = {
  data: unknown;
  count: number | null;
  error?: { message: string };
};
type TestRow = Record<string, unknown>;
type Hook = (
  table: string,
  start: number,
  rows: TestRow[],
  total: number,
) => Result;
function account(hook?: Hook) {
  const ranges: number[][] = [];
  const tables: string[] = [];
  const client = {
    from(name: string) {
      tables.push(name);
      let columns: string[] = [];
      const chain = {
        select(fields: string, opts: { count: string }) {
          columns = fields.split(",");
          expect(columns).not.toContain("notes");
          expect(columns).not.toContain("*");
          expect(opts.count).toBe("exact");
          return chain;
        },
        eq(field: string, user: string) {
          expect(field).toBe("user_id");
          expect(user).toBe(owner);
          return chain;
        },
        order(field: string, opts: { ascending: boolean }) {
          expect([field, opts.ascending]).toEqual(["id", true]);
          return chain;
        },
        range(start: number, end: number) {
          const total = name === "portfolio_positions" ? 201 : 1;
          if (name === "portfolio_positions") ranges.push([start, end]);
          const rows = Array.from(
            { length: Math.max(0, Math.min(total, end + 1) - start) },
            (_, i) => ({
              ...Object.fromEntries(columns.map((c) => [c, null])),
              user_id: owner,
              id:
                name === "collections"
                  ? "hidden-folder-id"
                  : name + (start + i),
              card_id: "photo-202609027C240427",
              collection_id: "hidden-folder-id",
              purchase_currency: "HKD",
              purchase_price: 1234.56,
              notes: "private-note",
              unrelated: "hidden-field",
            }),
          );
          return hook
            ? hook(name, start, rows, total)
            : { data: rows, count: total };
        },
      };
      return chain;
    },
  };
  auth.mockResolvedValue({
    supabase: client,
    user: { id: owner },
  } as unknown as Awaited<ReturnType<typeof getAuthenticatedUser>>);
  return { ranges, tables };
}
beforeEach(() => auth.mockReset());
describe("collector export route", () => {
  it("never returns demo money or a file for a signed-out request", async () => {
    auth.mockResolvedValue({ supabase: null, user: null });
    expect((await GET(request())).status).toBe(503);
    auth.mockResolvedValue({ supabase: {}, user: null } as unknown as Awaited<
      ReturnType<typeof getAuthenticatedUser>
    >);
    const data = await GET(request());
    expect(data.status).toBe(401);
    expect(data.headers.get("cache-control")).toContain("no-store");
    expect(data.headers.has("content-disposition")).toBe(false);
  });
  it("does not send data for a cross-site request or another tab's identity", async () => {
    const { tables } = account();
    expect((await GET(request("another-user"))).status).toBe(403);
    expect((await GET(request(owner, "cross-site"))).status).toBe(403);
    expect(
      (await GET(new Request("https://app.invalid/api/account/export"))).status,
    ).toBe(403);
    expect(tables).toHaveLength(0);
  });
  it("returns complete allowlisted JSON and maps folder references without exporting account IDs", async () => {
    const { ranges, tables } = account();
    const res = await GET(request());
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("private, no-store");
    expect(res.headers.get("content-disposition")).toContain("attachment");
    expect(res.headers.get("cross-origin-resource-policy")).toBe("same-origin");
    expect(ranges).toEqual([
      [0, 199],
      [200, 399],
    ]);
    expect(new Set(tables)).toEqual(
      new Set([
        "portfolio_positions",
        "collections",
        "collection_items",
        "price_alerts",
        "watchlist_items",
      ]),
    );
    const body = await res.text();
    for (const value of [
      owner,
      "user_id",
      "private-note",
      "hidden-field",
      "hidden-folder-id",
    ])
      expect(body).not.toContain(value);
    const parsed = JSON.parse(body);
    expect(parsed.format).toBe("nucleus-collector-v1");
    expect(parsed.portfolio_positions).toHaveLength(201);
    expect(parsed.portfolio_positions[200]).toMatchObject({
      purchase_currency: "HKD",
      purchase_price: 1234.56,
    });
    expect(parsed.collection_items[0].folder).toBe(1);
    expect(parsed.collections[0].folder).toBe(1);
    expect(parsed.catalogue).toHaveLength(1);
    expect(parsed.catalogue[0]).toMatchObject({
      id: "photo-202609027C240427",
      matched: true,
      player: "Victor Wembanyama",
      demo: false,
    });
  });
  it.each([
    "owner",
    "page",
    "orphan",
    "error",
    "changed",
    "duplicate",
    "limit",
  ])("fails closed on %s inconsistencies", async (reason) => {
    account((table, start, rows, count) => {
      if (reason === "owner") rows[0].user_id = "not-owner";
      if (reason === "orphan" && table === "collection_items")
        rows[0].collection_id = "unknown";
      if (reason === "duplicate" && start) rows[0].id = table + "0";
      if (reason === "page" && start) return { data: [], count };
      if (reason === "error")
        return { data: null, count, error: { message: "server details" } };
      if (reason === "changed" && start)
        return { data: rows, count: count + 1 };
      if (reason === "limit") return { data: rows, count: 20000 };
      return { data: rows, count };
    });
    const res = await GET(request());
    expect(res.status).toBe(reason === "limit" ? 413 : 503);
    expect(res.headers.has("content-disposition")).toBe(false);
    expect(await res.text()).not.toMatch(
      /server details|card_id|purchase_price|not-owner/,
    );
  });
});
