"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ShieldCheck,
  ShieldAlert,
  ExternalLink,
  Copy,
  Check,
  Flame,
  Loader2,
} from "lucide-react";
import type { TokenMarketData } from "@/types";
import { TradePanel } from "@/components/TradeDrawer";
import {
  formatCompactUsd,
  formatInr,
  formatPercent,
  shortenAddress,
} from "@/lib/format";

export default function TokenDetailPage() {
  const params = useParams<{ mint: string }>();
  const mint = params?.mint ?? "";

  const [token, setToken] = useState<TokenMarketData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!mint) return;
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const res = await fetch(`/api/tokens/${encodeURIComponent(mint)}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Token not found");
        }
        if (active) setToken(data.token);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load token");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [mint]);

  async function handleCopyMint() {
    if (!token) return;
    await navigator.clipboard.writeText(token.mint);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-7xl items-center justify-center px-4">
        <div className="flex items-center gap-2 text-sm text-zinc-400">
          <Loader2 className="h-5 w-5 animate-spin text-lime-400" />
          Loading Solana pair &amp; DexScreener telemetry...
        </div>
      </div>
    );
  }

  if (error || !token) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-white">Token Not Found</h1>
        <p className="mt-2 text-sm text-zinc-400">{error || "Invalid mint address."}</p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-lime-400 px-4 py-2.5 text-sm font-extrabold text-zinc-950"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Discovery Feed
        </Link>
      </div>
    );
  }

  const embedUrl = `https://dexscreener.com/solana/${token.pairAddress}?embed=1&theme=dark&trades=0&info=0`;
  const pos24h = token.priceChange24h >= 0;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pb-24 pt-6 sm:px-6">
      {/* Breadcrumb + Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="rounded-xl border border-white/10 bg-[#0c1017] p-2.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          {token.imageUrl ? (
            <img
              src={token.imageUrl}
              alt={token.symbol}
              className="h-12 w-12 rounded-full border border-white/10 object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-lime-400/20 font-bold text-lime-300">
              {token.symbol.slice(0, 2)}
            </div>
          )}

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-extrabold text-white">
                {token.symbol}
              </h1>
              <span className="text-sm text-zinc-400">{token.name}</span>
              {token.safety.isPumpFunGraduate && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                  <Flame className="h-3 w-3" /> Pump.fun Graduate
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs text-zinc-400">
              <button
                type="button"
                onClick={handleCopyMint}
                className="inline-flex items-center gap-1 font-mono hover:text-white"
              >
                {shortenAddress(token.mint, 6)}
                {copied ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
              <span>•</span>
              <span className="uppercase">{token.dexId}</span>
              <span>•</span>
              <a
                href={token.dexScreenerUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-lime-300 hover:underline"
              >
                DexScreener <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>

        <div className="text-right">
          <div className="font-mono text-3xl font-extrabold tabular-nums text-white">
            {formatInr(token.priceInr)}
          </div>
          <div className="mt-0.5 flex items-center justify-end gap-2 font-mono text-xs">
            <span className="text-zinc-400">${token.priceUsd.toFixed(6)}</span>
            <span
              className={`font-bold ${
                pos24h ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {formatPercent(token.priceChange24h)} (24h)
            </span>
          </div>
        </div>
      </div>

      {/* Main 12-Col Grid: Chart & Safety Left, 1-Tap INR Trade Right */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {/* Safety & Market Metrics Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-[#0c1017] p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Market Cap
              </div>
              <div className="mt-1 font-mono text-lg font-extrabold text-white">
                {formatCompactUsd(token.marketCapUsd)}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#0c1017] p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Liquidity
              </div>
              <div className="mt-1 font-mono text-lg font-extrabold text-white">
                {formatCompactUsd(token.liquidityUsd)}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#0c1017] p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                24h Volume
              </div>
              <div className="mt-1 font-mono text-lg font-extrabold text-white">
                {formatCompactUsd(token.volume24hUsd)}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#0c1017] p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Top 10 Holders
              </div>
              <div className="mt-1 font-mono text-lg font-extrabold text-white">
                {token.safety.topHoldersPercent}%
              </div>
            </div>
          </div>

          {/* Embedded DexScreener Live Chart */}
          <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#0c1017]">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-xs text-zinc-400">
              <span className="font-semibold text-zinc-200">
                Live Chart — {token.symbol}/SOL
              </span>
              <span>Powered by DexScreener</span>
            </div>
            <div className="h-[460px] w-full bg-[#07090e]">
              <iframe
                title={`${token.symbol} DexScreener Chart`}
                src={embedUrl}
                className="h-full w-full border-0"
                allow="clipboard-write"
              />
            </div>
          </div>

          {/* On-Chain Safety Audit Badges (Helius RPC + Webacy Risk) */}
          <div className="rounded-2xl border border-white/10 bg-[#0c1017] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-zinc-300">
                Solana Token Safety Audit
              </h2>
              {token.safety.webacy && (
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                      token.safety.webacy.level === "SAFE" ||
                      token.safety.webacy.level === "LOW"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : token.safety.webacy.level === "MEDIUM"
                        ? "bg-amber-500/15 text-amber-300"
                        : "bg-rose-500/15 text-rose-300"
                    }`}
                  >
                    Webacy Risk: {token.safety.webacy.score}/100 ({token.safety.webacy.level})
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-zinc-400">
                    {token.safety.webacy.source === "webacy"
                      ? "Webacy Live"
                      : "Helius + Heuristic"}
                  </span>
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3">
                {token.safety.mintAuthorityRenounced ? (
                  <ShieldCheck className="h-5 w-5 text-emerald-400" />
                ) : (
                  <ShieldAlert className="h-5 w-5 text-amber-400" />
                )}
                <div>
                  <div className="text-xs font-bold text-white">
                    Mint Authority
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {token.safety.mintAuthorityRenounced
                      ? "Renounced (Safe)"
                      : "Active"}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3">
                {token.safety.freezeAuthorityRenounced ? (
                  <ShieldCheck className="h-5 w-5 text-emerald-400" />
                ) : (
                  <ShieldAlert className="h-5 w-5 text-amber-400" />
                )}
                <div>
                  <div className="text-xs font-bold text-white">
                    Freeze Authority
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {token.safety.freezeAuthorityRenounced
                      ? "Renounced (Safe)"
                      : "Active"}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <ShieldCheck className="h-5 w-5 text-emerald-400" />
                <div>
                  <div className="text-xs font-bold text-white">LP Locked / Burned</div>
                  <div className="text-[11px] text-zinc-400">
                    {token.safety.lpBurnedPercent}% Burned
                  </div>
                </div>
              </div>
            </div>

            {token.safety.webacy && token.safety.webacy.issues.length > 0 && (
              <div className="space-y-1.5 border-t border-white/10 pt-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Webacy Signals &amp; Risk Flags
                </div>
                <div className="flex flex-wrap gap-2">
                  {token.safety.webacy.issues.map((issue, idx) => (
                    <span
                      key={`${issue.tag}-${idx}`}
                      title={issue.description}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                        issue.severity === "critical" || issue.severity === "high"
                          ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                          : issue.severity === "medium"
                          ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                          : issue.severity === "info"
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                          : "border-white/15 bg-white/5 text-zinc-300"
                      }`}
                    >
                      {issue.tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Sticky 1-Tap INR Buy/Sell Panel */}
        <div className="lg:col-span-4">
          <div className="sticky top-20 rounded-3xl border border-white/10 bg-[#0d121b] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-extrabold text-white">
                1-Tap INR Swap
              </h2>
              <span className="rounded-full bg-lime-400/15 px-2.5 py-0.5 text-[11px] font-bold text-lime-300">
                Jupiter Ultra
              </span>
            </div>

            <TradePanel token={token} initialSide="BUY" />
          </div>
        </div>
      </div>
    </div>
  );
}
