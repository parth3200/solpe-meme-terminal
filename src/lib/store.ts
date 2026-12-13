import crypto from "node:crypto";
import type {
  InrLedgerEntry,
  PortfolioHolding,
  PortfolioResponse,
  SocialTradeEvent,
  TaxReportSummary,
  TradeRecord,
  TradeSide,
  UserProfile,
} from "@/types";
import { getSupabaseAdmin } from "./supabase/server";
import { serverEnv } from "./env";
import { getIndianFinancialYear } from "./tds";
import { fetchTokenByMint } from "./dexscreener";

interface SandboxState {
  users: Map<string, UserProfile>;
  ledger: InrLedgerEntry[];
  trades: TradeRecord[];
  socialFeed: SocialTradeEvent[];
}

const globalForStore = globalThis as unknown as {
  __solpeSandboxStore?: SandboxState;
};

function getSandboxStore(): SandboxState {
  if (!globalForStore.__solpeSandboxStore) {
    const demoUserId = "00000000-0000-4000-8000-000000000001";
    const demoDid = "did:privy:solpe_demo_trader";
    const demoWallet = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
    const now = new Date();
    const earlier = new Date(now.getTime() - 3600_000 * 4).toISOString();
    const recent = new Date(now.getTime() - 600_000).toISOString();

    const users = new Map<string, UserProfile>();
    users.set(demoDid, {
      id: demoUserId,
      privyDid: demoDid,
      walletAddress: demoWallet,
      displayName: "Aarav.sol",
      kycStatus: "verified",
      createdAt: earlier,
    });

    const ledger: InrLedgerEntry[] = [
      {
        id: "led_init_1",
        userId: demoUserId,
        type: "deposit",
        amountInr: 25000,
        gatewayRefId: "pay_sbx_init_001",
        status: "confirmed",
        metadata: { method: "upi", app: "gpay", vpa: "aarav@okicici" },
        createdAt: earlier,
      },
      {
        id: "led_init_2",
        userId: demoUserId,
        type: "trade_debit",
        amountInr: 5000,
        gatewayRefId: null,
        status: "confirmed",
        metadata: { tokenSymbol: "WIF", side: "BUY" },
        createdAt: recent,
      },
      {
        id: "led_init_3",
        userId: demoUserId,
        type: "trade_debit",
        amountInr: 2500,
        gatewayRefId: null,
        status: "confirmed",
        metadata: { tokenSymbol: "PNUT", side: "BUY" },
        createdAt: recent,
      },
    ];

    const trades: TradeRecord[] = [
      {
        id: "trd_init_1",
        userId: demoUserId,
        tokenMint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
        tokenSymbol: "WIF",
        side: "BUY",
        grossAmountInr: 5000,
        tdsDeductedInr: 50,
        platformFeeInr: 25,
        netAmountUsdc: 56.936416,
        tokenAmount: 540,
        executionPriceInr: 9.25,
        txSignature: "5xWIFGaslessUltraSwapDemoSig98kLmN2pQ7rS4tV6wX8yZ1aB3c",
        status: "confirmed",
        createdAt: recent,
      },
      {
        id: "trd_init_2",
        userId: demoUserId,
        tokenMint: "2qEHjDLDLbuBgRYvsxhc5D6uDWAivNFZGan56P1tpump",
        tokenSymbol: "PNUT",
        side: "BUY",
        grossAmountInr: 2500,
        tdsDeductedInr: 25,
        platformFeeInr: 12.5,
        netAmountUsdc: 28.468208,
        tokenAmount: 1420,
        executionPriceInr: 1.76,
        txSignature: "3pPNUTGaslessUltraSwapDemoSig44mN8pQ1rS9tV2wX5yZ7aB6c",
        status: "confirmed",
        createdAt: recent,
      },
    ];

    const socialFeed: SocialTradeEvent[] = [
      {
        id: "soc_1",
        traderHandle: "rohan.sol",
        walletAddress: "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin",
        tokenMint: "9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump",
        tokenSymbol: "FARTCOIN",
        side: "BUY",
        amountInr: 10000,
        tokenAmount: 121.14,
        txSignature: "4nFartDemoSig88aBcDeFgHiJkLmNoPqRsTuVwXyZ123456",
        createdAt: new Date(now.getTime() - 25_000).toISOString(),
      },
      {
        id: "soc_2",
        traderHandle: "ananya_upi",
        walletAddress: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
        tokenMint: "2qEHjDLDLbuBgRYvsxhc5D6uDWAivNFZGan56P1tpump",
        tokenSymbol: "PNUT",
        side: "BUY",
        amountInr: 5000,
        tokenAmount: 83.73,
        txSignature: "2kPnutDemoSig77aBcDeFgHiJkLmNoPqRsTuVwXyZ789012",
        createdAt: new Date(now.getTime() - 95_000).toISOString(),
      },
      {
        id: "soc_3",
        traderHandle: "kabir.pump",
        walletAddress: "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P",
        tokenMint: "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr",
        tokenSymbol: "POPCAT",
        side: "SELL",
        amountInr: 15000,
        tokenAmount: 120.28,
        txSignature: "7mPopcDemoSig66aBcDeFgHiJkLmNoPqRsTuVwXyZ345678",
        createdAt: new Date(now.getTime() - 185_000).toISOString(),
      },
      {
        id: "soc_4",
        traderHandle: "meera_degen",
        walletAddress: "3vN7x9kL2mP4qR6sT8uV1wX3yZ5aB7cD9eF1gH3jK5mN",
        tokenMint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
        tokenSymbol: "BONK",
        side: "BUY",
        amountInr: 1000,
        tokenAmount: 358181.8,
        txSignature: "8qBonkDemoSig55aBcDeFgHiJkLmNoPqRsTuVwXyZ901234",
        createdAt: new Date(now.getTime() - 310_000).toISOString(),
      },
    ];

    globalForStore.__solpeSandboxStore = {
      users,
      ledger,
      trades,
      socialFeed,
    };
  }
  return globalForStore.__solpeSandboxStore;
}

export function resetSandboxStoreForTests(): void {
  delete globalForStore.__solpeSandboxStore;
}

export async function ensureUser(params: {
  privyDid: string;
  walletAddress: string;
  displayName?: string | null;
}): Promise<UserProfile> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data: existing } = await supabase
      .from("users")
      .select("*")
      .eq("privy_did", params.privyDid)
      .maybeSingle();

    if (existing) {
      return {
        id: existing.id,
        privyDid: existing.privy_did,
        walletAddress: existing.wallet_address,
        displayName: existing.display_name,
        kycStatus: existing.kyc_status,
        createdAt: existing.created_at,
      };
    }

    const { data: created, error } = await supabase
      .from("users")
      .insert({
        privy_did: params.privyDid,
        wallet_address: params.walletAddress,
        display_name: params.displayName ?? null,
      })
      .select("*")
      .single();

    if (error || !created) {
      throw new Error(error?.message || "Failed to create Supabase user");
    }

    return {
      id: created.id,
      privyDid: created.privy_did,
      walletAddress: created.wallet_address,
      displayName: created.display_name,
      kycStatus: created.kyc_status,
      createdAt: created.created_at,
    };
  }

  const store = getSandboxStore();
  const existing = store.users.get(params.privyDid);
  if (existing) {
    if (params.walletAddress && existing.walletAddress !== params.walletAddress) {
      existing.walletAddress = params.walletAddress;
    }
    return existing;
  }

  const newUser: UserProfile = {
    id: crypto.randomUUID(),
    privyDid: params.privyDid,
    walletAddress: params.walletAddress,
    displayName: params.displayName ?? "SolPe Trader",
    kycStatus: "pending",
    createdAt: new Date().toISOString(),
  };
  store.users.set(params.privyDid, newUser);

  // Seed ₹25,000 starter sandbox credit so fresh wallets can immediately test 1-tap swaps
  store.ledger.unshift({
    id: `led_${crypto.randomBytes(5).toString("hex")}`,
    userId: newUser.id,
    type: "deposit",
    amountInr: 25000,
    gatewayRefId: `pay_sbx_welcome_${crypto.randomBytes(4).toString("hex")}`,
    status: "confirmed",
    metadata: { method: "sandbox_welcome_credit" },
    createdAt: new Date().toISOString(),
  });

  return newUser;
}

export async function getUserInrBalance(userId: string): Promise<number> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase.rpc("get_user_inr_balance", {
      p_user_id: userId,
    });
    if (error) throw new Error(error.message);
    return Number(data ?? 0);
  }

  const store = getSandboxStore();
  let paise = 0;
  for (const row of store.ledger) {
    if (row.userId !== userId) continue;
    const isCredit = row.type === "deposit" || row.type === "trade_credit";
    const rowPaise = Math.round(row.amountInr * 100);
    if (row.status === "confirmed") {
      paise += isCredit ? rowPaise : -rowPaise;
    } else if (
      row.status === "pending" &&
      (row.type === "withdrawal" || row.type === "trade_debit")
    ) {
      paise -= rowPaise;
    }
  }
  return Math.max(0, paise / 100);
}

export async function recordPendingUpiDeposit(params: {
  userId: string;
  amountInr: number;
  gatewayRefId: string;
  metadata?: Record<string, unknown>;
}): Promise<InrLedgerEntry> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("inr_ledger")
      .insert({
        user_id: params.userId,
        type: "deposit",
        amount_inr: Number(params.amountInr.toFixed(2)),
        gateway_ref_id: params.gatewayRefId,
        status: "pending",
        metadata: params.metadata ?? {},
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message || "Failed to insert pending UPI deposit");
    }
    return mapLedgerRow(data);
  }

  const store = getSandboxStore();
  const entry: InrLedgerEntry = {
    id: `led_${crypto.randomBytes(5).toString("hex")}`,
    userId: params.userId,
    type: "deposit",
    amountInr: Number(params.amountInr.toFixed(2)),
    gatewayRefId: params.gatewayRefId,
    status: "pending",
    metadata: params.metadata ?? {},
    createdAt: new Date().toISOString(),
  };
  store.ledger.unshift(entry);
  return entry;
}

export async function confirmUpiDeposit(params: {
  userId?: string;
  amountInr: number;
  gatewayRefId: string;
  metadata?: Record<string, unknown>;
}): Promise<{ entry: InrLedgerEntry; idempotentReplay: boolean }> {
  const paymentId =
    typeof params.metadata?.paymentId === "string" && params.metadata.paymentId
      ? params.metadata.paymentId
      : null;

  const supabase = getSupabaseAdmin();
  if (supabase) {
    let resolvedUserId = params.userId;
    if (!resolvedUserId) {
      const { data: existingOrder } = await supabase
        .from("inr_ledger")
        .select("user_id, status")
        .eq("gateway_ref_id", params.gatewayRefId)
        .maybeSingle();
      resolvedUserId = existingOrder?.user_id;
    }

    const { data: existingByRef } = await supabase
      .from("inr_ledger")
      .select("*")
      .eq("gateway_ref_id", params.gatewayRefId)
      .eq("status", "confirmed")
      .maybeSingle();

    if (existingByRef) {
      return {
        entry: mapLedgerRow(existingByRef),
        idempotentReplay: true,
      };
    }

    if (paymentId) {
      const { data: existingByPaymentId } = await supabase
        .from("inr_ledger")
        .select("*")
        .contains("metadata", { paymentId })
        .eq("status", "confirmed")
        .maybeSingle();

      if (existingByPaymentId) {
        return {
          entry: mapLedgerRow(existingByPaymentId),
          idempotentReplay: true,
        };
      }
    }

    if (!resolvedUserId) {
      throw new Error("Unable to resolve user_id for UPI webhook credit");
    }

    const { data, error } = await supabase.rpc("credit_upi_deposit", {
      p_user_id: resolvedUserId,
      p_amount_inr: params.amountInr,
      p_gateway_ref_id: params.gatewayRefId,
      p_metadata: params.metadata ?? {},
    });
    if (error || !data) {
      throw new Error(error?.message || "credit_upi_deposit RPC failed");
    }
    return { entry: mapLedgerRow(data), idempotentReplay: false };
  }

  const store = getSandboxStore();
  const existing = store.ledger.find(
    (l) =>
      l.gatewayRefId === params.gatewayRefId ||
      (paymentId !== null && l.metadata?.paymentId === paymentId)
  );

  const roundedAmount = Number(params.amountInr.toFixed(2));
  if (existing) {
    if (Math.round(existing.amountInr * 100) !== Math.round(roundedAmount * 100)) {
      throw new Error(
        `Amount mismatch for ${params.gatewayRefId}: expected ₹${existing.amountInr.toFixed(2)}, got ₹${roundedAmount.toFixed(2)}`
      );
    }
    if (existing.status === "failed" || existing.status === "reversed") {
      throw new Error(`Order ${params.gatewayRefId} is already marked ${existing.status}`);
    }
    if (existing.status === "confirmed") {
      return { entry: existing, idempotentReplay: true };
    }
    existing.status = "confirmed";
    existing.metadata = { ...existing.metadata, ...(params.metadata ?? {}) };
    return { entry: existing, idempotentReplay: false };
  }

  if (!params.userId) {
    throw new Error("Missing userId for new UPI deposit");
  }

  const entry: InrLedgerEntry = {
    id: `led_${crypto.randomBytes(5).toString("hex")}`,
    userId: params.userId,
    type: "deposit",
    amountInr: roundedAmount,
    gatewayRefId: params.gatewayRefId,
    status: "confirmed",
    metadata: params.metadata ?? {},
    createdAt: new Date().toISOString(),
  };
  store.ledger.unshift(entry);
  return { entry, idempotentReplay: false };
}

export async function markUpiDepositFailed(params: {
  gatewayRefId: string;
  metadata?: Record<string, unknown>;
}): Promise<InrLedgerEntry | null> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase.rpc("mark_upi_deposit_failed", {
      p_gateway_ref_id: params.gatewayRefId,
      p_metadata: params.metadata ?? {},
    });
    if (error) throw new Error(error.message);
    return data ? mapLedgerRow(data) : null;
  }

  const store = getSandboxStore();
  const existing = store.ledger.find(
    (l) => l.gatewayRefId === params.gatewayRefId && l.status === "pending"
  );
  if (!existing) return null;
  existing.status = "failed";
  existing.metadata = { ...existing.metadata, ...(params.metadata ?? {}) };
  return existing;
}

export async function recordUpiWithdrawal(params: {
  userId: string;
  amountInr: number;
  upiVpa: string;
}): Promise<{ entry: InrLedgerEntry; newBalanceInr: number }> {
  const balance = await getUserInrBalance(params.userId);
  if (balance < params.amountInr) {
    throw new Error(
      `Insufficient INR balance (available ₹${balance.toFixed(2)}, requested ₹${params.amountInr.toFixed(2)})`
    );
  }

  const gatewayRefId = `payout_${crypto.randomBytes(6).toString("hex")}`;
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data, error } = await supabase
      .from("inr_ledger")
      .insert({
        user_id: params.userId,
        type: "withdrawal",
        amount_inr: Number(params.amountInr.toFixed(2)),
        gateway_ref_id: gatewayRefId,
        status: "confirmed",
        metadata: { vpa: params.upiVpa, rail: "UPI_IMPS" },
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message || "Failed to process UPI withdrawal");
    }
    const newBalanceInr = await getUserInrBalance(params.userId);
    return { entry: mapLedgerRow(data), newBalanceInr };
  }

  const store = getSandboxStore();
  const entry: InrLedgerEntry = {
    id: `led_${crypto.randomBytes(5).toString("hex")}`,
    userId: params.userId,
    type: "withdrawal",
    amountInr: Number(params.amountInr.toFixed(2)),
    gatewayRefId,
    status: "confirmed",
    metadata: { vpa: params.upiVpa, rail: "UPI_IMPS" },
    createdAt: new Date().toISOString(),
  };
  store.ledger.unshift(entry);
  const newBalanceInr = await getUserInrBalance(params.userId);
  return { entry, newBalanceInr };
}

export async function recordExecutedSwap(params: {
  user: UserProfile;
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
}): Promise<{ trade: TradeRecord; newBalanceInr: number }> {
  const balance = await getUserInrBalance(params.user.id);
  if (params.side === "BUY" && balance < params.grossAmountInr) {
    throw new Error(
      `Insufficient INR balance (available ₹${balance.toFixed(2)}, required ₹${params.grossAmountInr.toFixed(2)})`
    );
  }

  if (params.side === "SELL") {
    const supabaseCheck = getSupabaseAdmin();
    let heldTokens = 0;
    if (supabaseCheck) {
      const { data: tokenTrades } = await supabaseCheck
        .from("trades")
        .select("side, token_amount")
        .eq("user_id", params.user.id)
        .eq("token_mint", params.tokenMint)
        .eq("status", "confirmed");
      for (const t of tokenTrades ?? []) {
        heldTokens += t.side === "BUY" ? Number(t.token_amount) : -Number(t.token_amount);
      }
    } else {
      for (const t of getSandboxStore().trades) {
        if (
          t.userId === params.user.id &&
          t.tokenMint === params.tokenMint &&
          t.status === "confirmed"
        ) {
          heldTokens += t.side === "BUY" ? t.tokenAmount : -t.tokenAmount;
        }
      }
    }
    if (heldTokens <= 0 || heldTokens * 1.001 < params.tokenAmount) {
      throw new Error(
        `Insufficient ${params.tokenSymbol} balance to sell (available ${Math.max(0, heldTokens).toFixed(4)} ${params.tokenSymbol})`
      );
    }
  }

  const netCreditInr = Number(
    Math.max(
      0,
      params.grossAmountInr - params.tdsDeductedInr - params.platformFeeInr
    ).toFixed(2)
  );

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const ledgerAmount =
      params.side === "BUY" ? params.grossAmountInr : netCreditInr;

    const { error: ledgerError } = await supabase.from("inr_ledger").insert({
      user_id: params.user.id,
      type: params.side === "BUY" ? "trade_debit" : "trade_credit",
      amount_inr: ledgerAmount,
      gateway_ref_id: null,
      status: "confirmed",
      metadata: {
        tokenMint: params.tokenMint,
        tokenSymbol: params.tokenSymbol,
        txSignature: params.txSignature,
        tdsDeductedInr: params.tdsDeductedInr,
      },
    });
    if (ledgerError) throw new Error(ledgerError.message);

    const { data: tradeData, error: tradeError } = await supabase
      .from("trades")
      .insert({
        user_id: params.user.id,
        token_mint: params.tokenMint,
        token_symbol: params.tokenSymbol,
        side: params.side,
        gross_amount_inr: params.grossAmountInr,
        tds_deducted_inr: params.tdsDeductedInr,
        platform_fee_inr: params.platformFeeInr,
        net_amount_usdc: params.netAmountUsdc,
        token_amount: params.tokenAmount,
        execution_price_inr: params.executionPriceInr,
        tx_signature: params.txSignature,
        status: "confirmed",
      })
      .select("*")
      .single();

    if (tradeError || !tradeData) {
      throw new Error(tradeError?.message || "Failed to log trade");
    }

    const newBalanceInr = await getUserInrBalance(params.user.id);
    return { trade: mapTradeRow(tradeData), newBalanceInr };
  }

  const store = getSandboxStore();
  const trade: TradeRecord = {
    id: `trd_${crypto.randomBytes(5).toString("hex")}`,
    userId: params.user.id,
    tokenMint: params.tokenMint,
    tokenSymbol: params.tokenSymbol,
    side: params.side,
    grossAmountInr: params.grossAmountInr,
    tdsDeductedInr: params.tdsDeductedInr,
    platformFeeInr: params.platformFeeInr,
    netAmountUsdc: params.netAmountUsdc,
    tokenAmount: params.tokenAmount,
    executionPriceInr: params.executionPriceInr,
    txSignature: params.txSignature,
    status: "confirmed",
    createdAt: new Date().toISOString(),
  };
  store.trades.unshift(trade);

  store.ledger.unshift({
    id: `led_${crypto.randomBytes(5).toString("hex")}`,
    userId: params.user.id,
    type: params.side === "BUY" ? "trade_debit" : "trade_credit",
    amountInr: params.side === "BUY" ? params.grossAmountInr : netCreditInr,
    gatewayRefId: null,
    status: "confirmed",
    metadata: {
      tokenMint: params.tokenMint,
      tokenSymbol: params.tokenSymbol,
      txSignature: params.txSignature,
    },
    createdAt: trade.createdAt,
  });

  store.socialFeed.unshift({
    id: `soc_${crypto.randomBytes(4).toString("hex")}`,
    traderHandle: params.user.displayName || "you.sol",
    walletAddress: params.user.walletAddress,
    tokenMint: params.tokenMint,
    tokenSymbol: params.tokenSymbol,
    side: params.side,
    amountInr: params.grossAmountInr,
    tokenAmount: params.tokenAmount,
    txSignature: params.txSignature,
    createdAt: trade.createdAt,
  });
  if (store.socialFeed.length > 30) {
    store.socialFeed.length = 30;
  }

  const newBalanceInr = await getUserInrBalance(params.user.id);
  return { trade, newBalanceInr };
}

export async function getPortfolioData(params: {
  privyDid: string;
  walletAddress: string;
}): Promise<PortfolioResponse> {
  const user = await ensureUser(params);
  const supabase = getSupabaseAdmin();

  let trades: TradeRecord[] = [];
  let ledgerEntries: InrLedgerEntry[] = [];
  let mode: "live" | "sandbox" = "sandbox";

  if (supabase) {
    mode = "live";
    const [tradesRes, ledgerRes] = await Promise.all([
      supabase
        .from("trades")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("inr_ledger")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    trades = (tradesRes.data ?? []).map(mapTradeRow);
    ledgerEntries = (ledgerRes.data ?? []).map(mapLedgerRow);
  } else {
    const store = getSandboxStore();
    trades = store.trades.filter((t) => t.userId === user.id);
    ledgerEntries = store.ledger.filter((l) => l.userId === user.id);
  }

  const inrBalance = await getUserInrBalance(user.id);

  // Aggregate holdings chronologically (FIFO/avg-cost basis)
  const sortedTrades = [...trades].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  const posMap = new Map<
    string,
    {
      tokenMint: string;
      tokenSymbol: string;
      qty: number;
      costBasisInr: number;
      realizedPnlInr: number;
    }
  >();

  for (const t of sortedTrades) {
    if (t.status !== "confirmed") continue;
    const pos = posMap.get(t.tokenMint) ?? {
      tokenMint: t.tokenMint,
      tokenSymbol: t.tokenSymbol,
      qty: 0,
      costBasisInr: 0,
      realizedPnlInr: 0,
    };

    if (t.side === "BUY") {
      pos.qty += t.tokenAmount;
      pos.costBasisInr += t.grossAmountInr;
    } else {
      const avgCost = pos.qty > 0 ? pos.costBasisInr / pos.qty : 0;
      const soldQty = Math.min(pos.qty, t.tokenAmount);
      const costRemoved = avgCost * soldQty;
      const proceedsInr = t.grossAmountInr - t.tdsDeductedInr - t.platformFeeInr;
      pos.realizedPnlInr += proceedsInr - costRemoved;
      pos.qty = Math.max(0, pos.qty - soldQty);
      pos.costBasisInr = Math.max(0, pos.costBasisInr - costRemoved);
    }
    posMap.set(t.tokenMint, pos);
  }

  let totalRealizedPnlInr = 0;
  const openPositions = Array.from(posMap.values()).filter((p) => {
    totalRealizedPnlInr += p.realizedPnlInr;
    return p.qty > 0.000001;
  });

  const marketResults = await Promise.all(
    openPositions.map((p) => fetchTokenByMint(p.tokenMint))
  );

  const holdings: PortfolioHolding[] = openPositions.map((pos, idx) => {
    const market = marketResults[idx]?.token;
    const currentPriceInr =
      market?.priceInr ?? (pos.qty > 0 ? pos.costBasisInr / pos.qty : 0);
    const avgBuyPriceInr = pos.qty > 0 ? pos.costBasisInr / pos.qty : 0;
    const currentValueInr = Number((pos.qty * currentPriceInr).toFixed(2));
    const currentValueUsd = Number(
      (currentValueInr / serverEnv.usdToInrRate).toFixed(2)
    );
    const unrealizedPnlInr = Number(
      (currentValueInr - pos.costBasisInr).toFixed(2)
    );
    const unrealizedPnlPct =
      pos.costBasisInr > 0
        ? Number(((unrealizedPnlInr / pos.costBasisInr) * 100).toFixed(2))
        : 0;

    return {
      tokenMint: pos.tokenMint,
      tokenSymbol: market?.symbol ?? pos.tokenSymbol,
      tokenName: market?.name ?? pos.tokenSymbol,
      imageUrl: market?.imageUrl ?? null,
      quantity: Number(pos.qty.toFixed(6)),
      avgBuyPriceInr: Number(avgBuyPriceInr.toFixed(6)),
      currentPriceInr: Number(currentPriceInr.toFixed(6)),
      currentValueInr,
      currentValueUsd,
      costBasisInr: Number(pos.costBasisInr.toFixed(2)),
      unrealizedPnlInr,
      unrealizedPnlPct,
    };
  });

  const holdingsValueInr = holdings.reduce(
    (sum, h) => sum + h.currentValueInr,
    0
  );
  const totalUnrealizedPnlInr = Number(
    holdings.reduce((sum, h) => sum + h.unrealizedPnlInr, 0).toFixed(2)
  );
  const totalPortfolioValueInr = Number((inrBalance + holdingsValueInr).toFixed(2));
  const totalPortfolioValueUsd = Number(
    (totalPortfolioValueInr / serverEnv.usdToInrRate).toFixed(2)
  );

  const fy = getIndianFinancialYear();
  const confirmedTrades = trades.filter((t) => t.status === "confirmed");
  const taxReport: TaxReportSummary = {
    financialYear: fy,
    totalTrades: confirmedTrades.length,
    totalGrossVolumeInr: Number(
      confirmedTrades
        .reduce((s, t) => s + t.grossAmountInr, 0)
        .toFixed(2)
    ),
    totalTdsDeductedInr: Number(
      confirmedTrades
        .reduce((s, t) => s + t.tdsDeductedInr, 0)
        .toFixed(2)
    ),
    totalPlatformFeeInr: Number(
      confirmedTrades
        .reduce((s, t) => s + t.platformFeeInr, 0)
        .toFixed(2)
    ),
    totalNetUsdc: Number(
      confirmedTrades
        .reduce((s, t) => s + t.netAmountUsdc, 0)
        .toFixed(6)
    ),
    lastTradeAt: confirmedTrades[0]?.createdAt ?? null,
  };

  return {
    user,
    inrBalance,
    totalPortfolioValueInr,
    totalPortfolioValueUsd,
    totalUnrealizedPnlInr,
    totalRealizedPnlInr: Number(totalRealizedPnlInr.toFixed(2)),
    holdings,
    recentTrades: trades,
    ledgerEntries,
    taxReport,
    mode,
  };
}

export async function getLiveSocialTrades(): Promise<SocialTradeEvent[]> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data } = await supabase
      .from("trades")
      .select("id, token_mint, token_symbol, side, gross_amount_inr, token_amount, tx_signature, created_at, users(display_name, wallet_address)")
      .eq("status", "confirmed")
      .order("created_at", { ascending: false })
      .limit(20);

    if (data && data.length > 0) {
      return data.map((row) => {
        const userObj = Array.isArray(row.users) ? row.users[0] : row.users;
        return {
          id: row.id,
          traderHandle:
            (userObj as { display_name?: string | null } | null)?.display_name ||
            "trader.sol",
          walletAddress:
            (userObj as { wallet_address?: string } | null)?.wallet_address ||
            "",
          tokenMint: row.token_mint,
          tokenSymbol: row.token_symbol,
          side: row.side as TradeSide,
          amountInr: Number(row.gross_amount_inr),
          tokenAmount: Number(row.token_amount),
          txSignature: row.tx_signature,
          createdAt: row.created_at,
        };
      });
    }
  }

  return getSandboxStore().socialFeed;
}

export async function verifyUserKyc(params: {
  privyDid: string;
  walletAddress: string;
  panHash: string;
}): Promise<UserProfile> {
  const user = await ensureUser({
    privyDid: params.privyDid,
    walletAddress: params.walletAddress,
  });

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("users")
      .update({
        kyc_status: "verified",
        pan_number_hash: params.panHash,
      })
      .eq("id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message || "Failed to update KYC status");
    }
    return {
      id: data.id,
      privyDid: data.privy_did,
      walletAddress: data.wallet_address,
      displayName: data.display_name,
      kycStatus: data.kyc_status,
      createdAt: data.created_at,
    };
  }

  user.kycStatus = "verified";
  return user;
}

function mapLedgerRow(row: Record<string, unknown>): InrLedgerEntry {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    type: row.type as InrLedgerEntry["type"],
    amountInr: Number(row.amount_inr),
    gatewayRefId: row.gateway_ref_id ? String(row.gateway_ref_id) : null,
    status: row.status as InrLedgerEntry["status"],
    metadata: (row.metadata as Record<string, unknown>) ?? {},
    createdAt: String(row.created_at),
  };
}

function mapTradeRow(row: Record<string, unknown>): TradeRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    tokenMint: String(row.token_mint),
    tokenSymbol: String(row.token_symbol),
    side: row.side as TradeSide,
    grossAmountInr: Number(row.gross_amount_inr),
    tdsDeductedInr: Number(row.tds_deducted_inr),
    platformFeeInr: Number(row.platform_fee_inr),
    netAmountUsdc: Number(row.net_amount_usdc),
    tokenAmount: Number(row.token_amount),
    executionPriceInr: Number(row.execution_price_inr ?? 0),
    txSignature: String(row.tx_signature),
    status: row.status as TradeRecord["status"],
    createdAt: String(row.created_at),
  };
}
