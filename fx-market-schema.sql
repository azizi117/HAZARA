-- HAZARA FX order board. This stores offers only; it does not hold funds or settle trades.
create table if not exists public.fx_market_orders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 side text not null check (side in ('buy','sell')),
 asset_code text not null check (asset_code ~ '^[A-Z0-9]{2,12}$'),
 amount numeric(24,8) not null check (amount>0),
 quote_currency text not null check (quote_currency ~ '^[A-Z]{3,8}$'),
 unit_price numeric(24,8) not null check (unit_price>0),
 location text not null default '' check (char_length(location)<=80),
 contact text not null default '' check (char_length(contact)<=120),
 note text not null default '' check (char_length(note)<=500),
 status text not null default 'open' check (status in ('open','cancelled')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists fx_market_orders_open_created_idx on public.fx_market_orders(status,created_at desc);
create index if not exists fx_market_orders_asset_side_idx on public.fx_market_orders(asset_code,side,status);
alter table public.fx_market_orders enable row level security;
grant select on public.fx_market_orders to anon,authenticated;
grant insert,update,delete on public.fx_market_orders to authenticated;
drop policy if exists "fx orders public open or owner" on public.fx_market_orders;
create policy "fx orders public open or owner" on public.fx_market_orders for select using(status='open' or auth.uid()=user_id);
drop policy if exists "fx orders owner insert" on public.fx_market_orders;
create policy "fx orders owner insert" on public.fx_market_orders for insert to authenticated with check(auth.uid()=user_id);
drop policy if exists "fx orders owner update" on public.fx_market_orders;
create policy "fx orders owner update" on public.fx_market_orders for update to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id and status in ('open','cancelled'));
drop policy if exists "fx orders owner delete" on public.fx_market_orders;
create policy "fx orders owner delete" on public.fx_market_orders for delete to authenticated using(auth.uid()=user_id);
