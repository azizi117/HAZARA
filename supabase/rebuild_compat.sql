-- HAZARA clean rebuild compatibility migration.
-- Additive only: does not drop tables, users, posts, messages, or storage files.
-- Run once in Supabase SQL Editor for project vnxieyyzkbwiznlptgio.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  handle text not null default '',
  bio text not null default '',
  avatar_url text,
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists name text not null default '';
alter table public.profiles add column if not exists handle text;
alter table public.profiles add column if not exists bio text not null default '';
alter table public.profiles add column if not exists avatar_url text;
do $$
begin
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='full_name') then
    execute 'update public.profiles set name=coalesce(nullif(name, ''''), full_name, '''') where name=''''';
  end if;
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='username') then
    execute 'update public.profiles set handle=coalesce(nullif(handle, ''''), username) where handle is null or handle=''''';
  end if;
end $$;
update public.profiles set handle='member_'||left(id::text,8) where handle is null or handle='';
alter table public.profiles alter column handle set not null;
create unique index if not exists profiles_handle_rebuild_uidx on public.profiles(handle);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null default '',
  media_url text,
  media_kind text not null default 'image',
  created_at timestamptz not null default now()
);
alter table public.posts add column if not exists text text not null default '';
alter table public.posts add column if not exists media_url text;
alter table public.posts add column if not exists media_kind text not null default 'image';
alter table public.posts add column if not exists created_at timestamptz not null default now();
do $$
begin
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='posts' and column_name='content') then
    execute 'update public.posts set text=content where text='''' and content is not null';
    execute 'alter table public.posts alter column content set default ''''';
  end if;
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='posts' and column_name='media_type') then
    execute 'update public.posts set media_kind=media_type where media_type is not null';
    execute 'alter table public.posts alter column media_type set default ''image''';
  end if;
end $$;

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  media_url text not null,
  media_kind text not null default 'image',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '24 hours'
);
alter table public.stories add column if not exists media_kind text not null default 'image';
alter table public.stories add column if not exists expires_at timestamptz not null default now()+interval '24 hours';
do $$
begin
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='stories' and column_name='media_type') then
    execute 'update public.stories set media_kind=media_type where media_type is not null';
    execute 'alter table public.stories alter column media_type set default ''image''';
  end if;
end $$;

create table if not exists public.follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  followed_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(follower_id,followed_id)
);
alter table public.follows add column if not exists followed_id uuid;
alter table public.follows add column if not exists following_id uuid;
do $$
begin
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='follows' and column_name='following_id') then
    execute 'update public.follows set followed_id=coalesce(followed_id,following_id)';
    execute 'update public.follows set following_id=coalesce(following_id,followed_id)';
  end if;
end $$;
create unique index if not exists follows_rebuild_uidx on public.follows(follower_id,followed_id);
create or replace function public.hazara_sync_follow_columns()
returns trigger language plpgsql as $$
begin
  new.followed_id:=coalesce(new.followed_id,new.following_id);
  new.following_id:=coalesce(new.following_id,new.followed_id);
  return new;
end $$;
drop trigger if exists hazara_sync_follow_columns on public.follows;
create trigger hazara_sync_follow_columns before insert or update on public.follows
for each row execute function public.hazara_sync_follow_columns();

create table if not exists public.likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(post_id,user_id)
);
do $$
begin
  if to_regclass('public.post_likes') is not null then
    if exists(select 1 from information_schema.columns where table_schema='public' and table_name='post_likes' and column_name='post_id')
       and exists(select 1 from information_schema.columns where table_schema='public' and table_name='post_likes' and column_name='user_id') then
      execute 'insert into public.likes(post_id,user_id) select post_id,user_id from public.post_likes on conflict do nothing';
    end if;
  end if;
end $$;

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);
alter table public.comments add column if not exists text text not null default '';
do $$
begin
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='comments' and column_name='content') then
    execute 'update public.comments set text=content where text='''' and content is not null';
    execute 'alter table public.comments alter column content set default ''''';
  end if;
end $$;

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

do $$
begin
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='hazara profiles read') then
    create policy "hazara profiles read" on public.profiles for select using(true);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='hazara profiles insert') then
    create policy "hazara profiles insert" on public.profiles for insert to authenticated with check(auth.uid()=id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='hazara profiles update') then
    create policy "hazara profiles update" on public.profiles for update to authenticated using(auth.uid()=id) with check(auth.uid()=id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='posts' and policyname='hazara posts read') then
    create policy "hazara posts read" on public.posts for select using(true);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='posts' and policyname='hazara posts insert') then
    create policy "hazara posts insert" on public.posts for insert to authenticated with check(auth.uid()=user_id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='posts' and policyname='hazara posts delete') then
    create policy "hazara posts delete" on public.posts for delete to authenticated using(auth.uid()=user_id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='stories' and policyname='hazara stories read') then
    create policy "hazara stories read" on public.stories for select using(expires_at>now());
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='stories' and policyname='hazara stories insert') then
    create policy "hazara stories insert" on public.stories for insert to authenticated with check(auth.uid()=user_id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='follows' and policyname='hazara follows read') then
    create policy "hazara follows read" on public.follows for select using(true);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='follows' and policyname='hazara follows insert') then
    create policy "hazara follows insert" on public.follows for insert to authenticated with check(auth.uid()=follower_id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='follows' and policyname='hazara follows delete') then
    create policy "hazara follows delete" on public.follows for delete to authenticated using(auth.uid()=follower_id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='likes' and policyname='hazara likes read') then
    create policy "hazara likes read" on public.likes for select using(true);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='likes' and policyname='hazara likes insert') then
    create policy "hazara likes insert" on public.likes for insert to authenticated with check(auth.uid()=user_id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='likes' and policyname='hazara likes delete') then
    create policy "hazara likes delete" on public.likes for delete to authenticated using(auth.uid()=user_id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='comments' and policyname='hazara comments read') then
    create policy "hazara comments read" on public.comments for select using(true);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='comments' and policyname='hazara comments insert') then
    create policy "hazara comments insert" on public.comments for insert to authenticated with check(auth.uid()=user_id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='messages' and policyname='hazara messages read') then
    create policy "hazara messages read" on public.messages for select to authenticated using(auth.uid()=sender_id or auth.uid()=recipient_id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='messages' and policyname='hazara messages insert') then
    create policy "hazara messages insert" on public.messages for insert to authenticated with check(auth.uid()=sender_id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='notifications' and policyname='hazara notifications read') then
    create policy "hazara notifications read" on public.notifications for select to authenticated using(auth.uid()=user_id);
  end if;
end $$;

grant select on public.profiles,public.posts,public.stories,public.follows,public.likes,public.comments to anon,authenticated;
grant insert,update on public.profiles to authenticated;
grant insert,delete on public.posts,public.stories,public.follows,public.likes to authenticated;
grant insert on public.comments,public.messages to authenticated;
grant select on public.messages,public.notifications to authenticated;

-- Existing media bucket is reused; nothing is deleted.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('hazara-media','hazara-media',true,52428800,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict(id) do update set public=true,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;
do $$
begin
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='hazara media public read') then
  create policy "hazara media public read" on storage.objects for select using(bucket_id='hazara-media');
 end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='hazara media owner upload') then
  create policy "hazara media owner upload" on storage.objects for insert to authenticated with check(bucket_id='hazara-media' and (storage.foldername(name))[1]=auth.uid()::text);
 end if;
end $$;


-- Keep legacy profile columns populated if an older trigger/schema still has them.
do $$
begin
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='full_name') then
    execute 'alter table public.profiles alter column full_name set default ''کاربر هزاره‌جات''';
  end if;
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='username') then
    execute 'alter table public.profiles alter column username set default (''user_'' || substr(gen_random_uuid()::text,1,8))';
  end if;
end $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
declare
  v_name text := coalesce(new.raw_user_meta_data->>'name','کاربر هزاره‌جات');
  v_handle text := coalesce(nullif(new.raw_user_meta_data->>'handle',''),'user_'||substr(new.id::text,1,8));
begin
  insert into public.profiles(id,name,handle)
  values(new.id,v_name,v_handle)
  on conflict(id) do update set
    name=case when public.profiles.name='' then excluded.name else public.profiles.name end,
    handle=case when public.profiles.handle='' then excluded.handle else public.profiles.handle end;
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='full_name') then
    execute 'update public.profiles set full_name=$1 where id=$2 and (full_name is null or full_name='''')' using v_name,new.id;
  end if;
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='username') then
    execute 'update public.profiles set username=$1 where id=$2 and (username is null or username='''')' using v_handle,new.id;
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();
