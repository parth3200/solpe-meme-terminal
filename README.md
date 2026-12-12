# SolPe — Instant Solana Meme Coin Trading in ₹ INR via UPI

**SolPe** combines the 1-tap social trading UX of **Fomo**, live **Pump.fun** graduate discovery, and **DexScreener** telemetry with **UPI INR deposits/withdrawals**, seedless **Privy Solana Embedded Wallets**, **Jupiter Ultra** gasless swaps, and automated **1% Indian VDA TDS compliance (Section 194S)**.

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
