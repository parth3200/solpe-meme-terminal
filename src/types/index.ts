export type FeedTab = "trending" | "new" | "gainers" | "social";

export type TradeSide = "BUY" | "SELL";

export type KycStatus = "pending" | "verified";

export type LedgerEntryType =
  | "deposit"
  | "withdrawal"
  | "trade_debit"
  | "trade_credit";

export type LedgerStatus = "pending" | "confirmed" | "failed" | "reversed";

export interface WebacyRiskIssue {
  tag: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  description: string;
}

export interface WebacyRiskProfile {
  score: number;
  level: "SAFE" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  isSanctioned: boolean;
  source: "webacy" | "sandbox-heuristic";
  issues: WebacyRiskIssue[];
  checkedAt: string;
}

export interface TokenSafetyMetrics {
  mintAuthorityRenounced: boolean;
  freezeAuthorityRenounced: boolean;
  topHoldersPercent: number;
  lpBurnedPercent: number;
  isPumpFunGraduate: boolean;
  riskLabel: "LOW" | "MEDIUM" | "HIGH";
  webacy?: WebacyRiskProfile;
}

export interface TokenMarketData {
  mint: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  pairAddress: string;
  dexId: string;
  priceUsd: number;
  priceInr: number;
  priceChange5m: number;
  priceChange1h: number;
  priceChange24h: number;
  volume24hUsd: number;
  liquidityUsd: number;
  marketCapUsd: number;
  fdvUsd: number;
  txns24hBuys: number;
  txns24hSells: number;
  createdAt: number;
  dexScreenerUrl: string;
  safety: TokenSafetyMetrics;
}

export interface SocialTradeEvent {
  id: string;
  traderHandle: string;
  walletAddress: string;
  tokenMint: string;
  tokenSymbol: string;
  side: TradeSide;
  amountInr: number;
  tokenAmount: number;
  txSignature: string;
  createdAt: string;
}

export interface TdsBreakdown {
  side: TradeSide;
  grossAmountInr: number;
  tdsDeductedInr: number;
  tdsRateBps: number;
  platformFeeInr: number;
  platformFeeBps: number;
  netInvestableInr: number;
  netAmountUsdc: number;
  usdToInrRate: number;
  tdsRuleNote: string;
}

export interface SwapOrderQuote {
  orderId: string;
  mode: "live" | "sandbox";
  inputMint: string;
  outputMint: string;
  tokenSymbol: string;
  side: TradeSide;
  inAmountAtomic: string;
  outAmountAtomic: string;
  estimatedTokenAmount: number;
  priceImpactPct: number;
  slippageBps: number;
  gasless: boolean;
  unsignedTransactionBase64: string | null;
  breakdown: TdsBreakdown;
  expiresAt: string;
}

export interface UserProfile {
  id: string;
  privyDid: string;
  walletAddress: string;
  displayName: string | null;
  kycStatus: KycStatus;
  createdAt: string;
}

export interface InrLedgerEntry {
  id: string;
  userId: string;
  type: LedgerEntryType;
  amountInr: number;
  gatewayRefId: string | null;
  status: LedgerStatus;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface TradeRecord {
  id: string;
  userId: string;
  tokenMint: string;
  tokenSymbol: string;
  side: TradeSide;
  grossAmountInr: number;
  tdsDeductedInr: number;
  platformFeeInr: number;
  netAmountUsdc: number;
  tokenAmount: number;
  executionPriceInr: number;
  txSignature: string;
  status: "pending" | "confirmed" | "failed";
  createdAt: string;
}

export interface PortfolioHolding {
  tokenMint: string;
  tokenSymbol: string;
  tokenName: string;
  imageUrl: string | null;
  quantity: number;
  avgBuyPriceInr: number;
  currentPriceInr: number;
  currentValueInr: number;
  currentValueUsd: number;
  costBasisInr: number;
  unrealizedPnlInr: number;
  unrealizedPnlPct: number;
}

export type TaxpayerCategory = "specified_individual_huf" | "general_trader";

export interface VdaThresholdStatus {
  category: TaxpayerCategory;
  thresholdInr: number;
  cumulativeVolumeInr: number;
  remainingExemptInr: number;
  utilizationPct: number;
  thresholdCrossed: boolean;
}

export interface TaxReportSummary {
  financialYear: string;
  totalTrades: number;
  totalGrossVolumeInr: number;
  totalTdsDeductedInr: number;
  totalPlatformFeeInr: number;
  totalNetUsdc: number;
  lastTradeAt: string | null;
}

export interface PortfolioResponse {
  user: UserProfile;
  inrBalance: number;
  totalPortfolioValueInr: number;
  totalPortfolioValueUsd: number;
  totalUnrealizedPnlInr: number;
  totalRealizedPnlInr: number;
  holdings: PortfolioHolding[];
  recentTrades: TradeRecord[];
  ledgerEntries: InrLedgerEntry[];
  taxReport: TaxReportSummary;
  mode: "live" | "sandbox";
}
