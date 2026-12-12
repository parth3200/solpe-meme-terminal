import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { fetchTokenByMint, isValidSolanaMint } from "@/lib/dexscreener";
import { executeJupiterUltraOrder } from "@/lib/jupiter";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { ensureUser, recordExecutedSwap } from "@/lib/store";
import { calculateVdaTdsBreakdown } from "@/lib/tds";

const executeSchema = z.object({
  orderId: z.string().min(4),
  privyDid: z.string().min(3).max(128),
  walletAddress: z
    .string()
    .refine(isValidSolanaMint, "Invalid Solana wallet address"),
  tokenMint: z.string().refine(isValidSolanaMint, "Invalid Solana mint address"),
  tokenSymbol: z.string().min(1).max(20),
  side: z.enum(["BUY", "SELL"]),
  amountInr: z.number().finite().min(50).max(500_000),
  estimatedTokenAmount: z.number().finite().positive().optional(),
  signedTransactionBase64: z.string().nullable().optional(),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`swap_execute:${ip}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many swap executions. Please slow down." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = executeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid swap execution payload",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const user = await ensureUser({
      privyDid: parsed.data.privyDid,
      walletAddress: parsed.data.walletAddress,
    });

    const breakdown = calculateVdaTdsBreakdown({
      side: parsed.data.side,
      grossAmountInr: parsed.data.amountInr,
    });

    const { token } = await fetchTokenByMint(parsed.data.tokenMint);
    const executionPriceInr = token?.priceInr && token.priceInr > 0 ? token.priceInr : 10;

    const tokenAmount =
      parsed.data.estimatedTokenAmount ??
      Number(
        (
          (parsed.data.side === "BUY"
            ? breakdown.netInvestableInr
            : breakdown.grossAmountInr) / executionPriceInr
        ).toFixed(6)
      );

    const execResult = await executeJupiterUltraOrder({
      orderId: parsed.data.orderId,
      signedTransactionBase64: parsed.data.signedTransactionBase64,
    });

    const { trade, newBalanceInr } = await recordExecutedSwap({
      user,
      tokenMint: parsed.data.tokenMint,
      tokenSymbol: parsed.data.tokenSymbol,
      side: parsed.data.side,
      grossAmountInr: breakdown.grossAmountInr,
      tdsDeductedInr: breakdown.tdsDeductedInr,
      platformFeeInr: breakdown.platformFeeInr,
      netAmountUsdc: breakdown.netAmountUsdc,
      tokenAmount,
      executionPriceInr,
      txSignature: execResult.txSignature,
    });

    return NextResponse.json({
      trade,
      breakdown,
      newBalanceInr,
      executionMode: execResult.mode,
      solscanUrl: `https://solscan.io/tx/${execResult.txSignature}`,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to execute Solana swap";
    const status = message.includes("Insufficient INR balance") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
