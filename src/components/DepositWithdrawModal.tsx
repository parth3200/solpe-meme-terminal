"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {
  X,
  QrCode,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Smartphone,
  ShieldCheck,
  Loader2,
  ExternalLink,
} from "lucide-react";
import { useSolPe } from "./providers";
import { formatInr } from "@/lib/format";
import type { UpiOrderResponse } from "@/lib/upi";

const QUICK_UPI_AMOUNTS = [500, 1000, 5000, 10000];

export function DepositWithdrawPanel({
  initialTab = "deposit",
  onSuccess,
}: {
  initialTab?: "deposit" | "withdraw";
  onSuccess?: () => void;
}) {
  const { privyDid, walletAddress, inrBalance, refreshPortfolio } = useSolPe();
  const [tab, setTab] = useState<"deposit" | "withdraw">(initialTab);
  const [amount, setAmount] = useState<string>("1000");
  const [upiApp, setUpiApp] = useState<"gpay" | "phonepe" | "paytm">("gpay");
  const [upiVpa, setUpiVpa] = useState<string>("aarav@okicici");
  const [loading, setLoading] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<{
    order: UpiOrderResponse;
    userId: string;
  } | null>(null);

  const numericAmount = Number(amount);

  async function handleCreateDeposit() {
    setError(null);
    setSuccessMsg(null);
    if (!Number.isFinite(numericAmount) || numericAmount < 100) {
      setError("Minimum UPI deposit is ₹100");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          privyDid,
          walletAddress,
          action: "deposit",
          amountInr: numericAmount,
          upiApp,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not create UPI order");
      }
      setActiveOrder({ order: data.order, userId: data.userId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment initiation failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleSimulateCapture() {
    if (!activeOrder) return;
    setError(null);
    try {
      setSimulating(true);
      const res = await fetch("/api/payments/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: activeOrder.order.orderId,
          userId: activeOrder.userId,
          amountInr: activeOrder.order.amountInr,
          vpa: `${upiApp}@upi`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Simulation failed");
      }
      await refreshPortfolio();
      setSuccessMsg(
        `₹${activeOrder.order.amountInr.toLocaleString("en-IN")} credited via UPI! New balance: ${formatInr(
          data.newBalanceInr
        )}`
      );
      setActiveOrder(null);
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Webhook confirmation failed");
    } finally {
      setSimulating(false);
    }
  }

  async function handleWithdraw() {
    setError(null);
    setSuccessMsg(null);
    if (!Number.isFinite(numericAmount) || numericAmount < 100) {
      setError("Minimum withdrawal is ₹100");
      return;
    }
    if (numericAmount > inrBalance) {
      setError("Requested amount exceeds available INR balance");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          privyDid,
          walletAddress,
          action: "withdraw",
          amountInr: numericAmount,
          upiVpa,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Withdrawal failed");
      }
      await refreshPortfolio();
      setSuccessMsg(data.message);
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Withdrawal failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Mode Switch */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#07090e] p-1">
        <button
          type="button"
          onClick={() => {
            setTab("deposit");
            setError(null);
            setSuccessMsg(null);
          }}
          className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-bold transition ${
            tab === "deposit"
              ? "bg-lime-400 text-zinc-950"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <ArrowDownLeft className="h-4 w-4" />
          Deposit INR (UPI)
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("withdraw");
            setActiveOrder(null);
            setError(null);
            setSuccessMsg(null);
          }}
          className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-bold transition ${
            tab === "withdraw"
              ? "bg-white text-zinc-950"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <ArrowUpRight className="h-4 w-4" />
          Withdraw to Bank
        </button>
      </div>

      {/* Balance Bar */}
      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm">
        <span className="text-zinc-400">Available INR Wallet</span>
        <span className="font-mono text-base font-bold tabular-nums text-white">
          {formatInr(inrBalance)}
        </span>
      </div>

      {successMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {tab === "deposit" ? (
        activeOrder ? (
          <div className="space-y-4 rounded-2xl border border-lime-400/20 bg-[#080b11] p-5 text-center">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Order #{activeOrder.order.orderId.slice(-8)}</span>
              <span className="rounded-full bg-lime-400/15 px-2 py-0.5 font-semibold text-lime-300">
                {activeOrder.order.mode === "live" ? "Razorpay Live" : "UPI Sandbox"}
              </span>
            </div>

            <div className="mx-auto w-fit rounded-2xl bg-white p-3.5 shadow-xl">
              <QRCodeSVG value={activeOrder.order.upiUri} size={172} />
            </div>

            <div>
              <div className="font-mono text-2xl font-extrabold text-white">
                {formatInr(activeOrder.order.amountInr)}
              </div>
              <p className="mt-1 text-xs text-zinc-400">
                Scan with Google Pay, PhonePe, Paytm, or any BHIM UPI app
              </p>
            </div>

            {/* Deep-link UPI app pills */}
            <div className="grid grid-cols-3 gap-2">
              <a
                href={activeOrder.order.intentUrls.gpay}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
              >
                <Smartphone className="h-3.5 w-3.5 text-sky-400" />
                GPay
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
              <a
                href={activeOrder.order.intentUrls.phonepe}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
              >
                <Smartphone className="h-3.5 w-3.5 text-purple-400" />
                PhonePe
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
              <a
                href={activeOrder.order.intentUrls.paytm}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
              >
                <Smartphone className="h-3.5 w-3.5 text-cyan-400" />
                Paytm
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
            </div>

            {activeOrder.order.mode === "sandbox" && (
              <button
                type="button"
                disabled={simulating}
                onClick={handleSimulateCapture}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-lime-400 py-3 text-sm font-extrabold text-zinc-950 transition hover:bg-lime-300 disabled:opacity-60"
              >
                {simulating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Verifying UPI Webhook...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Simulate Instant UPI Payment Success
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveOrder(null)}
              className="text-xs font-medium text-zinc-400 underline hover:text-zinc-200"
            >
              Change amount
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Amount in INR (₹)
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-mono text-xl font-bold text-zinc-400">
                  ₹
                </span>
                <input
                  type="number"
                  min={100}
                  max={500000}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#07090e] py-3.5 pl-10 pr-4 font-mono text-xl font-bold text-white outline-none focus:border-lime-400"
                />
              </div>
              <div className="mt-2.5 grid grid-cols-4 gap-2">
                {QUICK_UPI_AMOUNTS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmount(String(preset))}
                    className={`rounded-lg border py-2 font-mono text-xs font-bold transition ${
                      Number(amount) === preset
                        ? "border-lime-400 bg-lime-400/15 text-lime-300"
                        : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                    }`}
                  >
                    ₹{preset.toLocaleString("en-IN")}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Preferred UPI App
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "gpay", label: "Google Pay" },
                    { id: "phonepe", label: "PhonePe" },
                    { id: "paytm", label: "Paytm" },
                  ] as const
                ).map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => setUpiApp(app.id)}
                    className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                      upiApp === app.id
                        ? "border-lime-400 bg-lime-400/15 text-lime-300"
                        : "border-white/10 bg-[#07090e] text-zinc-300 hover:bg-white/5"
                    }`}
                  >
                    {app.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleCreateDeposit}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-lime-400 py-3.5 text-sm font-extrabold text-zinc-950 shadow-lg shadow-lime-400/15 transition hover:bg-lime-300 active:scale-[0.99] disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <QrCode className="h-4 w-4" />
              )}
              Generate UPI QR & Intent
            </button>
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Your UPI ID (VPA)
            </label>
            <input
              type="text"
              placeholder="yourname@okicici"
              value={upiVpa}
              onChange={(e) => setUpiVpa(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#07090e] px-4 py-3 font-mono text-sm text-white outline-none focus:border-lime-400"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Withdrawal Amount (INR)
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-mono text-xl font-bold text-zinc-400">
                ₹
              </span>
              <input
                type="number"
                min={100}
                max={500000}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#07090e] py-3.5 pl-10 pr-4 font-mono text-xl font-bold text-white outline-none focus:border-lime-400"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleWithdraw}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3.5 text-sm font-extrabold text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowUpRight className="h-4 w-4" />
            )}
            Instant Withdraw to UPI
          </button>
        </div>
      )}

      <div className="flex items-center gap-2 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2 text-[11px] text-zinc-400">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
        <span>
          Protected by HMAC-SHA256 gateway signatures & double-entry INR escrow ledger.
        </span>
      </div>
    </div>
  );
}

export function DepositWithdrawModal({
  open,
  initialTab = "deposit",
  onClose,
}: {
  open: boolean;
  initialTab?: "deposit" | "withdraw";
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            className="w-full max-w-md rounded-t-3xl border border-white/10 bg-[#0d121b] p-6 shadow-2xl sm:rounded-3xl"
          >
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  INR UPI Wallet Ramp
                </h2>
                <p className="text-xs text-zinc-400">
                  Zero-fee UPI deposits • Instant bank payouts
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/10 p-2 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <DepositWithdrawPanel initialTab={initialTab} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
