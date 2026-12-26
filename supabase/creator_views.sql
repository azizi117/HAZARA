-- HAZARA JAT: unique authenticated post views for creator analytics
-- Run this once in Supabase SQL Editor for project vnxieyyzkbwiznlptgio.

alter table public.posts
  add column if not exists views_count bigint not null default 0;

alter table public.stories
  add column if not exists views_count bigint not null default 0;

create table if not exists public.post_views (
  post_id uuid not null references public.posts(id) on delete cascade,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, viewer_id)
);

alter table public.post_views enable row level security;

create or replace function public.record_post_view(p_post_id uuid)
returns bigint
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_owner uuid;
  v_count bigint;
  v_inserted integer;
begin
  if auth.uid() is null then
    raise exception 'ورود به حساب لازم است';
  end if;

  select user_id into v_owner
  from public.posts
  where id = p_post_id;

  if not found then
    raise exception 'پست پیدا نشد';
  end if;

  -- Do not count the creator viewing their own post.
  if v_owner = auth.uid() then
    select views_count into v_count
    from public.posts
    where id = p_post_id;
    return coalesce(v_count, 0);
  end if;

  insert into public.post_views(post_id, viewer_id)
  values (p_post_id, auth.uid())
  on conflict (post_id, viewer_id) do nothing;

  get diagnostics v_inserted = row_count;

  if v_inserted > 0 then
    update public.posts
    set views_count = coalesce(views_count, 0) + 1
    where id = p_post_id;
  end if;

  select views_count into v_count
  from public.posts
  where id = p_post_id;

  return coalesce(v_count, 0);
end;
$$;

revoke all on function public.record_post_view(uuid) from public;
grant execute on function public.record_post_view(uuid) to authenticated;

create table if not exists public.story_views (
  story_id uuid not null references public.stories(id) on delete cascade,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (story_id, viewer_id)
);

alter table public.story_views enable row level security;

create or replace function public.record_story_view(p_story_id uuid)
returns bigint
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_owner uuid;
  v_count bigint;
  v_inserted integer;
begin
  if auth.uid() is null then
    raise exception 'ورود به حساب لازم است';
  end if;

  select user_id into v_owner
  from public.stories
  where id = p_story_id;

  if not found then
    raise exception 'استوری پیدا نشد';
  end if;

  if v_owner = auth.uid() then
    select views_count into v_count
    from public.stories
    where id = p_story_id;
    return coalesce(v_count, 0);
  end if;

  insert into public.story_views(story_id, viewer_id)
  values (p_story_id, auth.uid())
  on conflict (story_id, viewer_id) do nothing;

  get diagnostics v_inserted = row_count;

  if v_inserted > 0 then
    update public.stories
    set views_count = coalesce(views_count, 0) + 1
    where id = p_story_id;
  end if;

  select views_count into v_count
  from public.stories
  where id = p_story_id;

  return coalesce(v_count, 0);
end;
$$;

revoke all on function public.record_story_view(uuid) from public;
grant execute on function public.record_story_view(uuid) to authenticated;
