import { beforeEach, describe, expect, it } from "vitest";
import {
  calculateVdaExemptionStatus,
  calculateVdaTdsBreakdown,
  formatTdsStatementCsv,
  getIndianFinancialYear,
  hashPanNumber,
} from "@/lib/tds";
import {
  ensureUser,
  getPortfolioData,
  recordExecutedSwap,
  resetSandboxStoreForTests,
} from "@/lib/store";
import type { TradeRecord } from "@/types";

describe("1% Indian VDA TDS Compliance Engine (Section 194S)", () => {
  beforeEach(() => {
    resetSandboxStoreForTests();
  });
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

  it("computes Indian Financial Year correctly across March/April IST boundary", () => {
    // 18:29 UTC on Mar 31 is 23:59 IST on Mar 31 (still previous FY)
    expect(getIndianFinancialYear("2026-03-31T18:29:59.000Z")).toBe("FY 2025-26");
    // 18:30 UTC on Mar 31 is 00:00 IST on Apr 1 (switches to new FY)
    expect(getIndianFinancialYear("2026-03-31T18:30:00.000Z")).toBe("FY 2026-27");
    expect(getIndianFinancialYear("2026-04-01T00:00:00.000Z")).toBe("FY 2026-27");
    expect(getIndianFinancialYear("2026-12-12T11:30:00.000Z")).toBe("FY 2026-27");
  });

  it("reconciles TDS + fee + net investable INR to exact integer paise across edge amounts", () => {
    const edgeAmounts = [50, 100.01, 333.33, 999.99, 1234.56, 50000, 500000];
    for (const side of ["BUY", "SELL"] as const) {
      for (const gross of edgeAmounts) {
        const res = calculateVdaTdsBreakdown({
          side,
          grossAmountInr: gross,
          usdToInrRate: 86.5,
          tdsRateBps: 100,
          platformFeeBps: 50,
        });
        const totalPaise =
          Math.round(res.tdsDeductedInr * 100) +
          Math.round(res.platformFeeInr * 100) +
          Math.round(res.netInvestableInr * 100);
        expect(totalPaise).toBe(Math.round(res.grossAmountInr * 100));
      }
    }
  });

  it("aggregates cumulative 1% TDS and volume into FY tax_reports across BUY and SELL", async () => {
    const user = await ensureUser({
      privyDid: "did:privy:tds_fy_agg_user",
      walletAddress: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
    });

    const buyBreakdown = calculateVdaTdsBreakdown({
      side: "BUY",
      grossAmountInr: 4000,
    });
    await recordExecutedSwap({
      user,
      tokenMint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
      tokenSymbol: "WIF",
      side: "BUY",
      grossAmountInr: buyBreakdown.grossAmountInr,
      tdsDeductedInr: buyBreakdown.tdsDeductedInr,
      platformFeeInr: buyBreakdown.platformFeeInr,
      netAmountUsdc: buyBreakdown.netAmountUsdc,
      tokenAmount: 400,
      executionPriceInr: 10,
      txSignature: "sig_tds_buy_1",
    });

    const sellBreakdown = calculateVdaTdsBreakdown({
      side: "SELL",
      grossAmountInr: 1500,
    });
    await recordExecutedSwap({
      user,
      tokenMint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
      tokenSymbol: "WIF",
      side: "SELL",
      grossAmountInr: sellBreakdown.grossAmountInr,
      tdsDeductedInr: sellBreakdown.tdsDeductedInr,
      platformFeeInr: sellBreakdown.platformFeeInr,
      netAmountUsdc: sellBreakdown.netAmountUsdc,
      tokenAmount: 150,
      executionPriceInr: 10,
      txSignature: "sig_tds_sell_1",
    });

    const portfolio = await getPortfolioData({
      privyDid: user.privyDid,
      walletAddress: user.walletAddress,
    });

    expect(portfolio.taxReport.financialYear).toBe(getIndianFinancialYear());
    expect(portfolio.taxReport.totalTrades).toBe(2);
    expect(portfolio.taxReport.totalGrossVolumeInr).toBe(5500);
    expect(portfolio.taxReport.totalTdsDeductedInr).toBe(55); // ₹40 + ₹15
    expect(portfolio.taxReport.totalPlatformFeeInr).toBe(27.5); // ₹20 + ₹7.50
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

  it("tracks ₹10,000 and ₹50,000 annual VDA TDS exemption thresholds per FY", () => {
    const belowGeneral = calculateVdaExemptionStatus(4500, "general_trader");
    expect(belowGeneral.thresholdInr).toBe(10000);
    expect(belowGeneral.remainingExemptInr).toBe(5500);
    expect(belowGeneral.utilizationPct).toBe(45);
    expect(belowGeneral.thresholdCrossed).toBe(false);

    const crossedGeneral = calculateVdaExemptionStatus(12000, "general_trader");
    expect(crossedGeneral.remainingExemptInr).toBe(0);
    expect(crossedGeneral.utilizationPct).toBe(100);
    expect(crossedGeneral.thresholdCrossed).toBe(true);

    const belowHuf = calculateVdaExemptionStatus(12000, "specified_individual_huf");
    expect(belowHuf.thresholdInr).toBe(50000);
    expect(belowHuf.remainingExemptInr).toBe(38000);
    expect(belowHuf.utilizationPct).toBe(24);
    expect(belowHuf.thresholdCrossed).toBe(false);

    const negativeClamp = calculateVdaExemptionStatus(-200, "general_trader");
    expect(negativeClamp.cumulativeVolumeInr).toBe(0);
    expect(negativeClamp.remainingExemptInr).toBe(10000);
  });
});
