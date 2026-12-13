"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Flame,
  Wallet,
  PieChart,
  Plus,
  ArrowDownUp,
  ShieldCheck,
  LogOut,
  Zap,
  X,
} from "lucide-react";
import { useSolPe } from "./providers";
import { formatInr, shortenAddress } from "@/lib/format";

export function Navbar() {
  const pathname = usePathname();
  const {
    authenticated,
    displayName,
    walletAddress,
    inrBalance,
    loadingPortfolio,
    portfolio,
    isPrivyLive,
    signIn,
    signOut,
    openDepositModal,
  } = useSolPe();

  const isSandboxOnly =
    !isPrivyLive || process.env.NEXT_PUBLIC_SANDBOX_ONLY !== "false";
  const [bannerDismissed, setBannerDismissed] = useState(false);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem("solpe_sandbox_banner_dismissed") === "1") {
        setBannerDismissed(true);
      }
    } catch {
      // ignore storage access issues
    }
  }, []);

  function handleDismissBanner() {
    setBannerDismissed(true);
    try {
      window.sessionStorage.setItem("solpe_sandbox_banner_dismissed", "1");
    } catch {
      // ignore storage access issues
    }
  }

  const navItems = [
    { href: "/", label: "Discover", icon: Flame },
    { href: "/portfolio", label: "Portfolio & TDS", icon: PieChart },
    { href: "/deposit", label: "UPI Ramp", icon: ArrowDownUp },
  ];

  return (
    <>
      {isSandboxOnly && !bannerDismissed && (
        <div className="border-b border-lime-400/20 bg-gradient-to-r from-lime-400/15 via-emerald-500/10 to-lime-400/15 px-4 py-2 text-xs text-lime-100">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <p className="font-medium leading-snug">
              ⚡ Interactive Sandbox Mode — Pre-loaded with ₹25,000 Demo INR. Connect API keys in{" "}
              <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[11px] text-lime-300">
                .env.local
              </code>{" "}
              for live mainnet execution.
            </p>
            <button
              type="button"
              onClick={handleDismissBanner}
              aria-label="Dismiss sandbox banner"
              className="shrink-0 rounded-md p-1 text-lime-200/80 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#06080c]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-lime-400 to-emerald-500 text-zinc-950 shadow-lg shadow-lime-400/20 transition-transform group-hover:scale-105">
                <Zap className="h-5 w-5 fill-current" />
              </div>
              <div className="leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="text-lg font-extrabold tracking-tight text-white">
                    SolPe
                  </span>
                  <span className="hidden sm:inline-block rounded-full border border-lime-400/30 bg-lime-400/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-lime-300">
                    UPI × SOL
                  </span>
                </div>
                <p className="hidden text-[11px] text-zinc-400 xl:block">
                  1% TDS Auto-Compliant • Gasless
                </p>
              </div>
            </Link>

            {/* Desktop Nav */}
            <nav className="hidden lg:flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "bg-white/10 text-white"
                        : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
                    }`}
                  >
                    <Icon className="h-4 w-4 text-lime-400" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right Wallet & INR Pill */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden lg:flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>
                {isSandboxOnly
                  ? isPrivyLive
                    ? "Sandbox Only • Privy"
                    : "Sandbox Only"
                  : isPrivyLive
                  ? "Privy Seedless"
                  : "Testnet"}
              </span>
            </div>

            {/* INR Balance + Deposit Button */}
            <div className="flex items-center rounded-xl border border-white/10 bg-[#0f141d] p-1">
              <button
                type="button"
                onClick={() => openDepositModal("deposit")}
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition hover:bg-white/5"
              >
                <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  INR
                </span>
                <span className="font-mono text-sm font-bold tabular-nums text-white">
                  {loadingPortfolio && !portfolio ? (
                    <span className="inline-block h-4 w-16 animate-pulse rounded bg-white/10 align-middle" />
                  ) : (
                    formatInr(inrBalance)
                  )}
                </span>
              </button>
              <button
                type="button"
                onClick={() => openDepositModal("deposit")}
                className="flex items-center gap-1 rounded-lg bg-lime-400 px-2.5 py-1.5 text-xs font-bold text-zinc-950 transition hover:bg-lime-300 active:scale-95"
              >
                <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                <span>UPI</span>
              </button>
            </div>

            {authenticated ? (
              <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0f141d] px-2.5 py-1.5">
                <Wallet className="h-4 w-4 shrink-0 text-lime-400" />
                <div className="hidden sm:block max-w-[110px] leading-none">
                  <div className="truncate text-xs font-semibold text-white">
                    {displayName}
                  </div>
                  <div className="font-mono text-[10px] text-zinc-400">
                    {shortenAddress(walletAddress)}
                  </div>
                </div>
                {isPrivyLive && (
                  <button
                    type="button"
                    onClick={signOut}
                    title="Disconnect"
                    className="ml-1 rounded-md p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={signIn}
                className="shrink-0 whitespace-nowrap rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-zinc-950 transition hover:bg-zinc-200"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-white/10 bg-[#06080c]/95 py-2 backdrop-blur-xl lg:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-1 px-4 py-1 text-[11px] font-semibold ${
                active ? "text-lime-400" : "text-zinc-400"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
