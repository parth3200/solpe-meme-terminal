import { afterEach, describe, expect, it, vi } from "vitest";
import { serverEnv } from "@/lib/env";
import {
  buildHeuristicWebacyProfile,
  classifyWebacyRiskLevel,
  fetchWebacyRiskScore,
} from "@/lib/webacy";

const WIF_MINT = "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm";

describe("Webacy Solana Token & Wallet Risk Scoring", () => {
  const prevKey = serverEnv.webacyApiKey;

  afterEach(() => {
    serverEnv.webacyApiKey = prevKey;
    vi.restoreAllMocks();
  });

  it("classifies 0-100 Webacy scores into SAFE/LOW/MEDIUM/HIGH/CRITICAL levels", () => {
    expect(classifyWebacyRiskLevel(5)).toBe("SAFE");
    expect(classifyWebacyRiskLevel(20)).toBe("LOW");
    expect(classifyWebacyRiskLevel(45)).toBe("MEDIUM");
    expect(classifyWebacyRiskLevel(65)).toBe("HIGH");
    expect(classifyWebacyRiskLevel(90)).toBe("CRITICAL");
  });

  it("falls back to deterministic heuristic profile when WEBACY_API_KEY is unset", async () => {
    serverEnv.webacyApiKey = "";
    const profile = await fetchWebacyRiskScore(WIF_MINT, {
      mintAuthorityRenounced: true,
      freezeAuthorityRenounced: true,
      topHoldersPercent: 16,
      lpBurnedPercent: 100,
      isPumpFunGraduate: false,
      riskLabel: "LOW",
    });

    expect(profile.source).toBe("sandbox-heuristic");
    expect(profile.level).toBe("SAFE");
    expect(profile.issues).toHaveLength(0);
  });

  it("escalates heuristic risk when mint & freeze authorities are active", () => {
    const profile = buildHeuristicWebacyProfile({
      mintAuthorityRenounced: false,
      freezeAuthorityRenounced: false,
      topHoldersPercent: 18,
      lpBurnedPercent: 100,
      isPumpFunGraduate: false,
      riskLabel: "HIGH",
    });

    expect(profile.score).toBeGreaterThanOrEqual(70);
    expect(profile.level).toBe("HIGH");
    expect(profile.issues.map((i) => i.tag)).toContain("MINT_AUTHORITY_ACTIVE");
    expect(profile.issues.map((i) => i.tag)).toContain("FREEZE_AUTHORITY_ACTIVE");
  });

  it("parses live Webacy GET /addresses/{mint}?chain=sol responses with x-api-key header", async () => {
    serverEnv.webacyApiKey = "webacy_test_key_123";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          overallRisk: 72,
          isSanctioned: false,
          issues: [
            {
              tags: [
                {
                  key: "CONCENTRATED_HOLDERS",
                  severity: 7,
                  description: "Top wallets hold >40% supply",
                },
              ],
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );

    const profile = await fetchWebacyRiskScore(WIF_MINT);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(`/addresses/${WIF_MINT}?chain=sol`),
      expect.objectContaining({
        headers: expect.objectContaining({
          "x-api-key": "webacy_test_key_123",
        }),
      })
    );
    expect(profile.source).toBe("webacy");
    expect(profile.score).toBe(72);
    expect(profile.level).toBe("HIGH");
    expect(profile.issues[0]?.tag).toBe("CONCENTRATED_HOLDERS");
  });

  it("falls back safely if Webacy API errors or times out", async () => {
    serverEnv.webacyApiKey = "webacy_test_key_123";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("Internal Error", { status: 500 })
    );

    const profile = await fetchWebacyRiskScore(WIF_MINT);
    expect(profile.source).toBe("sandbox-heuristic");
  });
});
