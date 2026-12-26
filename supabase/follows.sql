-- Follow relationships for HAZARA JAT
create table if not exists public.follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint follows_not_self check (follower_id <> following_id)
);
alter table public.follows enable row level security;
drop policy if exists "Users can read follows" on public.follows;
create policy "Users can read follows" on public.follows
  for select to authenticated using (true);
drop policy if exists "Users can follow from own account" on public.follows;
create policy "Users can follow from own account" on public.follows
  for insert to authenticated with check (auth.uid() = follower_id and follower_id <> following_id);
drop policy if exists "Users can unfollow from own account" on public.follows;
create policy "Users can unfollow from own account" on public.follows
  for delete to authenticated using (auth.uid() = follower_id);
grant select, insert, delete on public.follows to authenticated;
