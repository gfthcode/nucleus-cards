import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/research/sessions/[sessionId]/messages/route";
import { asksForHoldings, researchCard } from "@/lib/card-research-agent";
import { researchWithLLM } from "@/lib/research-llm-agent";
import { getAuthenticatedUser } from "@/lib/supabase/server";

vi.mock("@/lib/supabase/server", () => ({ getAuthenticatedUser: vi.fn() }));
vi.mock("@/lib/research-llm-agent", () => ({
  researchWithLLM: vi.fn(),
  ResearchProviderUnavailableError: class extends Error {},
}));
const cardId = "photo-202609027C240427";
type History = {
  role: string;
  content: string;
  tool_trace: { name: string }[];
};
const privateReply: History = {
  role: "assistant",
  content: "private count 123",
  tool_trace: [{ name: "collection_match" }],
};
const publicReply: History = {
  role: "assistant",
  content: "season context",
  tool_trace: [{ name: "player_context" }],
};

function setup(userId: string | null, failRead = false) {
  const reads: { table: string; filters: Record<string, string> }[] = [];
  const from = (table: string) => {
    const filters: Record<string, string> = {};
    reads.push({ table, filters });
    const chain = {
      select: () => chain,
      order: () => chain,
      update: () => chain,
      eq: (key: string, value: string) => {
        filters[key] = value;
        return chain;
      },
      get data() {
        return filters.user_id === "collector-a" && filters.card_id === cardId
          ? [{ quantity: 2 }]
          : [];
      },
      get error() {
        return failRead ? {} : null;
      },
      limit: () => ({
        data: [
          publicReply,
          privateReply,
          { role: "user", content: "我的持仓", tool_trace: [] },
        ],
        error: null,
      }),
      insert: () => ({ error: null }),
      single: () => ({
        data:
          filters.user_id === "collector-a" && filters.id === "session-a"
            ? { id: "session-a", card_id: cardId }
            : null,
        error: null,
      }),
    };
    return chain;
  };
  vi.mocked(getAuthenticatedUser).mockResolvedValue({
    supabase: { from },
    user: userId ? { id: userId } : null,
  } as unknown as Awaited<ReturnType<typeof getAuthenticatedUser>>);
  return reads;
}
const ask = (question: string) =>
  POST(
    new Request("http://localhost/research", {
      method: "POST",
      body: JSON.stringify({ question }),
    }),
    { params: Promise.resolve({ sessionId: "session-a" }) },
  );

describe("private workspace boundaries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(researchWithLLM).mockImplementation(
      async (id, question, collection) =>
        researchCard(id, question, collection)!,
    );
  });
  it("does not use generic collecting words or season questions to fetch positions", async () => {
    const reads = setup("collector-a");
    expect(asksForHoldings("这张卡的收藏价值如何？")).toBe(false);
    expect(asksForHoldings("Do I already have this?")).toBe(true);
    const response = await ask("这名球员的场均和对位表现如何？");
    expect(response.status).toBe(200);
    expect(reads.map((r) => r.table)).not.toContain("collection_items");
    expect(reads.map((r) => r.table)).not.toContain("portfolio_positions");
    expect(vi.mocked(researchWithLLM).mock.calls[0][3]).toEqual([
      { role: "assistant", content: "season context" },
    ]);
  });
  it("checks the signed-in collector and selected card for explicit duplicate questions", async () => {
    const reads = setup("collector-a");
    const response = await ask("和我的收藏重复吗？");
    expect(response.status).toBe(200);
    const holdings = reads.filter(
      (r) =>
        r.table === "portfolio_positions" || r.table === "collection_items",
    );
    expect(holdings).toHaveLength(2);
    for (const row of holdings)
      expect(row.filters).toEqual({ card_id: cardId, user_id: "collector-a" });
    expect((await response.json()).data.answer).toContain("私有收藏中有 2 张");
  });
  it("stops before reading records for a different or signed-out collector", async () => {
    const foreign = setup("collector-b");
    expect((await ask("我的持仓有多少")).status).toBe(404);
    expect(foreign.map((r) => r.table)).toEqual(["research_sessions"]);
    const visitor = setup(null);
    expect((await ask("我的持仓有多少")).status).toBe(401);
    expect(visitor).toEqual([]);
    expect(researchWithLLM).not.toHaveBeenCalled();
  });
  it("does not interpret a failed private read as an empty collection", async () => {
    setup("collector-a", true);
    expect((await ask("和我的收藏重复吗？")).status).toBe(503);
    expect(researchWithLLM).not.toHaveBeenCalled();
  });
});
