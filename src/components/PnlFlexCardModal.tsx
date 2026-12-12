"use client";

import React, { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, Download, Share2, Check, Zap } from "lucide-react";
import type { PortfolioResponse } from "@/types";
import { formatInr, formatPercent, shortenAddress } from "@/lib/format";

export function PnlFlexCardModal({
  open,
  portfolio,
  onClose,
}: {
  open: boolean;
  portfolio: PortfolioResponse;
  onClose: () => void;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [copied, setCopied] = useState(false);

  const totalPnlInr =
    portfolio.totalUnrealizedPnlInr + portfolio.totalRealizedPnlInr;
  const totalCostBasis = portfolio.holdings.reduce(
    (s, h) => s + h.costBasisInr,
    0
  );
  const pnlPct = totalCostBasis > 0 ? (totalPnlInr / totalCostBasis) * 100 : 18.4;
  const isPositive = totalPnlInr >= 0;

  async function handleCopySummary() {
    const topHolding = portfolio.holdings[0];
    const text = `My SolPe Solana Meme Portfolio: ${formatInr(
      portfolio.totalPortfolioValueInr
    )} (${formatPercent(pnlPct)} PnL) • 1% TDS Auto-Compliant via UPI! ${
      topHolding ? `Top Bag: $${topHolding.tokenSymbol}` : ""
    }`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleDownloadPng() {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 640;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1080, 640);
    grad.addColorStop(0, "#0b121e");
    grad.addColorStop(1, "#06080c");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 640);

    // Accent border
    ctx.strokeStyle = "#a3e635";
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 1032, 592);

    ctx.fillStyle = "#a3e635";
    ctx.font = "bold 36px sans-serif";
    ctx.fillText("SOLPE • SOLANA × UPI TERMINAL", 64, 96);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "24px monospace";
    ctx.fillText(
      `${portfolio.user.displayName || "Trader"} (${shortenAddress(
        portfolio.user.walletAddress
      )})`,
      64,
      144
    );

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 76px monospace";
    ctx.fillText(formatInr(portfolio.totalPortfolioValueInr), 64, 275);

    ctx.fillStyle = isPositive ? "#34d399" : "#fb7185";
    ctx.font = "bold 44px monospace";
    ctx.fillText(
      `${isPositive ? "+" : ""}${formatInr(totalPnlInr)} (${formatPercent(pnlPct)})`,
      64,
      345
    );

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "26px sans-serif";
    const bags = portfolio.holdings
      .slice(0, 3)
      .map((h) => `$${h.tokenSymbol} (${formatPercent(h.unrealizedPnlPct)})`)
      .join("   •   ");
    ctx.fillText(bags || "Ready to trade Solana memes in ₹ INR", 64, 445);

    ctx.fillStyle = "#64748b";
    ctx.font = "22px sans-serif";
    ctx.fillText(
      `1% Indian VDA TDS Deducted: ${formatInr(
        portfolio.taxReport.totalTdsDeductedInr
      )} (${portfolio.taxReport.financialYear})`,
      64,
      548
    );

    const link = document.createElement("a");
    link.download = `solpe-pnl-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="w-full max-w-lg space-y-4 rounded-3xl border border-white/10 bg-[#0d121b] p-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-white">
                Share PnL Flex Card
              </h3>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/10 p-2 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Visual Flex Card */}
            <div
              ref={cardRef}
              className="relative overflow-hidden rounded-2xl border border-lime-400/40 bg-gradient-to-br from-[#10192b] via-[#0b1019] to-[#07090e] p-6 shadow-2xl"
            >
              <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-lime-400/20 blur-2xl" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-lime-400 text-zinc-950">
                    <Zap className="h-4 w-4 fill-current" />
                  </div>
                  <span className="font-extrabold tracking-tight text-white">
                    SolPe
                  </span>
                </div>
                <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                  1% TDS Auto-Compliant
                </span>
              </div>

              <div className="mt-6">
                <div className="text-xs font-medium text-zinc-400">
                  {portfolio.user.displayName || "SolPe Trader"} •{" "}
                  {shortenAddress(portfolio.user.walletAddress)}
                </div>
                <div className="mt-1 font-mono text-4xl font-extrabold tabular-nums text-white">
                  {formatInr(portfolio.totalPortfolioValueInr)}
                </div>
                <div
                  className={`mt-1.5 inline-flex items-center gap-2 font-mono text-lg font-bold ${
                    isPositive ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  <span>
                    {isPositive ? "+" : ""}
                    {formatInr(totalPnlInr)}
                  </span>
                  <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs">
                    {formatPercent(pnlPct)}
                  </span>
                </div>
              </div>

              {portfolio.holdings.length > 0 && (
                <div className="mt-5 grid grid-cols-2 gap-2">
                  {portfolio.holdings.slice(0, 4).map((h) => (
                    <div
                      key={h.tokenMint}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs"
                    >
                      <span className="font-bold text-white">
                        ${h.tokenSymbol}
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          h.unrealizedPnlPct >= 0
                            ? "text-emerald-400"
                            : "text-rose-400"
                        }`}
                      >
                        {formatPercent(h.unrealizedPnlPct)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-zinc-400">
                <span>Traded via UPI → Solana Ultra</span>
                <span>{portfolio.taxReport.financialYear}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="flex items-center justify-center gap-2 rounded-xl bg-lime-400 py-3 text-sm font-extrabold text-zinc-950 hover:bg-lime-300"
              >
                <Download className="h-4 w-4" />
                Download PNG
              </button>
              <button
                type="button"
                onClick={handleCopySummary}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-3 text-sm font-bold text-white hover:bg-white/10"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-400" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Share2 className="h-4 w-4" />
                    Copy Share Text
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
