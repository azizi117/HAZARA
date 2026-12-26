-- HAZARA Supabase schema
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  handle text not null unique,
  bio text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null default '',
  media_url text,
  media_kind text not null default 'image' check (media_kind in ('image','video')),
  created_at timestamptz not null default now()
);
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  media_url text not null,
  media_kind text not null default 'image' check (media_kind in ('image','video')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create table if not exists public.follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  followed_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
create table if not exists public.likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id,user_id)
);
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  kind text not null,
  body text not null default '',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.stories enable row level security;
alter table public.follows enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "profiles readable" on public.profiles;
create policy "profiles readable" on public.profiles for select using (true);
drop policy if exists "profile owner insert" on public.profiles;
create policy "profile owner insert" on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "profile owner update" on public.profiles;
create policy "profile owner update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "posts readable" on public.posts;
create policy "posts readable" on public.posts for select using (true);
drop policy if exists "post owner insert" on public.posts;
create policy "post owner insert" on public.posts for insert with check (auth.uid() = user_id);
drop policy if exists "post owner update" on public.posts;
create policy "post owner update" on public.posts for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "post owner delete" on public.posts;
create policy "post owner delete" on public.posts for delete using (auth.uid() = user_id);

drop policy if exists "stories readable" on public.stories;
create policy "stories readable" on public.stories for select using (expires_at > now());
drop policy if exists "story owner insert" on public.stories;
create policy "story owner insert" on public.stories for insert with check (auth.uid() = user_id);
drop policy if exists "story owner delete" on public.stories;
create policy "story owner delete" on public.stories for delete using (auth.uid() = user_id);

drop policy if exists "follows readable" on public.follows;
create policy "follows readable" on public.follows for select using (true);
drop policy if exists "follow self insert" on public.follows;
create policy "follow self insert" on public.follows for insert with check (auth.uid() = follower_id);
drop policy if exists "follow self delete" on public.follows;
create policy "follow self delete" on public.follows for delete using (auth.uid() = follower_id);

drop policy if exists "likes readable" on public.likes;
create policy "likes readable" on public.likes for select using (true);
drop policy if exists "like self insert" on public.likes;
create policy "like self insert" on public.likes for insert with check (auth.uid() = user_id);
drop policy if exists "like self delete" on public.likes;
create policy "like self delete" on public.likes for delete using (auth.uid() = user_id);

drop policy if exists "comments readable" on public.comments;
create policy "comments readable" on public.comments for select using (true);
drop policy if exists "comment self insert" on public.comments;
create policy "comment self insert" on public.comments for insert with check (auth.uid() = user_id);
drop policy if exists "comment self delete" on public.comments;
create policy "comment self delete" on public.comments for delete using (auth.uid() = user_id);

drop policy if exists "messages participants read" on public.messages;
create policy "messages participants read" on public.messages for select using (auth.uid() = sender_id or auth.uid() = recipient_id);
drop policy if exists "messages sender insert" on public.messages;
create policy "messages sender insert" on public.messages for insert with check (auth.uid() = sender_id);
drop policy if exists "notifications owner read" on public.notifications;
create policy "notifications owner read" on public.notifications for select using (auth.uid() = user_id);
drop policy if exists "notifications owner update" on public.notifications;
create policy "notifications owner update" on public.notifications for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('hazara-media','hazara-media',true,52428800,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public=true, file_size_limit=52428800, allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "public media read" on storage.objects;
create policy "public media read" on storage.objects for select using (bucket_id='hazara-media');
drop policy if exists "authenticated media upload" on storage.objects;
create policy "authenticated media upload" on storage.objects for insert to authenticated with check (bucket_id='hazara-media' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "owner media update" on storage.objects;
create policy "owner media update" on storage.objects for update to authenticated using (bucket_id='hazara-media' and (storage.foldername(name))[1]=auth.uid()::text) with check (bucket_id='hazara-media' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "owner media delete" on storage.objects;
create policy "owner media delete" on storage.objects for delete to authenticated using (bucket_id='hazara-media' and (storage.foldername(name))[1]=auth.uid()::text);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,name,handle)
  values(new.id, coalesce(new.raw_user_meta_data->>'name','کاربر هزاره‌جات'),
    coalesce(nullif(new.raw_user_meta_data->>'handle',''), 'user_'||substr(new.id::text,1,8)))
  on conflict (id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
