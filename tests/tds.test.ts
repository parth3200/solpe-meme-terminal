import { describe, expect, it } from "vitest";
import {
  calculateVdaTdsBreakdown,
  formatTdsStatementCsv,
  getIndianFinancialYear,
  hashPanNumber,
} from "@/lib/tds";
import type { TradeRecord } from "@/types";

describe("1% Indian VDA TDS Compliance Engine (Section 194S)", () => {
  it("calculates exact 1% TDS and 0.5% platform fee using paise rounding", () => {
    const res = calculateVdaTdsBreakdown({
      side: "BUY",
      grossAmountInr: 1000,
      usdToInrRate: 86.5,
      tdsRateBps: 100,
      platformFeeBps: 50,
    });

    expect(res.grossAmountInr).toBe(1000);
    expect(res.tdsDeductedInr).toBe(10); // 1% of ₹1000
    expect(res.platformFeeInr).toBe(5); // 0.5% of ₹1000
    expect(res.netInvestableInr).toBe(985);
    expect(res.netAmountUsdc).toBeCloseTo(985 / 86.5, 5);
  });

  it("handles fractional rupee amounts without floating-point drift", () => {
    const res = calculateVdaTdsBreakdown({
      side: "SELL",
      grossAmountInr: 1234.56,
      usdToInrRate: 86.5,
      tdsRateBps: 100,
      platformFeeBps: 50,
    });

    expect(res.tdsDeductedInr).toBe(12.35);
    expect(res.platformFeeInr).toBe(6.17);
    expect(res.netInvestableInr).toBe(1216.04);
  });

  it("rejects zero, negative, or NaN INR amounts", () => {
    expect(() =>
      calculateVdaTdsBreakdown({ side: "BUY", grossAmountInr: 0 })
    ).toThrow();
    expect(() =>
      calculateVdaTdsBreakdown({ side: "BUY", grossAmountInr: -500 })
    ).toThrow();
    expect(() =>
      calculateVdaTdsBreakdown({ side: "BUY", grossAmountInr: Number.NaN })
    ).toThrow();
  });

  it("computes Indian Financial Year correctly across March/April boundary", () => {
    expect(getIndianFinancialYear("2026-03-31T18:00:00.000Z")).toBe("FY 2025-26");
    expect(getIndianFinancialYear("2026-04-01T00:00:00.000Z")).toBe("FY 2026-27");
    expect(getIndianFinancialYear("2026-12-12T11:30:00.000Z")).toBe("FY 2026-27");
  });

  it("validates and deterministically hashes PAN numbers", () => {
    const h1 = hashPanNumber("abcde1234f");
    const h2 = hashPanNumber("ABCDE1234F");
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
    expect(() => hashPanNumber("INVALID123")).toThrow();
  });

  it("formats downloadable TDS CSV statements", () => {
    const sample: TradeRecord[] = [
      {
        id: "trd_1",
        userId: "usr_1",
        tokenMint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
        tokenSymbol: "WIF",
        side: "BUY",
        grossAmountInr: 5000,
        tdsDeductedInr: 50,
        platformFeeInr: 25,
        netAmountUsdc: 56.936416,
        tokenAmount: 24.33,
        executionPriceInr: 202.41,
        txSignature: "5xDemoSig",
        status: "confirmed",
        createdAt: "2026-12-12T11:30:00.000Z",
      },
    ];
    const csv = formatTdsStatementCsv(sample);
    expect(csv).toContain("1% TDS Deducted (INR)");
    expect(csv).toContain("5000.00,50.00,25.00");
    expect(csv).toContain("FY 2026-27");
  });
});
