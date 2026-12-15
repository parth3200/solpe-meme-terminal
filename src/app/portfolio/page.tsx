"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Share2,
  Download,
  ShieldCheck,
  ArrowDownLeft,
  ArrowUpRight,
  FileSpreadsheet,
  ExternalLink,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { useSolPe } from "@/components/providers";
import { PnlFlexCardModal } from "@/components/PnlFlexCardModal";
import { formatInr, formatPercent, timeAgo } from "@/lib/format";
import { calculateVdaExemptionStatus } from "@/lib/tds";
import type { TaxpayerCategory } from "@/types";

export default function PortfolioPage() {
  const {
    privyDid,
    walletAddress,
    portfolio,
    loadingPortfolio,
    refreshPortfolio,
    openDepositModal,
  } = useSolPe();

  const [flexOpen, setFlexOpen] = useState(false);
  const [panInput, setPanInput] = useState("");
  const [kycLoading, setKycLoading] = useState(false);
  const [kycError, setKycError] = useState<string | null>(null);
  const [kycMsg, setKycMsg] = useState<string | null>(null);
  const [taxCategory, setTaxCategory] = useState<TaxpayerCategory>(
    "specified_individual_huf"
  );

  async function handleVerifyPan(e: React.FormEvent) {
    e.preventDefault();
    setKycError(null);
    setKycMsg(null);
    try {
      setKycLoading(true);
      const res = await fetch("/api/kyc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          privyDid,
          walletAddress,
          panNumber: panInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "PAN verification failed");
      }
      await refreshPortfolio();
      setKycMsg("PAN hashed & linked to your Form 26AS / AIS 1% TDS ledger.");
      setPanInput("");
    } catch (err) {
      setKycError(err instanceof Error ? err.message : "Failed to verify PAN");
    } finally {
      setKycLoading(false);
    }
  }

  if (loadingPortfolio && !portfolio) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-7xl items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-lime-400" />
      </div>
    );
  }

  if (!portfolio) {
    return null;
  }

  const csvUrl = `/api/portfolio?privyDid=${encodeURIComponent(
    privyDid
  )}&walletAddress=${encodeURIComponent(walletAddress)}&format=csv`;

  const totalPnlInr =
    portfolio.totalUnrealizedPnlInr + portfolio.totalRealizedPnlInr;
  const thresholdStatus = calculateVdaExemptionStatus(
    portfolio.taxReport.totalGrossVolumeInr,
    taxCategory
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pb-24 pt-6 sm:px-6">
      {/* Top Portfolio Overview */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#101827] to-[#0b1017] p-6 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Total Net Worth (INR + Solana Bags)
              </span>
              <div className="mt-1 font-mono text-4xl font-extrabold tabular-nums text-white">
                {formatInr(portfolio.totalPortfolioValueInr)}
              </div>
              <div className="mt-1 flex items-center gap-3 text-sm text-zinc-400">
                <span className="font-mono">
                  ≈ ${portfolio.totalPortfolioValueUsd.toLocaleString("en-US")} USD
                </span>
                <span>•</span>
                <span
                  className={`font-mono font-bold ${
                    totalPnlInr >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {totalPnlInr >= 0 ? "+" : ""}
                  {formatInr(totalPnlInr)} Total PnL
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFlexOpen(true)}
                className="flex items-center gap-2 rounded-xl bg-lime-400 px-4 py-2.5 text-xs font-extrabold text-zinc-950 shadow-lg shadow-lime-400/15 hover:bg-lime-300"
              >
                <Share2 className="h-4 w-4" />
                Share PnL Card
              </button>
              <button
                type="button"
                onClick={() => openDepositModal("deposit")}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-white/10"
              >
                <ArrowDownLeft className="h-4 w-4 text-lime-400" />
                Deposit UPI
              </button>
              <button
                type="button"
                onClick={() => openDepositModal("withdraw")}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-white/10"
              >
                <ArrowUpRight className="h-4 w-4 text-zinc-300" />
                Withdraw
              </button>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-white/10 pt-4">
            <div>
              <div className="text-[11px] text-zinc-400">Cash INR Wallet</div>
              <div className="font-mono text-base font-bold text-white">
                {formatInr(portfolio.inrBalance)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400">Unrealized PnL</div>
              <div
                className={`font-mono text-base font-bold ${
                  portfolio.totalUnrealizedPnlInr >= 0
                    ? "text-emerald-400"
                    : "text-rose-400"
                }`}
              >
                {formatInr(portfolio.totalUnrealizedPnlInr)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400">Realized PnL</div>
              <div
                className={`font-mono text-base font-bold ${
                  portfolio.totalRealizedPnlInr >= 0
                    ? "text-emerald-400"
                    : "text-rose-400"
                }`}
              >
                {formatInr(portfolio.totalRealizedPnlInr)}
              </div>
            </div>
          </div>
        </div>

        {/* 1% TDS Indian VDA Compliance Card */}
        <div className="flex flex-col justify-between rounded-3xl border border-amber-400/25 bg-[#10131b] p-6">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-2.5 py-1 text-[11px] font-bold text-amber-300">
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Sec 194S / 393(1) • {portfolio.taxReport.financialYear}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                  portfolio.user.kycStatus === "verified"
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-zinc-700/50 text-zinc-300"
                }`}
              >
                PAN {portfolio.user.kycStatus}
              </span>
            </div>

            <div className="mt-4">
              <div className="text-xs text-zinc-400">
                Cumulative 1% TDS Deducted
              </div>
              <div className="mt-1 font-mono text-3xl font-extrabold text-amber-300">
                {formatInr(portfolio.taxReport.totalTdsDeductedInr)}
              </div>
              <div className="mt-1 text-xs text-zinc-400">
                Across {portfolio.taxReport.totalTrades} confirmed trades (
                {formatInr(portfolio.taxReport.totalGrossVolumeInr)} gross VDA volume)
              </div>
            </div>

            {/* Annual VDA TDS Exemption Threshold Tracker (₹50k / ₹10k) */}
            <div className="mt-4 rounded-2xl border border-white/10 bg-[#07090e] p-3">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-zinc-300">
                  FY Exemption Tracker
                </span>
                <div className="flex rounded-lg border border-white/10 bg-white/5 p-0.5 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setTaxCategory("specified_individual_huf")}
                    className={`rounded-md px-2 py-0.5 transition ${
                      taxCategory === "specified_individual_huf"
                        ? "bg-amber-400 text-zinc-950"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    ₹50k HUF/Ind
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaxCategory("general_trader")}
                    className={`rounded-md px-2 py-0.5 transition ${
                      taxCategory === "general_trader"
                        ? "bg-amber-400 text-zinc-950"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    ₹10k Other
                  </button>
                </div>
              </div>

              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full transition-all ${
                    thresholdStatus.thresholdCrossed
                      ? "bg-amber-400"
                      : "bg-emerald-400"
                  }`}
                  style={{ width: `${thresholdStatus.utilizationPct}%` }}
                />
              </div>

              <div className="mt-1.5 flex items-center justify-between text-[11px] text-zinc-400">
                <span>
                  {thresholdStatus.thresholdCrossed
                    ? "Threshold crossed (1% TDS mandatory)"
                    : `${formatInr(thresholdStatus.remainingExemptInr, 0)} left before cap`}
                </span>
                <span className="font-mono font-semibold text-zinc-300">
                  {thresholdStatus.utilizationPct}%
                </span>
              </div>
              {portfolio.user.kycStatus !== "verified" && (
                <p className="mt-1.5 text-[10px] text-amber-300/80">
                  Link PAN below to avoid statutory 20% higher TDS u/s 206AA.
                </p>
              )}
            </div>
          </div>

          <div className="mt-5 space-y-2.5">
            {portfolio.user.kycStatus !== "verified" && (
              <form onSubmit={handleVerifyPan} className="flex gap-2">
                <input
                  type="text"
                  maxLength={10}
                  placeholder="Link PAN (ABCDE1234F)"
                  value={panInput}
                  onChange={(e) => setPanInput(e.target.value.toUpperCase())}
                  className="flex-1 rounded-xl border border-white/10 bg-[#07090e] px-3 py-2 font-mono text-xs uppercase text-white outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={kycLoading}
                  className="rounded-xl bg-amber-400 px-3 py-2 text-xs font-extrabold text-zinc-950 hover:bg-amber-300"
                >
                  {kycLoading ? "..." : "Link"}
                </button>
              </form>
            )}
            {kycError && <p className="text-xs text-rose-400">{kycError}</p>}
            {kycMsg && (
              <p className="flex items-center gap-1 text-xs text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" /> {kycMsg}
              </p>
            )}

            <a
              href={csvUrl}
              download
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 py-2.5 text-xs font-extrabold text-amber-200 transition hover:bg-amber-400/20"
            >
              <Download className="h-4 w-4" />
              Download 1% TDS Tax CSV
            </a>
          </div>
        </div>
      </div>

      {/* Token Holdings */}
      <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#0c1017]">
        <div className="border-b border-white/10 px-5 py-3.5">
          <h2 className="text-base font-extrabold text-white">
            Solana Token Holdings
          </h2>
        </div>

        {portfolio.holdings.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-400">
            No meme coin bags yet.{" "}
            <Link href="/" className="font-bold text-lime-300 underline">
              Explore trending Solana tokens →
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.02] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-5 py-3">Token</th>
                  <th className="px-5 py-3 text-right">Quantity</th>
                  <th className="px-5 py-3 text-right">Avg Entry (INR)</th>
                  <th className="px-5 py-3 text-right">Current Value</th>
                  <th className="px-5 py-3 text-right">Unrealized PnL</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {portfolio.holdings.map((h) => (
                  <tr key={h.tokenMint} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/token/${h.tokenMint}`}
                        className="flex items-center gap-3"
                      >
                        {h.imageUrl ? (
                          <img
                            src={h.imageUrl}
                            alt={h.tokenSymbol}
                            className="h-8 w-8 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-lime-400/15 text-xs font-bold text-lime-300">
                            {h.tokenSymbol.slice(0, 2)}
                          </div>
                        )}
                        <div>
                          <div className="font-extrabold text-white">
                            {h.tokenSymbol}
                          </div>
                          <div className="text-xs text-zinc-500">
                            {h.tokenName}
                          </div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-zinc-200">
                      {h.quantity.toLocaleString("en-IN", {
                        maximumFractionDigits: 4,
                      })}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-zinc-400">
                      {formatInr(h.avgBuyPriceInr)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-bold text-white">
                      <div>{formatInr(h.currentValueInr)}</div>
                      <div className="text-[11px] font-normal text-zinc-500">
                        ${h.currentValueUsd}
                      </div>
                    </td>
                    <td
                      className={`px-5 py-3.5 text-right font-mono font-bold ${
                        h.unrealizedPnlInr >= 0
                          ? "text-emerald-400"
                          : "text-rose-400"
                      }`}
                    >
                      <div>
                        {h.unrealizedPnlInr >= 0 ? "+" : ""}
                        {formatInr(h.unrealizedPnlInr)}
                      </div>
                      <div className="text-[11px]">
                        {formatPercent(h.unrealizedPnlPct)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/token/${h.tokenMint}`}
                        className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/10"
                      >
                        Trade
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Two-Column Audit Logs: Trades (with 1% TDS) & Double-Entry INR Ledger */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#0c1017]">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">
              Trades &amp; 1% TDS Log
            </h2>
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="divide-y divide-white/5">
            {portfolio.recentTrades.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between px-5 py-3.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 font-extrabold ${
                        t.side === "BUY"
                          ? "bg-lime-400/15 text-lime-300"
                          : "bg-rose-500/15 text-rose-300"
                      }`}
                    >
                      {t.side}
                    </span>
                    <span className="font-bold text-white">{t.tokenSymbol}</span>
                    <span className="text-zinc-500">{timeAgo(t.createdAt)}</span>
                  </div>
                  <div className="mt-1 text-zinc-400">
                    1% TDS:{" "}
                    <span className="font-mono text-amber-300">
                      {formatInr(t.tdsDeductedInr)}
                    </span>{" "}
                    • Fee: {formatInr(t.platformFeeInr)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-white">
                    {formatInr(t.grossAmountInr)}
                  </div>
                  <a
                    href={`https://solscan.io/tx/${t.txSignature}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-lime-300 hover:underline"
                  >
                    Tx <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#0c1017]">
          <div className="border-b border-white/10 px-5 py-3.5">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">
              Double-Entry INR Wallet Ledger
            </h2>
          </div>
          <div className="divide-y divide-white/5">
            {portfolio.ledgerEntries.map((l) => {
              const isCredit = l.type === "deposit" || l.type === "trade_credit";
              return (
                <div
                  key={l.id}
                  className="flex items-center justify-between px-5 py-3.5 text-xs"
                >
                  <div>
                    <div className="font-bold uppercase text-white">
                      {l.type.replace("_", " ")}
                    </div>
                    <div className="mt-0.5 text-zinc-500">
                      {timeAgo(l.createdAt)} •{" "}
                      <span className="capitalize">{l.status}</span>
                    </div>
                  </div>
                  <div
                    className={`font-mono text-sm font-bold ${
                      isCredit ? "text-emerald-400" : "text-zinc-300"
                    }`}
                  >
                    {isCredit ? "+" : "-"}
                    {formatInr(l.amountInr)}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <PnlFlexCardModal
        open={flexOpen}
        portfolio={portfolio}
        onClose={() => setFlexOpen(false)}
      />
    </div>
  );
}
