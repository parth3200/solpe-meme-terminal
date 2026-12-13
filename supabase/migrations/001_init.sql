-- ============================================================================
-- SolPe — Solana x UPI Meme Coin Trading Terminal
-- Migration 001: Users, Double-Entry INR Ledger, Trades, 1% Indian VDA TDS
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Users (Privy DID + Non-Custodial Solana Embedded / External Wallet + KYC)
-- ----------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  privy_did text not null unique,
  wallet_address text not null,
  display_name text,
  kyc_status text not null default 'pending' check (kyc_status in ('pending', 'verified')),
  pan_number_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_users_wallet_address on public.users (wallet_address);

-- ----------------------------------------------------------------------------
-- 2. Double-Entry INR Virtual Wallet Ledger
--    Deposits and trade_credits increase tradable INR; withdrawals and
--    trade_debits decrease tradable INR. Only confirmed rows count toward
--    available balance (plus pending withdrawals/debits reserved).
-- ----------------------------------------------------------------------------
create table if not exists public.inr_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  type text not null check (type in ('deposit', 'withdrawal', 'trade_debit', 'trade_credit')),
  amount_inr numeric(14, 2) not null check (amount_inr > 0),
  signed_amount_inr numeric(14, 2) generated always as (
    case
      when type in ('deposit', 'trade_credit') then amount_inr
      else -amount_inr
    end
  ) stored,
  gateway_ref_id text,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'failed', 'reversed')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_inr_ledger_user_created on public.inr_ledger (user_id, created_at desc);
create unique index if not exists idx_inr_ledger_gateway_ref_unique
  on public.inr_ledger (gateway_ref_id)
  where gateway_ref_id is not null;
create unique index if not exists idx_inr_ledger_payment_id_unique
  on public.inr_ledger ((metadata ->> 'paymentId'))
  where metadata ? 'paymentId' and coalesce(metadata ->> 'paymentId', '') <> '';

-- ----------------------------------------------------------------------------
-- 3. Solana Trades & Automated 1% Indian VDA TDS Ledger (Section 194S)
-- ----------------------------------------------------------------------------
create table if not exists public.trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  token_mint text not null,
  token_symbol text not null,
  side text not null check (side in ('BUY', 'SELL')),
  gross_amount_inr numeric(14, 2) not null check (gross_amount_inr > 0),
  tds_deducted_inr numeric(14, 2) not null default 0 check (tds_deducted_inr >= 0),
  platform_fee_inr numeric(14, 2) not null default 0 check (platform_fee_inr >= 0),
  net_amount_usdc numeric(18, 6) not null check (net_amount_usdc >= 0),
  token_amount numeric(28, 9) not null check (token_amount >= 0),
  execution_price_inr numeric(18, 8) not null default 0,
  tx_signature text not null unique,
  status text not null default 'confirmed' check (status in ('pending', 'confirmed', 'failed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_trades_user_created on public.trades (user_id, created_at desc);
create index if not exists idx_trades_mint_created on public.trades (token_mint, created_at desc);

-- ----------------------------------------------------------------------------
-- 4. Automated Tax Reports View (Indian FY: April 1 – March 31)
-- ----------------------------------------------------------------------------
create or replace view public.tax_reports
with (security_invoker = true) as
select
  t.user_id,
  u.privy_did,
  u.wallet_address,
  u.kyc_status,
  case
    when extract(month from (t.created_at at time zone 'Asia/Kolkata')) >= 4
      then concat(
        'FY ',
        extract(year from (t.created_at at time zone 'Asia/Kolkata'))::int,
        '-',
        right(((extract(year from (t.created_at at time zone 'Asia/Kolkata'))::int) + 1)::text, 2)
      )
    else concat(
      'FY ',
      (extract(year from (t.created_at at time zone 'Asia/Kolkata'))::int) - 1,
      '-',
      right((extract(year from (t.created_at at time zone 'Asia/Kolkata'))::int)::text, 2)
    )
  end as financial_year,
  count(*) filter (where t.status = 'confirmed') as total_trades,
  coalesce(sum(t.gross_amount_inr) filter (where t.status = 'confirmed'), 0)::numeric(14, 2) as total_gross_volume_inr,
  coalesce(sum(t.tds_deducted_inr) filter (where t.status = 'confirmed'), 0)::numeric(14, 2) as total_tds_deducted_inr,
  coalesce(sum(t.platform_fee_inr) filter (where t.status = 'confirmed'), 0)::numeric(14, 2) as total_platform_fee_inr,
  coalesce(sum(t.net_amount_usdc) filter (where t.status = 'confirmed'), 0)::numeric(18, 6) as total_net_usdc,
  max(t.created_at) as last_trade_at
from public.trades t
join public.users u on u.id = t.user_id
group by
  t.user_id,
  u.privy_did,
  u.wallet_address,
  u.kyc_status,
  financial_year;

-- ----------------------------------------------------------------------------
-- 5. Atomic Helper Functions (Balance Calculation & Webhook Settlement)
-- ----------------------------------------------------------------------------
create or replace function public.get_user_inr_balance(p_user_id uuid)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    sum(
      case
        when status = 'confirmed' then signed_amount_inr
        when status = 'pending' and type in ('withdrawal', 'trade_debit') then signed_amount_inr
        else 0
      end
    ),
    0
  )::numeric(14, 2)
  from public.inr_ledger
  where user_id = p_user_id;
$$;

create or replace function public.credit_upi_deposit(
  p_user_id uuid,
  p_amount_inr numeric,
  p_gateway_ref_id text,
  p_metadata jsonb default '{}'::jsonb
)
returns public.inr_ledger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.inr_ledger;
  v_rounded_inr numeric(14, 2) := round(p_amount_inr, 2);
  v_payment_id text := nullif(coalesce(p_metadata ->> 'paymentId', ''), '');
begin
  if v_rounded_inr <= 0 then
    raise exception 'Deposit amount must be positive';
  end if;

  -- Serialize concurrent webhooks for the same gateway_ref_id or paymentId
  perform pg_advisory_xact_lock(hashtext(p_gateway_ref_id));
  if v_payment_id is not null then
    perform pg_advisory_xact_lock(hashtext(v_payment_id));
  end if;

  select * into v_row
  from public.inr_ledger
  where gateway_ref_id = p_gateway_ref_id
     or (v_payment_id is not null and metadata ->> 'paymentId' = v_payment_id)
  limit 1;

  if found then
    if v_row.amount_inr <> v_rounded_inr then
      raise exception 'Amount mismatch for gateway_ref_id %: expected %, got %',
        p_gateway_ref_id, v_row.amount_inr, v_rounded_inr;
    end if;

    if v_row.status = 'pending' then
      update public.inr_ledger
      set status = 'confirmed',
          metadata = coalesce(v_row.metadata, '{}'::jsonb) || coalesce(p_metadata, '{}'::jsonb)
      where id = v_row.id
      returning * into v_row;
    end if;
    return v_row;
  end if;

  insert into public.inr_ledger (user_id, type, amount_inr, gateway_ref_id, status, metadata)
  values (p_user_id, 'deposit', v_rounded_inr, p_gateway_ref_id, 'confirmed', p_metadata)
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.mark_upi_deposit_failed(
  p_gateway_ref_id text,
  p_metadata jsonb default '{}'::jsonb
)
returns public.inr_ledger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.inr_ledger;
begin
  perform pg_advisory_xact_lock(hashtext(p_gateway_ref_id));

  update public.inr_ledger
  set status = 'failed',
      metadata = coalesce(metadata, '{}'::jsonb) || coalesce(p_metadata, '{}'::jsonb)
  where gateway_ref_id = p_gateway_ref_id
    and status = 'pending'
  returning * into v_row;

  return v_row;
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. Row-Level Security (RLS)
-- ----------------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.inr_ledger enable row level security;
alter table public.trades enable row level security;

drop policy if exists "users_select_own" on public.users;
create policy "users_select_own"
  on public.users for select
  using (coalesce(auth.jwt() ->> 'sub', auth.uid()::text) = privy_did);

drop policy if exists "users_update_own" on public.users;
create policy "users_update_own"
  on public.users for update
  using (coalesce(auth.jwt() ->> 'sub', auth.uid()::text) = privy_did)
  with check (coalesce(auth.jwt() ->> 'sub', auth.uid()::text) = privy_did);

drop policy if exists "inr_ledger_select_own" on public.inr_ledger;
create policy "inr_ledger_select_own"
  on public.inr_ledger for select
  using (
    exists (
      select 1 from public.users u
      where u.id = inr_ledger.user_id
        and u.privy_did = coalesce(auth.jwt() ->> 'sub', auth.uid()::text)
    )
  );

drop policy if exists "trades_select_own" on public.trades;
create policy "trades_select_own"
  on public.trades for select
  using (
    exists (
      select 1 from public.users u
      where u.id = trades.user_id
        and u.privy_did = coalesce(auth.jwt() ->> 'sub', auth.uid()::text)
    )
  );

-- ----------------------------------------------------------------------------
-- 7. Updated-At Trigger & Realtime Publication
-- ----------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at
  before update on public.users
  for each row
  execute function public.touch_updated_at();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.trades;
    alter publication supabase_realtime add table public.inr_ledger;
  end if;
exception
  when duplicate_object then null;
end;
$$;
