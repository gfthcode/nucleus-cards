import { NextResponse } from "next/server";

const fallbackRates = { CNY: 1, HKD: 1.09, USD: 0.14 } as const;

export async function GET() {
  try {
    const response = await fetch("https://open.er-api.com/v6/latest/CNY", {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok)
      throw new Error(`Exchange rate service returned ${response.status}`);
    const payload = (await response.json()) as {
      rates?: Record<string, number>;
      time_last_update_unix?: number;
    };
    const sourceRates = payload.rates ?? {};
    const { HKD, USD } = sourceRates;
    if (![HKD, USD].every((rate) => Number.isFinite(rate) && rate > 0))
      throw new Error("Incomplete exchange rates");
    const rates = { CNY: 1, HKD, USD };
    const asOf = payload.time_last_update_unix
      ? new Date(payload.time_last_update_unix * 1000).toISOString()
      : null;
    return NextResponse.json(
      {
        base: "CNY",
        rates,
        asOf,
        fetchedAt: new Date().toISOString(),
        source: "live",
      },
      { headers: { "Cache-Control": "public, max-age=900, s-maxage=3600" } },
    );
  } catch {
    return NextResponse.json(
      {
        base: "CNY",
        rates: fallbackRates,
        fetchedAt: null,
        source: "fallback",
      },
      { headers: { "Cache-Control": "public, max-age=60" } },
    );
  }
}
