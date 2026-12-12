"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Flame,
  Rocket,
  TrendingUp,
  Users,
  Search,
  Zap,
  ShieldCheck,
  RefreshCw,
  ArrowUpRight,
} from "lucide-react";
import type { FeedTab, SocialTradeEvent, TokenMarketData } from "@/types";
import { useSolPe } from "./providers";
import {
  formatCompactUsd,
  formatInr,
  formatPercent,
  shortenAddress,
  timeAgo,
} from "@/lib/format";

const TABS: Array<{ id: FeedTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "trending", label: "Trending", icon: Flame },
  { id: "new", label: "Pump.fun Graduates", icon: Rocket },
  { id: "gainers", label: "Top Gainers", icon: TrendingUp },
  { id: "social", label: "Live Social Trades", icon: Users },
];

export function DiscoveryFeed() {
  const { openTradeDrawer, openDepositModal, inrBalance } = useSolPe();
  const [activeTab, setActiveTab] = useState<FeedTab>("trending");
  const [search, setSearch] = useState("");
  const [tokens, setTokens] = useState<TokenMarketData[]>([]);
  const [socialTrades, setSocialTrades] = useState<SocialTradeEvent[]>([]);
  const [source, setSource] = useState<string>("dexscreener");
  const [loading, setLoading] = useState(true);

  const loadFeed = useCallback(async (tab: FeedTab, q: string) => {
    try {
      setLoading(true);
      const qs = new URLSearchParams({ tab });
      if (q.trim()) qs.set("q", q.trim());
      const res = await fetch(`/api/tokens/trending?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setTokens(data.tokens ?? []);
        setSocialTrades(data.socialTrades ?? []);
        setSource(data.source ?? "dexscreener");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadFeed(activeTab, search);
    }, 180);
    return () => clearTimeout(timer);
  }, [activeTab, search, loadFeed]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pb-24 pt-6 sm:px-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#0e1522] via-[#0b1019] to-[#080c12] p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-lime-400/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-lime-400/30 bg-lime-400/10 px-3 py-1 text-xs font-bold text-lime-300">
              <Zap className="h-3.5 w-3.5 fill-current" />
              <span>Seedless Solana Meme Trading • 1-Tap UPI • 1% TDS Auto-Filed</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
              Trade Solana Memes directly in{" "}
              <span className="bg-gradient-to-r from-lime-300 to-emerald-400 bg-clip-text text-transparent">
                ₹ Rupees via UPI
              </span>
            </h1>
            <p className="text-sm text-zinc-400 sm:text-base">
              No seed phrases. No &ldquo;insufficient SOL for gas&rdquo;. Deposit via GPay/PhonePe,
              ape trending Pump.fun &amp; Raydium tokens with Jupiter Ultra, and download
              Section 194S 1% TDS statements automatically.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => openDepositModal("deposit")}
              className="flex items-center gap-2 rounded-2xl bg-lime-400 px-5 py-3.5 text-sm font-extrabold text-zinc-950 shadow-lg shadow-lime-400/20 transition hover:bg-lime-300 active:scale-95"
            >
              <Zap className="h-4 w-4 fill-current" />
              Deposit INR via UPI
            </button>
            <Link
              href="/portfolio"
              className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-white/10"
            >
              <span>Wallet: {formatInr(inrBalance)}</span>
              <ArrowUpRight className="h-4 w-4 text-lime-400" />
            </Link>
          </div>
        </div>
      </section>

      {/* Live Social Trades Ticker Strip (Fomo vibe) */}
      {socialTrades.length > 0 && (
        <div className="flex items-center gap-3 overflow-x-auto rounded-2xl border border-white/10 bg-[#0b1017] px-4 py-2.5">
          <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            Live Fomo Feed
          </span>
          <div className="flex items-center gap-3">
            {socialTrades.slice(0, 6).map((evt) => (
              <Link
                key={evt.id}
                href={`/token/${evt.tokenMint}`}
                className="flex shrink-0 items-center gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-3 py-1.5 text-xs transition hover:border-lime-400/30 hover:bg-white/[0.06]"
              >
                <span className="font-semibold text-zinc-300">
                  {evt.traderHandle}
                </span>
                <span
                  className={`font-bold ${
                    evt.side === "BUY" ? "text-lime-400" : "text-rose-400"
                  }`}
                >
                  {evt.side === "BUY" ? "bought" : "sold"}
                </span>
                <span className="font-mono font-bold text-white">
                  {formatInr(evt.amountInr, 0)}
                </span>
                <span className="font-bold text-lime-300">${evt.tokenSymbol}</span>
                <span className="text-[10px] text-zinc-500">
                  {timeAgo(evt.createdAt)}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Filter Tabs & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                  active
                    ? "border-lime-400/50 bg-lime-400/15 text-lime-300"
                    : "border-white/10 bg-[#0c1017] text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticker or mint..."
              className="w-full rounded-xl border border-white/10 bg-[#0c1017] py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-lime-400"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadFeed(activeTab, search)}
            title="Refresh market data"
            className="rounded-xl border border-white/10 bg-[#0c1017] p-2.5 text-zinc-400 hover:bg-white/5 hover:text-white"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Main Content: Either Live Social Trades or Token Discovery Table */}
      {activeTab === "social" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {socialTrades.map((evt) => (
            <motion.div
              key={evt.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0c1017] p-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-white">
                    {evt.traderHandle}
                  </div>
                  <div className="font-mono text-[11px] text-zinc-500">
                    {shortenAddress(evt.walletAddress)}
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                    evt.side === "BUY"
                      ? "bg-lime-400/15 text-lime-300"
                      : "bg-rose-500/15 text-rose-300"
                  }`}
                >
                  {evt.side}
                </span>
              </div>

              <div className="my-4 flex items-baseline justify-between">
                <div className="font-mono text-2xl font-extrabold text-white">
                  {formatInr(evt.amountInr, 0)}
                </div>
                <div className="text-sm font-bold text-lime-300">
                  {evt.tokenAmount.toLocaleString("en-IN", {
                    maximumFractionDigits: 2,
                  })}{" "}
                  ${evt.tokenSymbol}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-white/5 pt-3 text-xs text-zinc-400">
                <span>{timeAgo(evt.createdAt)}</span>
                <Link
                  href={`/token/${evt.tokenMint}`}
                  className="font-bold text-lime-300 hover:underline"
                >
                  Copy Trade ${evt.tokenSymbol} →
                </Link>
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0c1017]">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-[11px] text-zinc-400">
            <span>
              {loading && tokens.length === 0
                ? "Loading live Solana meme markets..."
                : `Showing ${tokens.length} Solana meme markets • Prices converted to INR`}
            </span>
            <span className="font-mono uppercase text-zinc-500">
              Feed: {source === "dexscreener" ? "DexScreener Live" : "Cached Market Feed"}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.02] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Token</th>
                  <th className="px-4 py-3 text-right">Price (₹ INR)</th>
                  <th className="px-4 py-3 text-right">1H</th>
                  <th className="px-4 py-3 text-right">24H</th>
                  <th className="px-4 py-3 text-right">MCap</th>
                  <th className="px-4 py-3 text-right">Liquidity</th>
                  <th className="px-4 py-3 text-right">24H Vol</th>
                  <th className="px-4 py-3 text-center">Safety</th>
                  <th className="px-4 py-3 text-right">1-Tap Trade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {tokens.map((tok) => {
                  const pos1h = tok.priceChange1h >= 0;
                  const pos24h = tok.priceChange24h >= 0;
                  return (
                    <tr
                      key={tok.mint}
                      className="group transition hover:bg-white/[0.03]"
                    >
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/token/${tok.mint}`}
                          className="flex items-center gap-3"
                        >
                          {tok.imageUrl ? (
                            <img
                              src={tok.imageUrl}
                              alt={tok.symbol}
                              className="h-9 w-9 rounded-full border border-white/10 object-cover"
                            />
                          ) : (
                            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-lime-400/15 font-bold text-lime-300">
                              {tok.symbol.slice(0, 2)}
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-extrabold text-white group-hover:text-lime-300">
                                {tok.symbol}
                              </span>
                              {tok.safety.isPumpFunGraduate && (
                                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                  PUMP
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-zinc-500">{tok.name}</div>
                          </div>
                        </Link>
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono font-bold tabular-nums text-white">
                        {formatInr(tok.priceInr)}
                      </td>

                      <td
                        className={`px-4 py-3.5 text-right font-mono text-xs font-bold tabular-nums ${
                          pos1h ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {formatPercent(tok.priceChange1h)}
                      </td>

                      <td
                        className={`px-4 py-3.5 text-right font-mono text-xs font-bold tabular-nums ${
                          pos24h ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {formatPercent(tok.priceChange24h)}
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-zinc-300">
                        {formatCompactUsd(tok.marketCapUsd)}
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-zinc-300">
                        {formatCompactUsd(tok.liquidityUsd)}
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-zinc-300">
                        {formatCompactUsd(tok.volume24hUsd)}
                      </td>

                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            tok.safety.riskLabel === "LOW"
                              ? "bg-emerald-500/15 text-emerald-300"
                              : tok.safety.riskLabel === "MEDIUM"
                              ? "bg-amber-500/15 text-amber-300"
                              : "bg-rose-500/15 text-rose-300"
                          }`}
                        >
                          <ShieldCheck className="h-3 w-3" />
                          {tok.safety.riskLabel}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openTradeDrawer(tok, "BUY")}
                            className="inline-flex items-center gap-1 rounded-xl bg-lime-400 px-3 py-1.5 text-xs font-extrabold text-zinc-950 transition hover:bg-lime-300 active:scale-95"
                          >
                            <Zap className="h-3.5 w-3.5 fill-current" />
                            Buy ₹
                          </button>
                          <Link
                            href={`/token/${tok.mint}`}
                            className="rounded-xl border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-white/10"
                          >
                            Chart
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
