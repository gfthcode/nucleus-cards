// Account deletion requires a separate verified flow. Never report a simulated
// success for a site with a real account, even when market demos are enabled.
export async function DELETE() {
  return Response.json(
    { deleted: false, error: "account_deletion_unavailable" },
    { status: 501, headers: { "Cache-Control": "private, no-store" } },
  );
}
