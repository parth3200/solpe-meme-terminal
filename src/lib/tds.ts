import crypto from "node:crypto";
import type {
  TaxpayerCategory,
  TdsBreakdown,
  TradeRecord,
  TradeSide,
  VdaThresholdStatus,
} from "@/types";
import { serverEnv } from "./env";

export const VDA_TDS_THRESHOLDS_INR: Record<TaxpayerCategory, number> = {
  specified_individual_huf: 50_000,
  general_trader: 10_000,
};

export interface TdsCalculationInput {
  side: TradeSide;
  grossAmountInr: number;
  usdToInrRate?: number;
  tdsRateBps?: number;
  platformFeeBps?: number;
}

/**
 * Computes Section 194S 1% Indian VDA TDS and platform fee using integer paise math
 * so double-entry ledger debits/credits reconcile cleanly with zero float drift.
 */
export function calculateVdaTdsBreakdown(
  input: TdsCalculationInput
): TdsBreakdown {
  if (!Number.isFinite(input.grossAmountInr) || input.grossAmountInr <= 0) {
    throw new Error("grossAmountInr must be a positive finite number");
  }

  const usdToInrRate = input.usdToInrRate ?? serverEnv.usdToInrRate;
  if (!Number.isFinite(usdToInrRate) || usdToInrRate <= 0) {
    throw new Error("usdToInrRate must be positive");
  }

  const tdsRateBps = input.tdsRateBps ?? serverEnv.tdsRateBps;
  const platformFeeBps = input.platformFeeBps ?? serverEnv.platformFeeBps;

  const grossPaise = Math.round(input.grossAmountInr * 100);
  const tdsPaise = Math.round((grossPaise * tdsRateBps) / 10_000);
  const feePaise = Math.round((grossPaise * platformFeeBps) / 10_000);
  const netPaise = Math.max(0, grossPaise - tdsPaise - feePaise);

  const grossAmountInr = grossPaise / 100;
  const tdsDeductedInr = tdsPaise / 100;
  const platformFeeInr = feePaise / 100;
  const netInvestableInr = netPaise / 100;
  const netAmountUsdc = Number((netInvestableInr / usdToInrRate).toFixed(6));

  const tdsRuleNote =
    input.side === "SELL"
      ? "1% TDS u/s 194S (Sec 393(1)) deducted on VDA disposal proceeds"
      : "1% TDS u/s 194S (Sec 393(1)) withheld on on-chain USDC → Token VDA swap leg";

  return {
    side: input.side,
    grossAmountInr,
    tdsDeductedInr,
    tdsRateBps,
    platformFeeInr,
    platformFeeBps,
    netInvestableInr,
    netAmountUsdc,
    usdToInrRate,
    tdsRuleNote,
  };
}

export function getIndianFinancialYear(dateInput: Date | string = new Date()): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const istString = date.toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
  const istDate = new Date(istString);
  const year = istDate.getFullYear();
  const month = istDate.getMonth() + 1; // 1..12

  if (month >= 4) {
    return `FY ${year}-${String(year + 1).slice(-2)}`;
  }
  return `FY ${year - 1}-${String(year).slice(-2)}`;
}

export function hashPanNumber(pan: string): string {
  const normalized = pan.trim().toUpperCase();
  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(normalized)) {
    throw new Error("Invalid PAN format. Expected 10-character PAN like ABCDE1234F.");
  }
  return crypto
    .createHmac("sha256", serverEnv.panHashSalt)
    .update(normalized)
    .digest("hex");
}

export function calculateVdaExemptionStatus(
  cumulativeVolumeInr: number,
  category: TaxpayerCategory = "specified_individual_huf"
): VdaThresholdStatus {
  const safeVolume =
    Number.isFinite(cumulativeVolumeInr) && cumulativeVolumeInr > 0
      ? Math.round(cumulativeVolumeInr * 100) / 100
      : 0;
  const thresholdInr = VDA_TDS_THRESHOLDS_INR[category];
  const remainingExemptInr = Number(
    Math.max(0, thresholdInr - safeVolume).toFixed(2)
  );
  const utilizationPct = Number(
    Math.min(100, (safeVolume / thresholdInr) * 100).toFixed(1)
  );

  return {
    category,
    thresholdInr,
    cumulativeVolumeInr: safeVolume,
    remainingExemptInr,
    utilizationPct,
    thresholdCrossed: safeVolume >= thresholdInr,
  };
}

export function formatTdsStatementCsv(trades: TradeRecord[]): string {
  const headers = [
    "Trade ID",
    "Timestamp (IST)",
    "Financial Year",
    "Token Symbol",
    "Token Mint",
    "Side",
    "Gross Amount (INR)",
    "1% TDS Deducted (INR)",
    "Platform Fee (INR)",
    "Net USDC",
    "Token Amount",
    "Solana Tx Signature",
    "Status",
  ];

  const rows = trades.map((t) => {
    const istTime = new Date(t.createdAt).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour12: false,
    });
    const fy = getIndianFinancialYear(t.createdAt);
    return [
      t.id,
      `"${istTime}"`,
      fy,
      t.tokenSymbol,
      t.tokenMint,
      t.side,
      t.grossAmountInr.toFixed(2),
      t.tdsDeductedInr.toFixed(2),
      t.platformFeeInr.toFixed(2),
      t.netAmountUsdc.toFixed(6),
      t.tokenAmount.toString(),
      t.txSignature,
      t.status,
    ].join(",");
  });

  return [headers.join(","), ...rows].join("\n");
}
