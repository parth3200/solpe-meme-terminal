import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { fetchTrendingSolanaTokens } from "@/lib/dexscreener";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getLiveSocialTrades } from "@/lib/store";

const querySchema = z.object({
  tab: z.enum(["trending", "new", "gainers", "social"]).default("trending"),
  q: z.string().max(80).optional(),
});

export async function GET(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`tokens_trending:${ip}`, 90, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429 }
    );
  }

  const parsed = querySchema.safeParse({
    tab: req.nextUrl.searchParams.get("tab") ?? "trending",
    q: req.nextUrl.searchParams.get("q") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query parameters", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const [{ tokens, source }, socialTrades] = await Promise.all([
      fetchTrendingSolanaTokens({
        tab: parsed.data.tab,
        query: parsed.data.q,
      }),
      getLiveSocialTrades(),
    ]);

    return NextResponse.json({
      tokens,
      socialTrades,
      source,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load market feed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
