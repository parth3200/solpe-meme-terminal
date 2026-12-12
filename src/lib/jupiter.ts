import crypto from "node:crypto";
import type { SwapOrderQuote, TradeSide } from "@/types";
import { isJupiterConfigured, isLiveMoneyEnabled, serverEnv } from "./env";
import { calculateVdaTdsBreakdown } from "./tds";
import { fetchTokenByMint } from "./dexscreener";

export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const WSOL_MINT = "So11111111111111111111111111111111111111112";

export interface BuildSwapOrderInput {
  tokenMint: string;
  tokenSymbol?: string;
  side: TradeSide;
  grossAmountInr: number;
  takerWalletAddress: string;
}

interface JupiterUltraOrderResponse {
  requestId?: string;
  inputMint?: string;
  outputMint?: string;
  inAmount?: string;
  outAmount?: string;
  priceImpactPct?: string | number;
  slippageBps?: number;
  gasless?: boolean;
  transaction?: string | null;
  errorMessage?: string;
}

interface JupiterUltraExecuteResponse {
  status?: string;
  signature?: string;
  error?: string;
  code?: number;
}

export async function createJupiterUltraOrder(
  input: BuildSwapOrderInput
): Promise<SwapOrderQuote> {
  const breakdown = calculateVdaTdsBreakdown({
    side: input.side,
    grossAmountInr: input.grossAmountInr,
  });

  const { token } = await fetchTokenByMint(input.tokenMint);
  const symbol = input.tokenSymbol || token?.symbol || "MEME";
  const tokenPriceInr = token?.priceInr && token.priceInr > 0 ? token.priceInr : 10;

  const isBuy = input.side === "BUY";
  const inputMint = isBuy ? USDC_MINT : input.tokenMint;
  const outputMint = isBuy ? input.tokenMint : USDC_MINT;

  // For BUY: net USDC converted to 6-decimal atomic units
  // For SELL: estimated token quantity based on gross INR / current INR token price (6-decimal assumption for quote)
  const estimatedTokenAmount = isBuy
    ? Number((breakdown.netInvestableInr / tokenPriceInr).toFixed(6))
    : Number((breakdown.grossAmountInr / tokenPriceInr).toFixed(6));

  const inAmountAtomic = isBuy
    ? String(Math.max(1, Math.round(breakdown.netAmountUsdc * 1_000_000)))
    : String(Math.max(1, Math.round(estimatedTokenAmount * 1_000_000)));

  if (isJupiterConfigured()) {
    try {
      const qs = new URLSearchParams({
        inputMint,
        outputMint,
        amount: inAmountAtomic,
        taker: input.takerWalletAddress,
      });
      if (serverEnv.jupiterReferralAccount) {
        qs.set("referralAccount", serverEnv.jupiterReferralAccount);
        qs.set("referralFee", String(serverEnv.jupiterReferralFeeBps));
      }

      const res = await fetch(`${serverEnv.jupiterUltraBaseUrl}/order?${qs.toString()}`, {
        headers: {
          "x-api-key": serverEnv.jupiterApiKey,
          Accept: "application/json",
        },
      });

      if (res.ok) {
        const jup = (await res.json()) as JupiterUltraOrderResponse;
        if (jup.requestId && !jup.errorMessage) {
          const outAmount = jup.outAmount ?? "0";
          return {
            orderId: jup.requestId,
            mode: "live",
            inputMint: jup.inputMint ?? inputMint,
            outputMint: jup.outputMint ?? outputMint,
            tokenSymbol: symbol,
            side: input.side,
            inAmountAtomic: jup.inAmount ?? inAmountAtomic,
            outAmountAtomic: outAmount,
            estimatedTokenAmount: isBuy
              ? Number(outAmount) / 1_000_000 || estimatedTokenAmount
              : estimatedTokenAmount,
            priceImpactPct: Number(jup.priceImpactPct ?? 0.12),
            slippageBps: Number(jup.slippageBps ?? 50),
            gasless: Boolean(jup.gasless ?? true),
            unsignedTransactionBase64: jup.transaction ?? null,
            breakdown,
            expiresAt: new Date(Date.now() + 60_000).toISOString(),
          };
        }
      }
    } catch {
      // Fall through cleanly to deterministic sandbox quote
    }
  }

  const outAmountAtomic = isBuy
    ? String(Math.max(1, Math.round(estimatedTokenAmount * 1_000_000)))
    : String(Math.max(1, Math.round(breakdown.netAmountUsdc * 1_000_000)));

  return {
    orderId: `jup_sbx_${crypto.randomBytes(6).toString("hex")}`,
    mode: "sandbox",
    inputMint,
    outputMint,
    tokenSymbol: symbol,
    side: input.side,
    inAmountAtomic,
    outAmountAtomic,
    estimatedTokenAmount,
    priceImpactPct: 0.14,
    slippageBps: 50,
    gasless: true,
    unsignedTransactionBase64: null,
    breakdown,
    expiresAt: new Date(Date.now() + 90_000).toISOString(),
  };
}

export async function executeJupiterUltraOrder(params: {
  orderId: string;
  signedTransactionBase64?: string | null;
}): Promise<{ txSignature: string; mode: "live" | "sandbox" }> {
  if (
    isLiveMoneyEnabled() &&
    isJupiterConfigured() &&
    params.signedTransactionBase64 &&
    !params.orderId.startsWith("jup_sbx_")
  ) {
    const res = await fetch(`${serverEnv.jupiterUltraBaseUrl}/execute`, {
      method: "POST",
      headers: {
        "x-api-key": serverEnv.jupiterApiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        signedTransaction: params.signedTransactionBase64,
        requestId: params.orderId,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Jupiter Ultra execute failed (${res.status}): ${errText}`);
    }

    const result = (await res.json()) as JupiterUltraExecuteResponse;
    if (result.status !== "Success" || !result.signature) {
      throw new Error(result.error || "Jupiter Ultra swap execution did not succeed");
    }

    return { txSignature: result.signature, mode: "live" };
  }

  // Deterministic Solana-style base58 signature in sandbox mode
  const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  const bytes = crypto.randomBytes(64);
  let sig = "";
  for (let i = 0; i < 64; i++) {
    sig += alphabet[bytes[i] % alphabet.length];
  }
  return { txSignature: sig, mode: "sandbox" };
}
