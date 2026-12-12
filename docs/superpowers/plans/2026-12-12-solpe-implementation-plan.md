# SolPe (Solana × UPI) Implementation Plan

**Goal:** Build a production-grade, mobile-first Next.js web application for instant, seedless Solana meme coin trading in INR via UPI with automated 1% Indian VDA TDS compliance.

**Architecture:** Next.js App Router (TypeScript + Tailwind CSS v4 + Framer Motion) paired with Privy Solana Embedded Wallets (+ Phantom/Solflare/Backpack passthrough), UPI payment gateways (Razorpay/Cashfree HMAC-SHA256 webhooks) backed by a double-entry Supabase PostgreSQL ledger, DexScreener/Helius market intelligence, and server-side Jupiter Ultra Swap execution. When live credentials are absent in local dev, a deterministic sandbox layer mirrors the exact double-entry and swap schemas so every flow remains testable end-to-end.

**Tech Stack:** Next.js 15/16, React 19, TypeScript, Tailwind CSS, Framer Motion, Lucide Icons, `@privy-io/react-auth`, `@solana/web3.js`, `@supabase/supabase-js`, `zod`, `qrcode.react`, `vitest`.

---

## Global Constraints
- All trading UI amounts are denominated in INR (`₹`) with quick-buy pills (`₹500`, `₹1,000`, `₹5,000`, `₹10,000`).
- Zero blockchain jargon in primary user flows; hide raw gas/slippage mechanics behind Jupiter Ultra Real-Time Slippage Estimator and gasless/sponsored execution.
- Automated 1% TDS (Section 194S) calculated server-side and stored immutably in `trades` and `tax_reports`.
- Row-Level Security (RLS) enabled on all Supabase tables (`users`, `inr_ledger`, `trades`).
- All API routes validate inputs with Zod, enforce rate limiting, and keep secrets (`JUPITER_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_WEBHOOK_SECRET`) strictly on the server.

## Review Focus
1. **Webhook replay / duplicate UPI credit:** `/api/webhooks/upi` must verify HMAC-SHA256 using constant-time comparison and enforce idempotency on `gateway_ref_id` so the same payment never credits twice.
2. **Negative/zero/NaN INR amounts:** Zod schemas on `/api/payments/create-order`, `/api/swap/order`, and `/api/swap/execute` must reject non-finite, zero, or negative values and check sufficient INR balance before debiting.
3. **1% TDS rounding precision:** TDS and fee calculations must use integer paise (`Math.round(amount * 100)`) or fixed 2-decimal rounding so double-entry debits and credits reconcile cleanly.
4. **Missing external API keys in local/CI environments:** Market data, Privy provider, Jupiter Ultra, and Supabase clients must fail gracefully with typed error messages or explicit sandbox mode rather than crashing SSR/builds.
5. **External URL / Mint address validation:** `/token/[mint]` and `/api/swap/*` must validate Solana base58 mint format before querying upstream APIs or rendering DexScreener embeds.

---

## Tasks
1. **Task 1: Project Scaffold & Environment**
   - Create `package.json`, `.env.example`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, and `README.md`.
2. **Task 2: Supabase Schema & Automated 1% TDS SQL Engine**
   - Author `supabase/migrations/001_init.sql` with `users`, `inr_ledger`, `trades`, `tax_reports` view, RLS policies, indexes, and atomic balance/settlement SQL functions.
   - Author `supabase/functions/upi-webhook/index.ts` Edge Function for signed UPI webhook ingestion.
3. **Task 3: Core Domain Libraries & Tests**
   - Implement `src/types/index.ts`, `src/lib/env.ts`, `src/lib/tds.ts`, `src/lib/rate-limit.ts`, `src/lib/upi.ts`, `src/lib/jupiter.ts`, `src/lib/dexscreener.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/client.ts`, `src/lib/store.ts`.
   - Unit test TDS math, UPI HMAC verification, and idempotency (`tests/tds.test.ts`, `tests/upi-webhook.test.ts`).
4. **Task 4: Server API Routes**
   - Implement `/api/tokens/trending`, `/api/tokens/[mint]`, `/api/payments/create-order`, `/api/webhooks/upi`, `/api/swap/order`, `/api/swap/execute`, `/api/portfolio`, `/api/kyc`.
   - Add API route tests (`tests/api-routes.test.ts`).
5. **Task 5: Frontend UI ("Fomo × DexScreener" Aesthetic)**
   - Implement `Providers` (`PrivyProvider` + Solana), `Navbar`, `DiscoveryFeed`, `TradeDrawer`, `DepositWithdrawModal`, `PnlFlexCardModal`.
   - Implement pages: `/`, `/token/[mint]`, `/portfolio`, `/deposit`, `/withdraw`.
6. **Task 6: Verification**
   - Run `vitest`, `tsc --noEmit`, and `npm run build` and verify all routes and tests pass cleanly.
