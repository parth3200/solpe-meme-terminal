import { NextRequest, NextResponse } from "next/server";
import { fetchTokenByMint, isValidSolanaMint } from "@/lib/dexscreener";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ mint: string }> }
) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`token_detail:${ip}`, 120, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const { mint } = await context.params;
  if (!isValidSolanaMint(mint)) {
    return NextResponse.json(
      { error: "Invalid Solana token mint address" },
      { status: 400 }
    );
  }

  const { token, source } = await fetchTokenByMint(mint);
  if (!token) {
    return NextResponse.json({ error: "Token not found" }, { status: 404 });
  }

  return NextResponse.json({ token, source });
}
