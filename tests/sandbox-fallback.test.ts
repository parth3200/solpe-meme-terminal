import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as trendingGet } from "@/app/api/tokens/trending/route";
import { GET as tokenDetailGet } from "@/app/api/tokens/[mint]/route";
import { GET as portfolioGet } from "@/app/api/portfolio/route";
import {
  isJupiterConfigured,
  isLiveMoneyEnabled,
  isPrivyConfigured,
  isRazorpayConfigured,
  isSupabaseConfigured,
} from "@/lib/env";
import { resetSandboxStoreForTests } from "@/lib/store";

describe("Sandbox Mode Fallbacks (Zero External API Keys)", () => {
  beforeEach(() => {
    resetSandboxStoreForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reports all live external service flags false when keys are omitted", () => {
    expect(isLiveMoneyEnabled()).toBe(false);
    expect(isSupabaseConfigured()).toBe(false);
    expect(isPrivyConfigured()).toBe(false);
    expect(isJupiterConfigured()).toBe(false);
    expect(isRazorpayConfigured()).toBe(false);
  });

  it("serves structured fallback markets on /api/tokens/trending when DexScreener is offline", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(
      new Error("Simulated offline network")
    );

    for (const tab of ["trending", "new", "gainers", "social"] as const) {
      const req = new NextRequest(
        `http://localhost:3000/api/tokens/trending?tab=${tab}`,
        { headers: { "x-forwarded-for": `10.0.0.${tab.length}` } }
      );
      const res = await trendingGet(req);
      expect(res.status).toBe(200);
      const data = await res.json();

      expect(data.source).toBe("fallback");
      expect(Array.isArray(data.tokens)).toBe(true);
      expect(data.tokens.length).toBeGreaterThan(0);
      expect(Array.isArray(data.socialTrades)).toBe(true);
      expect(data.socialTrades.length).toBeGreaterThan(0);

      const sample = data.tokens[0];
      expect(typeof sample.mint).toBe("string");
      expect(typeof sample.symbol).toBe("string");
      expect(sample.priceInr).toBeGreaterThan(0);
      expect(sample.safety).toHaveProperty("riskLabel");
    }

    const searchReq = new NextRequest(
      "http://localhost:3000/api/tokens/trending?tab=trending&q=WIF",
      { headers: { "x-forwarded-for": "10.0.0.99" } }
    );
    const searchRes = await trendingGet(searchReq);
    expect(searchRes.status).toBe(200);
    const searchData = await searchRes.json();
    expect(searchData.tokens.some((t: { symbol: string }) => t.symbol === "WIF")).toBe(
      true
    );
  });

  it("serves fallback token telemetry on /api/tokens/[mint] and rejects invalid mints", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(
      new Error("Simulated offline network")
    );

    const wifMint = "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm";
    const okRes = await tokenDetailGet(
      new NextRequest(`http://localhost:3000/api/tokens/${wifMint}`),
      { params: Promise.resolve({ mint: wifMint }) }
    );
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.source).toBe("fallback");
    expect(okJson.token.symbol).toBe("WIF");

    const badRes = await tokenDetailGet(
      new NextRequest("http://localhost:3000/api/tokens/bad-mint"),
      { params: Promise.resolve({ mint: "bad-mint" }) }
    );
    expect(badRes.status).toBe(400);
  });

  it("returns structured sandbox portfolio valuation and CSV tax export offline", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(
      new Error("Simulated offline network")
    );

    const jsonRes = await portfolioGet(
      new NextRequest("http://localhost:3000/api/portfolio")
    );
    expect(jsonRes.status).toBe(200);
    const portfolio = await jsonRes.json();

    expect(portfolio.mode).toBe("sandbox");
    // Demo user starts with ₹25,000 deposit minus ₹5,000 (WIF) minus ₹2,500 (PNUT)
    expect(portfolio.inrBalance).toBe(17500);
    expect(portfolio.holdings.length).toBe(2);
    expect(portfolio.totalPortfolioValueInr).toBeGreaterThan(17500);
    expect(portfolio.totalPortfolioValueUsd).toBeGreaterThan(0);
    expect(portfolio.taxReport.totalTdsDeductedInr).toBe(75);
    expect(portfolio.taxReport.totalTrades).toBe(2);

    const csvRes = await portfolioGet(
      new NextRequest("http://localhost:3000/api/portfolio?format=csv")
    );
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get("content-type")).toContain("text/csv");
    const csvText = await csvRes.text();
    expect(csvText).toContain("1% TDS Deducted (INR)");
    expect(csvText).toContain("WIF");
  });
});
