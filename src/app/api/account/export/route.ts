import { getAuthenticatedUser } from "@/lib/supabase/server";
import { collectorExport, ExportLimit } from "@/lib/collector-export";

const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
  Vary: "Cookie, X-Nucleus-Account",
};
function failure(status: number, code: string) {
  return Response.json({ error: code }, { status, headers });
}

export async function GET(request: Request) {
  try {
    const source = request.headers.get("sec-fetch-site");
    if (source && source !== "same-origin" && source !== "none")
      return failure(403, "origin");
    const { supabase, user } = await getAuthenticatedUser();
    if (!supabase) return failure(503, "unconfigured");
    if (!user) return failure(401, "signed_out");
    // This header guards stale tabs, never grants access. Only the verified
    // session and its RLS-scoped client determine which rows may be read.
    if (request.headers.get("x-nucleus-account") !== user.id)
      return failure(403, "session_changed");
    const content = await collectorExport(supabase, user.id);
    return new Response(content, {
      headers: {
        ...headers,
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="nucleus-collector.json"',
      },
    });
  } catch (error) {
    if (error instanceof ExportLimit) return failure(413, "size_limit");
    return failure(503, "unavailable");
  }
}
