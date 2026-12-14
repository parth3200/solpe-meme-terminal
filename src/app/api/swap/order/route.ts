import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isValidSolanaMint } from "@/lib/dexscreener";
import { isWebacyConfigured } from "@/lib/env";
import { createJupiterUltraOrder } from "@/lib/jupiter";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { fetchWebacyRiskScore } from "@/lib/webacy";

const orderSchema = z.object({
  tokenMint: z.string().refine(isValidSolanaMint, "Invalid Solana mint address"),
  tokenSymbol: z.string().min(1).max(20).optional(),
  side: z.enum(["BUY", "SELL"]),
  amountInr: z
    .number()
    .finite()
    .min(50, "Minimum trade size is ₹50")
    .max(500_000, "Maximum single swap is ₹5,00,000"),
  takerWalletAddress: z
    .string()
    .refine(isValidSolanaMint, "Invalid taker Solana wallet address"),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`swap_order:${ip}`, 45, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many quote requests. Please pause briefly." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid swap order input",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    if (isWebacyConfigured()) {
      const walletRisk = await fetchWebacyRiskScore(parsed.data.takerWalletAddress);
      if (walletRisk.isSanctioned) {
        return NextResponse.json(
          {
            error:
              "Wallet flagged by Webacy sanctions screening and blocked from trading.",
          },
          { status: 403 }
        );
      }
    }

    const quote = await createJupiterUltraOrder({
      tokenMint: parsed.data.tokenMint,
      tokenSymbol: parsed.data.tokenSymbol,
      side: parsed.data.side,
      grossAmountInr: parsed.data.amountInr,
      takerWalletAddress: parsed.data.takerWalletAddress,
    });

    return NextResponse.json({ quote });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to build Jupiter Ultra quote";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
