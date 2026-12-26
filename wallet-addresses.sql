-- HAZARA non-custodial wallet address registry
-- Stores PUBLIC addresses only. Never store private keys, seed phrases or balances here.
create table if not exists public.hazara_wallet_addresses (
  user_id uuid primary key references auth.users(id) on delete cascade,
  evm_address text,
  tron_address text,
  updated_at timestamptz not null default now(),
  constraint hazara_wallet_addresses_not_empty check (evm_address is not null or tron_address is not null)
);
alter table public.hazara_wallet_addresses enable row level security;
drop policy if exists "wallet addresses read own" on public.hazara_wallet_addresses;
create policy "wallet addresses read own" on public.hazara_wallet_addresses
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "wallet addresses insert own" on public.hazara_wallet_addresses;
create policy "wallet addresses insert own" on public.hazara_wallet_addresses
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "wallet addresses update own" on public.hazara_wallet_addresses;
create policy "wallet addresses update own" on public.hazara_wallet_addresses
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
