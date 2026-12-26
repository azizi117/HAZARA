-- HAZARA Marketplace: listings with owner-only management and public active listings.
create table if not exists public.market_listings (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(title) between 3 and 90),
 description text not null default '' check (char_length(description)<=1500),
 category text not null default 'عمومی',
 item_condition text not null default 'نو',
 price numeric(14,2) not null default 0 check (price>=0),
 currency text not null default 'AFN' check (currency in ('AFN','EUR','USD','IRR')),
 city text not null default '' check (char_length(city)<=80),
 contact text not null default '' check (char_length(contact)<=100),
 image_url text,
 status text not null default 'active' check (status in ('active','sold','hidden')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists market_listings_active_created_idx on public.market_listings(status,created_at desc);
create index if not exists market_listings_user_created_idx on public.market_listings(user_id,created_at desc);
alter table public.market_listings enable row level security;
grant select,insert,update,delete on public.market_listings to authenticated;
grant select on public.market_listings to anon;
drop policy if exists "market listings public active or owner read" on public.market_listings;
create policy "market listings public active or owner read" on public.market_listings
 for select using (status='active' or auth.uid()=user_id);
drop policy if exists "market listing owner insert" on public.market_listings;
create policy "market listing owner insert" on public.market_listings
 for insert to authenticated with check (auth.uid()=user_id);
drop policy if exists "market listing owner update" on public.market_listings;
create policy "market listing owner update" on public.market_listings
 for update to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists "market listing owner delete" on public.market_listings;
create policy "market listing owner delete" on public.market_listings
 for delete to authenticated using (auth.uid()=user_id);
