# SolPe — Instant Solana Meme Coin Trading in ₹ INR via UPI

[![Live Demo Sandbox](https://img.shields.io/badge/Demo-Interactive_Sandbox-a3e635?style=for-the-badge&logo=solana&logoColor=000000)](http://localhost:3000)
[![Built for India Web3](https://img.shields.io/badge/Built_for-India_Web3-f59e0b?style=for-the-badge)](https://solana.com)
[![PRs Welcome](https://img.shields.io/badge/PRs-Welcome-10b981?style=for-the-badge)](./CONTRIBUTING.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-3b82f6?style=for-the-badge)](#license)

Trade trending Solana meme coins directly in `₹` INR via UPI with the 1-tap social discovery of **Fomo**, **Pump.fun** graduate feeds, and **DexScreener** telemetry. Zero seed phrases. Zero CEX withdrawal delays. 100% Section 194S compliant.

![SolPe Demo Walkthrough](./public/demo-preview.gif)

---

## Why SolPe?

Indian retail crypto traders face massive friction trying to trade on-chain Solana tokens—stuck between slow centralized exchanges, risky peer-to-peer transfers, and complex tax reporting. **SolPe** removes those bottlenecks cleanly:

- **No CEX Withdrawal Freezes:** Trade straight into a non-custodial Solana wallet without waiting hours for exchange withdrawal queues or suspended SOL networks.
- **Safer Than Informal P2P:** Replaces sketchy Telegram/P2P bank transfers (a top cause of Indian bank account freezes) with a signed UPI gateway webhook flow and a double-entry INR escrow ledger in PostgreSQL.
- **Seedless Privy Onboarding:** Users sign in with Google, Email, or SMS OTP via `@privy-io/react-auth` to receive an embedded Solana wallet automatically—while power users can still connect Phantom, Solflare, or Backpack.
- **Gasless Jupiter Ultra Swaps:** Routes trades through Jupiter Ultra (`/order` & `/execute`) with real-time slippage estimation, MEV protection, and sponsored gas so new users never get blocked by *"Insufficient SOL for gas"*.
- **Helius On-Chain Rug Checks:** Queries Helius Solana RPC on every token detail page (`/token/[mint]`) to verify Mint Authority, Freeze Authority, Top-10 Holder concentration, and LP burn status before you ape.
- **Automated 1% TDS Compliance (Section 194S):** Calculates and logs 1% VDA TDS and platform fees server-side in integer paise on every trade, aggregated by Indian Financial Year (`FY YYYY-YY`) for 1-click CSV tax exports.

---

## Roadmap & Good First Issues

### v0.9 Core Foundation (Completed)
- [x] Mobile-first Fomo × DexScreener discovery UI (*Trending*, *Pump.fun Graduates*, *Top Gainers*, *Live Social Trades*)
- [x] Seedless Privy Solana embedded wallet onboarding + Phantom / Solflare / Backpack support
- [x] UPI QR & GPay / PhonePe / Paytm intent ramp with HMAC-SHA256 webhook verification and idempotent INR ledger
- [x] Jupiter Ultra gasless swap quoting & execution gated by fail-closed `SANDBOX_ONLY` mode
- [x] Helius RPC Mint/Freeze authority & Top-10 holder safety audit on `/token/[mint]`
- [x] Automated 1% VDA TDS (Section 194S / Sec 393(1)) engine, `tax_reports` SQL view, CSV export, and PnL Flex Card PNG generator
- [x] Dual-layer Webacy + Helius on-chain Solana token & wallet risk scoring (`GET /addresses/{address}?chain=sol`)
- [x] ₹10,000 / ₹50,000 annual VDA TDS exemption threshold tracker per Indian Financial Year (`FY YYYY-YY`)

### Open Contributions (`Help Wanted`)
- [ ] **Help Wanted:** Telegram & X (Twitter) live social trade alerts webhook bot for high-conviction platform buys
- [ ] **Help Wanted:** Concurrent Supabase RPC webhook idempotency & load unit tests (extending `tests/upi-webhook.test.ts`)
- [ ] **Help Wanted:** Mobile PWA manifest, install prompt, and UPI deep-link intent polish for iOS/Android browsers

---

## Architecture Overview

1. **Frontend (Next.js App Router, TypeScript, Tailwind CSS, Framer Motion):**
   - `src/app/page.tsx` + `src/components/DiscoveryFeed.tsx`: Live discovery feed (*Trending*, *Pump.fun Graduates*, *Top Gainers*, *Live Social Trades*) with INR pricing.
   - `src/app/token/[mint]/page.tsx`: Live DexScreener chart embed, on-chain safety metrics (Mint/Freeze Authority, Top Holders %, LP Burned), and 1-Tap INR Buy/Sell panel (`₹500`, `₹1,000`, `₹5,000`, `₹10,000`).
   - `src/app/portfolio/page.tsx`: INR & USD net worth, unrealized/realized PnL, Share PnL Flex Card (`PNG` export), PAN KYC linking, and downloadable 1% TDS CSV tax statements.
   - `src/app/deposit/page.tsx` & `src/app/withdraw/page.tsx`: UPI QR + GPay/PhonePe/Paytm deep-link intent on/off-ramps.
2. **Seedless Onboarding (`src/components/providers.tsx`):**
   - Configured with `@privy-io/react-auth` for Solana embedded wallets (Google, Email, Phone OTP) alongside Phantom, Solflare, and Backpack wallet passthrough.
3. **Database & 1% TDS Ledger (`supabase/migrations/001_init.sql`):**
   - Row-Level Security (RLS) enabled on `users`, `inr_ledger`, and `trades`.
   - `tax_reports` SQL view aggregates cumulative 1% TDS by Indian Financial Year (`FY YYYY-YY`).
   - `supabase/functions/upi-webhook/index.ts` Deno Edge Function for direct Razorpay webhook ingestion.
4. **Backend API Routes (`src/app/api/**`):**
   - `GET /api/tokens/trending` & `GET /api/tokens/[mint]` — DexScreener + Helius RPC enrichment.
   - `POST /api/payments/create-order` & `POST /api/webhooks/upi` — Razorpay UPI orders & HMAC-SHA256 webhook verification with idempotency.
   - `POST /api/swap/order` & `POST /api/swap/execute` — Server-side Jupiter Ultra `/order` & `/execute` with automated 1% TDS & fee logging.
   - `GET /api/portfolio` (`?format=csv`) & `POST /api/kyc` — Portfolio valuation, Section 194S CSV export, and SHA-256 salted PAN hashing.

---

## Environment Variables

Copy `.env.example` to `.env.local` and configure:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_PRIVY_APP_ID` | Privy App ID for seedless Solana embedded wallets |
| `PRIVY_APP_SECRET` | Privy server secret |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key for client Realtime |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key for server ledger & webhook writes |
| `JUPITER_API_KEY` | Jupiter Ultra Swap API key (`https://portal.jup.ag`) |
| `RAZORPAY_KEY_ID` | Razorpay API Key ID |
| `RAZORPAY_KEY_SECRET` | Razorpay API Secret |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay HMAC-SHA256 webhook signing secret |
| `HELIUS_RPC_URL` | Helius Solana RPC endpoint for Mint/Freeze & Top Holders checks |
| `PAN_HASH_SALT` | Secret salt for HMAC-SHA256 PAN hashing |

> **Interactive Sandbox Mode:** If `NEXT_PUBLIC_PRIVY_APP_ID`, `SUPABASE_SERVICE_ROLE_KEY`, `JUPITER_API_KEY`, or `RAZORPAY_KEY_ID` are left unset locally, SolPe boots cleanly in sandbox mode with a seeded ₹25,000 demo ledger, simulated UPI webhook capture, and live DexScreener market telemetry.

---

## Local Development

```bash
npm install
npm run dev
```

Run tests & build checks:

```bash
npm test
npm run typecheck
npm run build
```

---

## Supabase & Vercel Deployment

1. **Apply Database Migration:**
   ```bash
   supabase db push
   # or execute supabase/migrations/001_init.sql in the Supabase SQL Editor
   ```
2. **Deploy UPI Edge Function (optional if using Next.js `/api/webhooks/upi`):**
   ```bash
   supabase functions deploy upi-webhook --no-verify-jwt
   ```
3. **Deploy to Vercel:**
   - Connect your GitHub repository in Vercel.
   - Add all environment variables from `.env.example` to Vercel Project Settings.
   - Point Razorpay Webhooks (`payment.captured`) to `https://<your-domain>/api/webhooks/upi`.

---

## Contributing & License

Contributions are warmly welcomed! See [CONTRIBUTING.md](./CONTRIBUTING.md) to boot SolPe locally in under 2 minutes with zero paid API keys.

### License

Released under the [MIT License](https://opensource.org/licenses/MIT).
