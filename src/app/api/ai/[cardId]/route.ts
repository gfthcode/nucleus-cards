import { DeterministicDemoAI } from "@/lib/ai-analysis";
import { getCard, getPlayer } from "@/lib/demo-data";
import { checkRateLimit } from "@/lib/rate-limit";
import { fetchPlayerRecentPerformance } from "@/lib/providers";
import { getCourtMatchPlayerContext } from "@/lib/courtmatch-context";

export async function GET(
  request: Request,
  context: RouteContext<"/api/ai/[cardId]">,
) {
  const rate = checkRateLimit(
    request.headers.get("x-forwarded-for") ?? "demo-ai",
    20,
  );
  if (!rate.allowed)
    return Response.json(
      { error: "请求过于频繁" },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
    );
  const { cardId } = await context.params;
  const card = getCard(cardId);
  const player = card ? getPlayer(card.playerId) : undefined;
  if (!card || !player)
    return Response.json({ error: "卡片不存在" }, { status: 404 });
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  let performance = null;
  const courtMatchContext = getCourtMatchPlayerContext(player.name, player.id);
  if (!demoMode) {
    try {
      performance = await fetchPlayerRecentPerformance(player);
    } catch {
      // CourtMatch's explicit, dated matchup context remains useful as a
      // separately attributed fallback; it is never presented as recent form.
    }
  }
  if (!performance && !courtMatchContext && !demoMode)
    return Response.json(
      { error: "No player-performance source matched this player" },
      { status: 503 },
    );
  const analysis = await new DeterministicDemoAI().analyze(
    card,
    player,
    "7-30d",
    performance,
    courtMatchContext,
  );
  return Response.json(
    {
      data: analysis,
      mode: demoMode
        ? "deterministic-demo"
        : performance?.source ?? (courtMatchContext ? "CourtMatch Analytics" : "unavailable"),
    },
    { headers: { "X-RateLimit-Remaining": String(rate.remaining) } },
  );
}
