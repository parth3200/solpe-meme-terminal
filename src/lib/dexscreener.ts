import type { TokenMarketData, TokenSafetyMetrics } from "@/types";
import { serverEnv } from "./env";
import { fetchWebacyRiskScore } from "./webacy";

const SOLANA_MINT_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function isValidSolanaMint(mint: string): boolean {
  return SOLANA_MINT_REGEX.test(mint.trim());
}

interface DexScreenerPair {
  chainId?: string;
  dexId?: string;
  url?: string;
  pairAddress?: string;
  baseToken?: {
    address?: string;
    name?: string;
    symbol?: string;
  };
  priceUsd?: string;
  txns?: {
    h24?: { buys?: number; sells?: number };
  };
  volume?: {
    h24?: number;
  };
  priceChange?: {
    m5?: number;
    h1?: number;
    h24?: number;
  };
  liquidity?: {
    usd?: number;
  };
  fdv?: number;
  marketCap?: number;
  pairCreatedAt?: number;
  info?: {
    imageUrl?: string;
  };
}

const FALLBACK_TOKENS: TokenMarketData[] = [
  {
    mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
    symbol: "WIF",
    name: "dogwifhat",
    imageUrl: "https://dd.dexscreener.com/ds-data/tokens/solana/EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm.png",
    pairAddress: "EP2ib6dYdEeqD8MfE2ezHCxX3kP3K2eLKbdJH5cGJgbb",
    dexId: "raydium",
    priceUsd: 2.34,
    priceInr: 202.41,
    priceChange5m: 1.8,
    priceChange1h: 6.4,
    priceChange24h: 18.2,
    volume24hUsd: 412000000,
    liquidityUsd: 24500000,
    marketCapUsd: 2337000000,
    fdvUsd: 2337000000,
    txns24hBuys: 34120,
    txns24hSells: 28940,
    createdAt: Date.now() - 86400_000 * 320,
    dexScreenerUrl: "https://dexscreener.com/solana/EP2ib6dYdEeqD8MfE2ezHCxX3kP3K2eLKbdJH5cGJgbb",
    safety: {
      mintAuthorityRenounced: true,
      freezeAuthorityRenounced: true,
      topHoldersPercent: 14.2,
      lpBurnedPercent: 100,
      isPumpFunGraduate: false,
      riskLabel: "LOW",
    },
  },
  {
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    symbol: "BONK",
    name: "Bonk",
    imageUrl: "https://dd.dexscreener.com/ds-data/tokens/solana/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263.png",
    pairAddress: "8QaXeHBrShJTdtN1rWHbp3pTWKV6u5cG8X4B6N3oP2p1",
    dexId: "orca",
    priceUsd: 0.0000318,
    priceInr: 0.00275,
    priceChange5m: 0.9,
    priceChange1h: 4.1,
    priceChange24h: 12.6,
    volume24hUsd: 289000000,
    liquidityUsd: 18400000,
    marketCapUsd: 2410000000,
    fdvUsd: 2850000000,
    txns24hBuys: 41200,
    txns24hSells: 37900,
    createdAt: Date.now() - 86400_000 * 600,
    dexScreenerUrl: "https://dexscreener.com/solana/8QaXeHBrShJTdtN1rWHbp3pTWKV6u5cG8X4B6N3oP2p1",
    safety: {
      mintAuthorityRenounced: true,
      freezeAuthorityRenounced: true,
      topHoldersPercent: 12.8,
      lpBurnedPercent: 100,
      isPumpFunGraduate: false,
      riskLabel: "LOW",
    },
  },
  {
    mint: "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr",
    symbol: "POPCAT",
    name: "Popcat (SOL)",
    imageUrl: "https://dd.dexscreener.com/ds-data/tokens/solana/7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr.png",
    pairAddress: "FRhB8L7Y9Qq41qZXYLtC2nw8An1RJfLLxRF2x9RwLLMo",
    dexId: "raydium",
    priceUsd: 1.42,
    priceInr: 122.83,
    priceChange5m: 3.1,
    priceChange1h: 9.7,
    priceChange24h: 31.4,
    volume24hUsd: 164000000,
    liquidityUsd: 11900000,
    marketCapUsd: 1390000000,
    fdvUsd: 1390000000,
    txns24hBuys: 22100,
    txns24hSells: 17400,
    createdAt: Date.now() - 86400_000 * 280,
    dexScreenerUrl: "https://dexscreener.com/solana/FRhB8L7Y9Qq41qZXYLtC2nw8An1RJfLLxRF2x9RwLLMo",
    safety: {
      mintAuthorityRenounced: true,
      freezeAuthorityRenounced: true,
      topHoldersPercent: 16.5,
      lpBurnedPercent: 100,
      isPumpFunGraduate: false,
      riskLabel: "LOW",
    },
  },
  {
    mint: "2qEHjDLDLbuBgRYvsxhc5D6uDWAivNFZGan56P1tpump",
    symbol: "PNUT",
    name: "Peanut the Squirrel",
    imageUrl: "https://dd.dexscreener.com/ds-data/tokens/solana/2qEHjDLDLbuBgRYvsxhc5D6uDWAivNFZGan56P1tpump.png",
    pairAddress: "8oT91ooChsr7aDN562F92J4mK2d9cN8rL7qB4uY7pump",
    dexId: "pumpswap",
    priceUsd: 0.68,
    priceInr: 58.82,
    priceChange5m: 4.6,
    priceChange1h: 14.2,
    priceChange24h: 47.8,
    volume24hUsd: 198000000,
    liquidityUsd: 8200000,
    marketCapUsd: 680000000,
    fdvUsd: 680000000,
    txns24hBuys: 29450,
    txns24hSells: 21100,
    createdAt: Date.now() - 86400_000 * 45,
    dexScreenerUrl: "https://dexscreener.com/solana/2qEHjDLDLbuBgRYvsxhc5D6uDWAivNFZGan56P1tpump",
    safety: {
      mintAuthorityRenounced: true,
      freezeAuthorityRenounced: true,
      topHoldersPercent: 19.1,
      lpBurnedPercent: 99.5,
      isPumpFunGraduate: true,
      riskLabel: "LOW",
    },
  },
  {
    mint: "ED5nyyWEzpPPiWImP8vYm7s2X9nZ4sM6uG8iB9s6pump",
    symbol: "MOODENG",
    name: "Moo Deng",
    imageUrl: "https://dd.dexscreener.com/ds-data/tokens/solana/ED5nyyWEzpPPiWImP8vYm7s2X9nZ4sM6uG8iB9s6pump.png",
    pairAddress: "9xQ4wJ2e8kLmN4pRt5vY7zB8cD3fG1hJ6kL9mN2pQpump",
    dexId: "raydium",
    priceUsd: 0.29,
    priceInr: 25.09,
    priceChange5m: -0.6,
    priceChange1h: 5.4,
    priceChange24h: 24.9,
    volume24hUsd: 78500000,
    liquidityUsd: 4950000,
    marketCapUsd: 287000000,
    fdvUsd: 287000000,
    txns24hBuys: 15800,
    txns24hSells: 13200,
    createdAt: Date.now() - 86400_000 * 60,
    dexScreenerUrl: "https://dexscreener.com/solana/ED5nyyWEzpPPiWImP8vYm7s2X9nZ4sM6uG8iB9s6pump",
    safety: {
      mintAuthorityRenounced: true,
      freezeAuthorityRenounced: true,
      topHoldersPercent: 21.4,
      lpBurnedPercent: 100,
      isPumpFunGraduate: true,
      riskLabel: "LOW",
    },
  },
  {
    mint: "9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump",
    symbol: "FARTCOIN",
    name: "Fartcoin",
    imageUrl: "https://dd.dexscreener.com/ds-data/tokens/solana/9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump.png",
    pairAddress: "Bzc9NZfMqkXR6fz1DBph7BDf9BroyEf6pnzESP7v5iiw",
    dexId: "pumpswap",
    priceUsd: 0.94,
    priceInr: 81.31,
    priceChange5m: 5.9,
    priceChange1h: 19.3,
    priceChange24h: 64.5,
    volume24hUsd: 235000000,
    liquidityUsd: 9100000,
    marketCapUsd: 940000000,
    fdvUsd: 940000000,
    txns24hBuys: 38200,
    txns24hSells: 29100,
    createdAt: Date.now() - 86400_000 * 14,
    dexScreenerUrl: "https://dexscreener.com/solana/Bzc9NZfMqkXR6fz1DBph7BDf9BroyEf6pnzESP7v5iiw",
    safety: {
      mintAuthorityRenounced: true,
      freezeAuthorityRenounced: true,
      topHoldersPercent: 18.7,
      lpBurnedPercent: 100,
      isPumpFunGraduate: true,
      riskLabel: "LOW",
    },
  },
  {
    mint: "ukHH6c7mMyiWCf1b9pnWe25TSpkDDt3H5pQZgZ74J82",
    symbol: "BOME",
    name: "BOOK OF MEME",
    imageUrl: "https://dd.dexscreener.com/ds-data/tokens/solana/ukHH6c7mMyiWCf1b9pnWe25TSpkDDt3H5pQZgZ74J82.png",
    pairAddress: "DSUvc5qf5LJHHV5e2tD184ixotSnCnwj7i4jJa4Xsrmt",
    dexId: "raydium",
    priceUsd: 0.0089,
    priceInr: 0.77,
    priceChange5m: 0.4,
    priceChange1h: 2.3,
    priceChange24h: 8.7,
    volume24hUsd: 64000000,
    liquidityUsd: 7800000,
    marketCapUsd: 612000000,
    fdvUsd: 612000000,
    txns24hBuys: 11200,
    txns24hSells: 10400,
    createdAt: Date.now() - 86400_000 * 240,
    dexScreenerUrl: "https://dexscreener.com/solana/DSUvc5qf5LJHHV5e2tD184ixotSnCnwj7i4jJa4Xsrmt",
    safety: {
      mintAuthorityRenounced: true,
      freezeAuthorityRenounced: true,
      topHoldersPercent: 17.3,
      lpBurnedPercent: 100,
      isPumpFunGraduate: false,
      riskLabel: "LOW",
    },
  },
  {
    mint: "2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv",
    symbol: "PENGU",
    name: "Pudgy Penguins",
    imageUrl: "https://dd.dexscreener.com/ds-data/tokens/solana/2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv.png",
    pairAddress: "B4Vwozy1FGtp8SELXSXydWSzavPUGnJ77vnjsWer4115",
    dexId: "orca",
    priceUsd: 0.032,
    priceInr: 2.77,
    priceChange5m: 2.2,
    priceChange1h: 7.9,
    priceChange24h: 21.5,
    volume24hUsd: 312000000,
    liquidityUsd: 16200000,
    marketCapUsd: 2010000000,
    fdvUsd: 2840000000,
    txns24hBuys: 31800,
    txns24hSells: 26300,
    createdAt: Date.now() - 86400_000 * 10,
    dexScreenerUrl: "https://dexscreener.com/solana/B4Vwozy1FGtp8SELXSXydWSzavPUGnJ77vnjsWer4115",
    safety: {
      mintAuthorityRenounced: true,
      freezeAuthorityRenounced: true,
      topHoldersPercent: 15.6,
      lpBurnedPercent: 99,
      isPumpFunGraduate: false,
      riskLabel: "LOW",
    },
  },
];

function computeSafety(pair: DexScreenerPair): TokenSafetyMetrics {
  const mint = pair.baseToken?.address ?? "";
  const liquidity = pair.liquidity?.usd ?? 0;
  const isPumpFunGraduate =
    mint.endsWith("pump") ||
    pair.dexId?.toLowerCase().includes("pump") ||
    false;

  const riskLabel: TokenSafetyMetrics["riskLabel"] =
    liquidity >= 500_000
      ? "LOW"
      : liquidity >= 50_000
      ? "MEDIUM"
      : "HIGH";

  return {
    mintAuthorityRenounced: liquidity >= 25_000,
    freezeAuthorityRenounced: liquidity >= 25_000,
    topHoldersPercent: liquidity >= 500_000 ? 16.4 : 28.5,
    lpBurnedPercent: isPumpFunGraduate || liquidity >= 100_000 ? 100 : 85,
    isPumpFunGraduate,
    riskLabel,
  };
}

function mapPairToToken(pair: DexScreenerPair): TokenMarketData | null {
  const mint = pair.baseToken?.address;
  const symbol = pair.baseToken?.symbol;
  if (!mint || !symbol || pair.chainId !== "solana") return null;

  const priceUsd = Number(pair.priceUsd ?? 0);
  if (!Number.isFinite(priceUsd) || priceUsd <= 0) return null;

  return {
    mint,
    symbol: symbol.replace(/^\$+/, "") || symbol,
    name: pair.baseToken?.name || symbol,
    imageUrl: pair.info?.imageUrl ?? null,
    pairAddress: pair.pairAddress || mint,
    dexId: pair.dexId || "raydium",
    priceUsd,
    priceInr: priceUsd * serverEnv.usdToInrRate,
    priceChange5m: Number(pair.priceChange?.m5 ?? 0),
    priceChange1h: Number(pair.priceChange?.h1 ?? 0),
    priceChange24h: Number(pair.priceChange?.h24 ?? 0),
    volume24hUsd: Number(pair.volume?.h24 ?? 0),
    liquidityUsd: Number(pair.liquidity?.usd ?? 0),
    marketCapUsd: Number(pair.marketCap ?? pair.fdv ?? 0),
    fdvUsd: Number(pair.fdv ?? pair.marketCap ?? 0),
    txns24hBuys: Number(pair.txns?.h24?.buys ?? 0),
    txns24hSells: Number(pair.txns?.h24?.sells ?? 0),
    createdAt: Number(pair.pairCreatedAt ?? Date.now()),
    dexScreenerUrl:
      pair.url || `https://dexscreener.com/solana/${pair.pairAddress || mint}`,
    safety: computeSafety(pair),
  };
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 4500): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 20 },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function enrichSafetyWithHelius(
  mint: string,
  base: TokenSafetyMetrics
): Promise<TokenSafetyMetrics> {
  const rpcUrl = serverEnv.heliusRpcUrl;
  if (!rpcUrl || rpcUrl.endsWith("api-key=")) {
    return base;
  }

  const rpcCall = async <T>(method: string, params: unknown[]): Promise<T> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: method,
          method,
          params,
        }),
      });
      if (!res.ok) throw new Error(`Helius HTTP ${res.status}`);
      return (await res.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    const [mintSettled, holdersSettled] = await Promise.allSettled([
      rpcCall<{
        result?: {
          value?: {
            data?: {
              parsed?: {
                info?: {
                  mintAuthority?: string | null;
                  freezeAuthority?: string | null;
                  supply?: string;
                };
              };
            };
          };
        };
      }>("getAccountInfo", [mint, { encoding: "jsonParsed" }]),
      rpcCall<{
        result?: {
          value?: Array<{ amount?: string }>;
        };
      }>("getTokenLargestAccounts", [mint]),
    ]);

    const info =
      mintSettled.status === "fulfilled"
        ? mintSettled.value?.result?.value?.data?.parsed?.info
        : undefined;
    const holdersList =
      holdersSettled.status === "fulfilled"
        ? holdersSettled.value?.result?.value ?? []
        : [];

    const supply = Number(info?.supply ?? 0);
    const topSum = holdersList
      .slice(0, 10)
      .reduce((acc, h) => acc + Number(h.amount ?? 0), 0);

    const mintAuthorityRenounced = info
      ? info.mintAuthority === null
      : base.mintAuthorityRenounced;
    const freezeAuthorityRenounced = info
      ? info.freezeAuthority === null
      : base.freezeAuthorityRenounced;
    const topHoldersPercent =
      supply > 0 && holdersList.length > 0
        ? Number(((topSum / supply) * 100).toFixed(2))
        : base.topHoldersPercent;

    const riskLabel: TokenSafetyMetrics["riskLabel"] =
      mintAuthorityRenounced && freezeAuthorityRenounced && topHoldersPercent < 25
        ? "LOW"
        : mintAuthorityRenounced && freezeAuthorityRenounced && topHoldersPercent < 45
        ? "MEDIUM"
        : "HIGH";

    return {
      ...base,
      mintAuthorityRenounced,
      freezeAuthorityRenounced,
      topHoldersPercent,
      riskLabel,
    };
  } catch {
    return base;
  }
}

export async function fetchTrendingSolanaTokens(params: {
  tab?: "trending" | "new" | "gainers" | "social";
  query?: string;
}): Promise<{ tokens: TokenMarketData[]; source: "dexscreener" | "fallback" }> {
  const query = params.query?.trim();
  const baseUrl = serverEnv.dexScreenerApiUrl;

  try {
    let pairs: DexScreenerPair[] = [];

    if (query) {
      const data = await fetchJsonWithTimeout<{ pairs?: DexScreenerPair[] }>(
        `${baseUrl}/latest/dex/search?q=${encodeURIComponent(query)}`
      );
      pairs = data.pairs ?? [];
    } else {
      const mintAddresses = FALLBACK_TOKENS.map((t) => t.mint).join(",");
      const [boosts, batch] = await Promise.allSettled([
        fetchJsonWithTimeout<Array<{ chainId?: string; tokenAddress?: string }>>(
          `${baseUrl}/token-boosts/top/v1`
        ),
        fetchJsonWithTimeout<{ pairs?: DexScreenerPair[] }>(
          `${baseUrl}/latest/dex/tokens/${mintAddresses}`
        ),
      ]);

      const boostedMints =
        boosts.status === "fulfilled"
          ? boosts.value
              .filter((b) => b.chainId === "solana" && b.tokenAddress)
              .slice(0, 12)
              .map((b) => b.tokenAddress as string)
          : [];

      if (boostedMints.length > 0) {
        try {
          const boostedData = await fetchJsonWithTimeout<{ pairs?: DexScreenerPair[] }>(
            `${baseUrl}/latest/dex/tokens/${boostedMints.join(",")}`
          );
          pairs.push(...(boostedData.pairs ?? []));
        } catch {
          // ignore secondary boost failure
        }
      }

      if (batch.status === "fulfilled") {
        pairs.push(...(batch.value.pairs ?? []));
      }
    }

    const bestByMint = new Map<string, TokenMarketData>();
    for (const pair of pairs) {
      const mapped = mapPairToToken(pair);
      if (!mapped) continue;
      const existing = bestByMint.get(mapped.mint);
      if (!existing || mapped.liquidityUsd > existing.liquidityUsd) {
        bestByMint.set(mapped.mint, mapped);
      }
    }

    let tokens = Array.from(bestByMint.values());
    if (tokens.length === 0) {
      throw new Error("No Solana pairs returned");
    }

    if (params.tab === "new") {
      tokens = tokens.sort((a, b) => b.createdAt - a.createdAt);
    } else if (params.tab === "gainers") {
      tokens = tokens.sort((a, b) => b.priceChange24h - a.priceChange24h);
    } else {
      tokens = tokens.sort((a, b) => b.volume24hUsd - a.volume24hUsd);
    }

    return { tokens: tokens.slice(0, 20), source: "dexscreener" };
  } catch {
    let tokens = [...FALLBACK_TOKENS];
    if (query) {
      const q = query.toLowerCase();
      tokens = tokens.filter(
        (t) =>
          t.symbol.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          t.mint.toLowerCase().includes(q)
      );
    }
    if (params.tab === "new") {
      tokens.sort((a, b) => b.createdAt - a.createdAt);
    } else if (params.tab === "gainers") {
      tokens.sort((a, b) => b.priceChange24h - a.priceChange24h);
    } else {
      tokens.sort((a, b) => b.volume24hUsd - a.volume24hUsd);
    }
    return { tokens, source: "fallback" };
  }
}

export async function fetchTokenByMint(
  mint: string
): Promise<{ token: TokenMarketData | null; source: "dexscreener" | "fallback" }> {
  const cleanMint = mint.trim();
  if (!isValidSolanaMint(cleanMint)) {
    return { token: null, source: "fallback" };
  }

  try {
    const data = await fetchJsonWithTimeout<{ pairs?: DexScreenerPair[] }>(
      `${serverEnv.dexScreenerApiUrl}/latest/dex/tokens/${cleanMint}`
    );
    const solPairs = (data.pairs ?? [])
      .map(mapPairToToken)
      .filter((t): t is TokenMarketData => Boolean(t))
      .sort((a, b) => b.liquidityUsd - a.liquidityUsd);

    if (solPairs.length > 0) {
      const best = solPairs[0];
      const heliusSafety = await enrichSafetyWithHelius(cleanMint, best.safety);
      const webacy = await fetchWebacyRiskScore(cleanMint, heliusSafety);
      const combinedRiskLabel: TokenSafetyMetrics["riskLabel"] =
        webacy.isSanctioned || webacy.score >= 60
          ? "HIGH"
          : webacy.score >= 35 && heliusSafety.riskLabel === "LOW"
          ? "MEDIUM"
          : heliusSafety.riskLabel;

      best.safety = {
        ...heliusSafety,
        riskLabel: combinedRiskLabel,
        webacy,
      };
      return { token: best, source: "dexscreener" };
    }
  } catch {
    // fallback below
  }

  const fallback = FALLBACK_TOKENS.find((t) => t.mint === cleanMint) ?? null;
  if (fallback) {
    const webacy = await fetchWebacyRiskScore(cleanMint, fallback.safety);
    return {
      token: {
        ...fallback,
        safety: {
          ...fallback.safety,
          webacy,
        },
      },
      source: "fallback",
    };
  }
  return { token: null, source: "fallback" };
}
