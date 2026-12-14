import type {
  TokenSafetyMetrics,
  WebacyRiskIssue,
  WebacyRiskProfile,
} from "@/types";
import { isWebacyConfigured, serverEnv } from "./env";

const SOLANA_ADDRESS_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

interface WebacyRawIssue {
  tag?: string;
  severity?: string;
  riskString?: string;
  description?: string;
  riskScore?: number;
  tags?: Array<{ name?: string; key?: string; severity?: number; description?: string }>;
  categories?: Record<string, unknown>;
}

interface WebacyAddressResponse {
  overallRisk?: number;
  highRisk?: boolean;
  isSanctioned?: boolean;
  issues?: WebacyRawIssue[];
}

export function classifyWebacyRiskLevel(
  score: number
): WebacyRiskProfile["level"] {
  if (score >= 80) return "CRITICAL";
  if (score >= 60) return "HIGH";
  if (score >= 35) return "MEDIUM";
  if (score >= 15) return "LOW";
  return "SAFE";
}

function normalizeSeverity(
  raw?: string | number
): WebacyRiskIssue["severity"] {
  if (typeof raw === "number") {
    if (raw >= 8) return "critical";
    if (raw >= 6) return "high";
    if (raw >= 4) return "medium";
    if (raw >= 2) return "low";
    return "info";
  }
  const s = String(raw || "").toLowerCase();
  if (s === "critical" || s === "severe") return "critical";
  if (s === "high" || s === "danger") return "high";
  if (s === "medium" || s === "warning") return "medium";
  if (s === "low") return "low";
  return "info";
}

export function buildHeuristicWebacyProfile(
  safety?: TokenSafetyMetrics
): WebacyRiskProfile {
  const issues: WebacyRiskIssue[] = [];
  let score = 8;

  if (safety) {
    if (!safety.mintAuthorityRenounced) {
      score += 38;
      issues.push({
        tag: "MINT_AUTHORITY_ACTIVE",
        severity: "high",
        description: "Token mint authority is not renounced; supply can be expanded.",
      });
    }
    if (!safety.freezeAuthorityRenounced) {
      score += 28;
      issues.push({
        tag: "FREEZE_AUTHORITY_ACTIVE",
        severity: "high",
        description: "Freeze authority is active; token accounts can be frozen.",
      });
    }
    if (safety.topHoldersPercent >= 35) {
      score += 18;
      issues.push({
        tag: "HIGH_HOLDER_CONCENTRATION",
        severity: "medium",
        description: `Top 10 holders control ${safety.topHoldersPercent}% of supply.`,
      });
    }
    if (safety.lpBurnedPercent < 80) {
      score += 15;
      issues.push({
        tag: "LP_UNLOCKED",
        severity: "medium",
        description: `Only ${safety.lpBurnedPercent}% of LP is burned/locked.`,
      });
    }
  }

  const clamped = Math.min(100, Math.max(0, Math.round(score)));
  return {
    score: clamped,
    level: classifyWebacyRiskLevel(clamped),
    isSanctioned: false,
    source: "sandbox-heuristic",
    issues,
    checkedAt: new Date().toISOString(),
  };
}

function parseWebacyPayload(data: WebacyAddressResponse): WebacyRiskProfile {
  const score = Math.min(
    100,
    Math.max(0, Math.round(Number(data.overallRisk ?? 0)))
  );

  const issues: WebacyRiskIssue[] = [];
  for (const item of data.issues ?? []) {
    if (Array.isArray(item.tags) && item.tags.length > 0) {
      for (const t of item.tags) {
        issues.push({
          tag: String(t.key || t.name || "RISK_FLAG"),
          severity: normalizeSeverity(t.severity ?? item.severity),
          description: String(
            t.description || item.riskString || item.description || "Flagged by Webacy"
          ),
        });
      }
      continue;
    }

    issues.push({
      tag: String(item.tag || "RISK_FLAG"),
      severity: normalizeSeverity(item.severity ?? item.riskScore),
      description: String(
        item.riskString || item.description || "Flagged by Webacy risk engine"
      ),
    });
  }

  const hasSanctionFlag =
    Boolean(data.isSanctioned) ||
    issues.some(
      (i) =>
        i.tag.toLowerCase().includes("sanction") ||
        i.tag.toLowerCase().includes("ofac")
    );

  return {
    score,
    level: classifyWebacyRiskLevel(score),
    isSanctioned: hasSanctionFlag,
    source: "webacy",
    issues: issues.slice(0, 8),
    checkedAt: new Date().toISOString(),
  };
}

/**
 * Queries Webacy's Solana address risk endpoint (`GET /addresses/{address}?chain=sol`)
 * alongside Helius RPC safety metrics. Falls back cleanly to deterministic heuristic
 * scoring when WEBACY_API_KEY is unset or upstream is unavailable.
 */
export async function fetchWebacyRiskScore(
  address: string,
  baseSafety?: TokenSafetyMetrics
): Promise<WebacyRiskProfile> {
  const cleanAddress = address.trim();
  if (!SOLANA_ADDRESS_REGEX.test(cleanAddress)) {
    throw new Error("Invalid Solana address for Webacy risk check");
  }

  if (!isWebacyConfigured()) {
    return buildHeuristicWebacyProfile(baseSafety);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    const baseUrl = serverEnv.webacyApiUrl.replace(/\/+$/, "");
    const res = await fetch(
      `${baseUrl}/addresses/${encodeURIComponent(cleanAddress)}?chain=sol`,
      {
        method: "GET",
        headers: {
          "x-api-key": serverEnv.webacyApiKey,
          Accept: "application/json",
        },
        signal: controller.signal,
        next: { revalidate: 30 },
      }
    );

    if (!res.ok) {
      throw new Error(`Webacy API returned HTTP ${res.status}`);
    }

    const json = (await res.json()) as WebacyAddressResponse;
    return parseWebacyPayload(json);
  } catch {
    return buildHeuristicWebacyProfile(baseSafety);
  } finally {
    clearTimeout(timer);
  }
}
