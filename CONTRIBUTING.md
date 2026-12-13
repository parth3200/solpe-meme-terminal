# Contributing to SolPe

Thanks for helping build zero-friction Solana meme coin trading for India! Every PR—from bug fixes and TDS compliance improvements to UI polish and new tests—is welcome.

---

## Zero-Key Local Setup (Under 2 Minutes)

You do **not** need paid API keys (Privy, Supabase, Jupiter, Helius, or Razorpay) to contribute. SolPe boots automatically in **Interactive Sandbox Mode**, pre-loaded with `₹25,000` Demo INR, live DexScreener feeds, simulated UPI QR capture, and gasless sandbox swaps.

1. **Fork & Clone:**
   ```bash
   git clone https://github.com/<your-username>/solpe-meme-terminal.git
   cd solpe-meme-terminal
   ```

2. **Install Dependencies:**
   ```bash
   npm install
   ```

3. **Run in Interactive Sandbox Mode:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000). *(Optional: copy `.env.example` to `.env.local` if you want to plug in your own free-tier Supabase, Privy, Helius, or Jupiter sandbox keys—`.env.local` is gitignored.)*

---

## Verification Before Opening a PR

Run all three checks locally and make sure they pass with zero errors:

```bash
npm run typecheck
npm test
npm run build
```

---

## Branch Naming Convention

Keep branches focused and descriptive:
- `feat/<short-slug>` — New features (e.g., `feat/tds-threshold-tracker`, `feat/telegram-trade-alerts`)
- `fix/<short-slug>` — Bug fixes or edge-case hardening (e.g., `fix/upi-webhook-retry`)
- `docs/<short-slug>` — Documentation, README, or SQL comments (e.g., `docs/contributing-guide`)

---

## Pull Request Checklist

- [ ] **Branch & Scope:** Branch created from `main` using `feat/...`, `fix/...`, or `docs/...` and keeps changes focused.
- [ ] **Sandbox Safety Preserved:** `SANDBOX_ONLY` fail-closed defaults in `src/lib/env.ts` remain intact and no real-money paths execute without explicit opt-in.
- [ ] **No Secrets Committed:** `.env.local` and any API keys remain untracked and excluded; server-only secrets (`PAN_HASH_SALT`, `PRIVY_APP_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `JUPITER_API_KEY`, `RAZORPAY_WEBHOOK_SECRET`) are never imported into `"use client"` components.
- [ ] **Tests Added/Updated:** New business logic (especially TDS math, ledger entries, or webhook handlers) includes Vitest coverage under `tests/`.
- [ ] **All Checks Pass:** `npm run typecheck`, `npm test`, and `npm run build` all pass cleanly.
