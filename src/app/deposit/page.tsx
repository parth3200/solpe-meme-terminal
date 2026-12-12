"use client";

import React from "react";
import { DepositWithdrawPanel } from "@/components/DepositWithdrawModal";

export default function DepositPage() {
  return (
    <div className="mx-auto max-w-lg px-4 pb-24 pt-10 sm:px-6">
      <div className="rounded-3xl border border-white/10 bg-[#0d121b] p-6 shadow-2xl">
        <div className="mb-5">
          <h1 className="text-2xl font-extrabold text-white">
            Instant UPI Deposit &amp; Withdrawal
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Top up your INR trading balance via Google Pay, PhonePe, or Paytm and
            trade Solana meme coins without seed phrases.
          </p>
        </div>
        <DepositWithdrawPanel initialTab="deposit" />
      </div>
    </div>
  );
}
