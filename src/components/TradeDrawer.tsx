"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Zap,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  ExternalLink,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import type { SwapOrderQuote, TokenMarketData, TradeSide } from "@/types";
import { useSolPe } from "./providers";
import { formatInr } from "@/lib/format";

const QUICK_INR_PILLS = [500, 1000, 5000, 10000];

export function TradePanel({
  token,
  initialSide = "BUY",
  onTradeComplete,
}: {
  token: TokenMarketData;
  initialSide?: TradeSide;
  onTradeComplete?: () => void;
}) {
  const {
    privyDid,
    walletAddress,
    inrBalance,
    refreshPortfolio,
    openDepositModal,
  } = useSolPe();

  const [side, setSide] = useState<TradeSide>(initialSide);
  const [amountInr, setAmountInr] = useState<string>("1000");
  const [quote, setQuote] = useState<SwapOrderQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [executingStep, setExecutingStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmedTx, setConfirmedTx] = useState<{
    signature: string;
    solscanUrl: string;
    tokenAmount: number;
    tdsInr: number;
  } | null>(null);

  const numericAmount = Number(amountInr);

  useEffect(() => {
    setSide(initialSide);
    setConfirmedTx(null);
    setError(null);
  }, [token.mint, initialSide]);

  useEffect(() => {
    if (!Number.isFinite(numericAmount) || numericAmount < 50) {
      setQuote(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        setQuoting(true);
        setError(null);
        const res = await fetch("/api/swap/order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tokenMint: token.mint,
            tokenSymbol: token.symbol,
            side,
            amountInr: numericAmount,
            takerWalletAddress: walletAddress,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to fetch Jupiter Ultra quote");
        }
        if (!cancelled) {
          setQuote(data.quote);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Quote error");
        }
      } finally {
        if (!cancelled) setQuoting(false);
      }
    }, 240);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [numericAmount, side, token.mint, token.symbol, walletAddress]);

  async function handleExecuteSwap() {
    if (!quote) return;
    setError(null);
    setConfirmedTx(null);

    if (side === "BUY" && numericAmount > inrBalance) {
      setError("Insufficient INR wallet balance. Top up instantly via UPI.");
      return;
    }

    try {
      setExecutingStep("Locking gasless Jupiter Ultra route...");
      await new Promise((r) => setTimeout(r, 320));
      setExecutingStep("Confirming on Solana...");

      const res = await fetch("/api/swap/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: quote.orderId,
          privyDid,
          walletAddress,
          tokenMint: token.mint,
          tokenSymbol: token.symbol,
          side,
          amountInr: numericAmount,
          estimatedTokenAmount: quote.estimatedTokenAmount,
          signedTransactionBase64: null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Swap execution failed");
      }

      await refreshPortfolio();
      setConfirmedTx({
        signature: data.trade.txSignature,
        solscanUrl: data.solscanUrl,
        tokenAmount: data.trade.tokenAmount,
        tdsInr: data.trade.tdsDeductedInr,
      });
      setExecutingStep(null);
      onTradeComplete?.();
    } catch (err) {
      setExecutingStep(null);
      setError(err instanceof Error ? err.message : "Swap failed");
    }
  }

  return (
    <div className="space-y-4">
      {/* BUY / SELL Switch */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#07090e] p-1">
        <button
          type="button"
          onClick={() => {
            setSide("BUY");
            setConfirmedTx(null);
          }}
          className={`rounded-lg py-2.5 text-sm font-extrabold transition ${
            side === "BUY"
              ? "bg-lime-400 text-zinc-950 shadow"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          1-Tap Buy {token.symbol}
        </button>
        <button
          type="button"
          onClick={() => {
            setSide("SELL");
            setConfirmedTx(null);
          }}
          className={`rounded-lg py-2.5 text-sm font-extrabold transition ${
            side === "SELL"
              ? "bg-rose-500 text-white shadow"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          Sell to ₹ INR
        </button>
      </div>

      {/* INR Input + Balance */}
      <div className="rounded-2xl border border-white/10 bg-[#07090e] p-4">
        <div className="mb-2 flex items-center justify-between text-xs text-zinc-400">
          <span>{side === "BUY" ? "You Pay (INR)" : "Sell Value (INR)"}</span>
          <button
            type="button"
            onClick={() => openDepositModal("deposit")}
            className="font-mono text-lime-300 hover:underline"
          >
            Bal: {formatInr(inrBalance)} (+UPI)
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-2xl font-extrabold text-zinc-400">
            ₹
          </span>
          <input
            type="number"
            min={50}
            max={500000}
            value={amountInr}
            onChange={(e) => setAmountInr(e.target.value)}
            className="w-full bg-transparent font-mono text-3xl font-extrabold tabular-nums text-white outline-none"
          />
          <span className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-bold text-zinc-300">
            INR
          </span>
        </div>

        {/* Quick-buy Pills */}
        <div className="mt-3.5 grid grid-cols-4 gap-2">
          {QUICK_INR_PILLS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setAmountInr(String(preset))}
              className={`rounded-lg border py-1.5 font-mono text-xs font-bold transition ${
                Number(amountInr) === preset
                  ? "border-lime-400 bg-lime-400/15 text-lime-300"
                  : "border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/10"
              }`}
            >
              ₹{preset.toLocaleString("en-IN")}
            </button>
          ))}
        </div>
      </div>

      {/* Estimated Output & 1% TDS Compliance Breakdown */}
      <div className="space-y-2.5 rounded-2xl border border-white/10 bg-white/[0.02] p-4 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-zinc-400">
            {side === "BUY" ? `Estimated ${token.symbol}` : "Estimated INR Credit"}
          </span>
          <span className="font-mono text-sm font-bold text-white">
            {quoting ? (
              <span className="inline-flex items-center gap-1 text-zinc-400">
                <Loader2 className="h-3 w-3 animate-spin" /> Routing...
              </span>
            ) : quote ? (
              side === "BUY" ? (
                `${quote.estimatedTokenAmount.toLocaleString("en-IN", {
                  maximumFractionDigits: 4,
                })} ${token.symbol}`
              ) : (
                formatInr(quote.breakdown.netInvestableInr)
              )
            ) : (
              "—"
            )}
          </span>
        </div>

        <div className="h-px bg-white/5" />

        <div className="flex items-center justify-between text-zinc-400">
          <span>1% Indian VDA TDS (Sec 194S)</span>
          <span className="font-mono font-semibold text-amber-300">
            {quote ? `-${formatInr(quote.breakdown.tdsDeductedInr)}` : "1.00%"}
          </span>
        </div>

        <div className="flex items-center justify-between text-zinc-400">
          <span>Platform Integrator Fee (0.5%)</span>
          <span className="font-mono text-zinc-300">
            {quote ? `-${formatInr(quote.breakdown.platformFeeInr)}` : "0.50%"}
          </span>
        </div>

        <div className="flex items-center justify-between text-zinc-400">
          <span>Solana Gas & MEV Protection</span>
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
            <Sparkles className="h-3 w-3" /> ₹0 (Gasless Ultra)
          </span>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <div className="flex-1">
            <p>{error}</p>
            {side === "BUY" && numericAmount > inrBalance && (
              <button
                type="button"
                onClick={() => openDepositModal("deposit")}
                className="mt-1.5 font-bold text-lime-300 underline"
              >
                Deposit ₹ via UPI now →
              </button>
            )}
          </div>
        </div>
      )}

      {confirmedTx && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-100"
        >
          <div className="flex items-center gap-2 font-bold text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            Swap Confirmed on Solana • 1% TDS ({formatInr(confirmedTx.tdsInr)}) Logged
          </div>
          <div className="mt-1.5 flex items-center justify-between text-zinc-300">
            <span>
              {side === "BUY" ? "Received" : "Sold"}:{" "}
              <strong className="font-mono">
                {confirmedTx.tokenAmount.toLocaleString("en-IN", {
                  maximumFractionDigits: 4,
                })}{" "}
                {token.symbol}
              </strong>
            </span>
            <a
              href={confirmedTx.solscanUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-lime-300 hover:underline"
            >
              Solscan <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </motion.div>
      )}

      {/* Primary Action Button */}
      <motion.button
        whileTap={{ scale: 0.98 }}
        type="button"
        disabled={!quote || quoting || Boolean(executingStep)}
        onClick={handleExecuteSwap}
        className={`flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-sm font-extrabold shadow-xl transition disabled:opacity-50 ${
          side === "BUY"
            ? "bg-lime-400 text-zinc-950 shadow-lime-400/20 hover:bg-lime-300"
            : "bg-rose-500 text-white shadow-rose-500/20 hover:bg-rose-400"
        }`}
      >
        {executingStep ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{executingStep}</span>
          </>
        ) : (
          <>
            <Zap className="h-4 w-4 fill-current" />
            <span>
              {side === "BUY"
                ? `Instant Buy ${token.symbol} for ${formatInr(
                    Number.isFinite(numericAmount) ? numericAmount : 0,
                    0
                  )}`
                : `Instant Sell ${token.symbol} to INR`}
            </span>
          </>
        )}
      </motion.button>

      <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
        <span>
          Auto-slippage via Jupiter Ultra • Zero seed phrases • Sec 194S TDS compliant
        </span>
      </div>
    </div>
  );
}

export function TradeDrawer({
  token,
  initialSide = "BUY",
  onClose,
}: {
  token: TokenMarketData | null;
  initialSide?: TradeSide;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {token && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="w-full max-w-md rounded-t-3xl border border-white/10 bg-[#0d121b] p-6 shadow-2xl sm:rounded-3xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {token.imageUrl ? (
                  <img
                    src={token.imageUrl}
                    alt={token.symbol}
                    className="h-10 w-10 rounded-full border border-white/10 object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-lime-400/20 font-bold text-lime-300">
                    {token.symbol.slice(0, 2)}
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-extrabold text-white">
                      {token.symbol}
                    </h3>
                    <span className="font-mono text-xs text-zinc-400">
                      {formatInr(token.priceInr)}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400">{token.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/10 p-2 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <TradePanel token={token} initialSide={initialSide} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
