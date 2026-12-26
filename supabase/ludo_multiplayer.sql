-- HAZARA LUDO MULTIPLAYER - corrected, repeatable Supabase migration
create extension if not exists pgcrypto;

create table if not exists public.ludo_rooms (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users(id) on delete cascade,
  capacity integer not null check (capacity in (3,4)),
  status text not null default 'waiting'
    check (status in ('waiting','playing','finished')),
  game_state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.ludo_rooms
  add column if not exists game_state jsonb not null default '{}'::jsonb;

create table if not exists public.ludo_players (
  room_id uuid not null references public.ludo_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  seat integer not null check (seat between 1 and 4),
  joined_at timestamptz not null default now(),
  primary key (room_id,user_id),
  unique (room_id,seat)
);

create table if not exists public.ludo_invites (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.ludo_rooms(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  unique (room_id,receiver_id),
  check (sender_id <> receiver_id)
);

alter table public.ludo_rooms enable row level security;
alter table public.ludo_players enable row level security;
alter table public.ludo_invites enable row level security;

drop policy if exists "ludo rooms visible to signed users" on public.ludo_rooms;
create policy "ludo rooms visible to signed users"
  on public.ludo_rooms for select to authenticated using (true);

drop policy if exists "ludo players visible to signed users" on public.ludo_players;
create policy "ludo players visible to signed users"
  on public.ludo_players for select to authenticated using (true);

drop policy if exists "ludo invites visible to participants" on public.ludo_invites;
create policy "ludo invites visible to participants"
  on public.ludo_invites for select to authenticated
  using (auth.uid() = sender_id or auth.uid() = receiver_id);

-- Create a 3- or 4-player room and add its host as seat 1.
create or replace function public.ludo_create_room(p_capacity integer)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_room uuid;
begin
  if auth.uid() is null then raise exception 'برای بازی وارد حساب شو'; end if;
  if p_capacity not in (3,4) then raise exception 'ظرفیت باید ۳ یا ۴ باشد'; end if;

  insert into public.ludo_rooms(host_id,capacity)
  values (auth.uid(),p_capacity)
  returning id into v_room;

  insert into public.ludo_players(room_id,user_id,seat)
  values (v_room,auth.uid(),1);

  return v_room;
end;
$$;

-- Invite only a user that the sender follows. Uses the project's follows schema.
create or replace function public.ludo_send_invite(p_room uuid,p_user uuid)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_invite uuid;
begin
  if auth.uid() is null then raise exception 'برای بازی وارد حساب شو'; end if;
  if p_user is null or p_user = auth.uid() then raise exception 'کاربر دعوت‌شده معتبر نیست'; end if;

  if not exists (
    select 1 from public.ludo_players
    where room_id = p_room and user_id = auth.uid()
  ) then raise exception 'عضو این اتاق نیستی'; end if;

  if not exists (
    select 1 from public.follows
    where follower_id = auth.uid() and following_id = p_user
  ) then raise exception 'فقط کاربرانی را دعوت کن که دنبال می‌کنی'; end if;

  if not exists (
    select 1 from public.ludo_rooms
    where id = p_room and status = 'waiting'
      and (select count(*) from public.ludo_players where room_id = p_room) < capacity
  ) then raise exception 'اتاق پر شده یا دیگر پذیرای بازیکن نیست'; end if;

  insert into public.ludo_invites(room_id,sender_id,receiver_id,status)
  values (p_room,auth.uid(),p_user,'pending')
  on conflict (room_id,receiver_id)
  do update set sender_id = excluded.sender_id, status = 'pending',
                created_at = now()
  returning id into v_invite;

  return v_invite;
end;
$$;

-- Accept or decline an invitation; lock the room to avoid overfilling it.
create or replace function public.ludo_respond_invite(p_invite uuid,p_accept boolean)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_inv public.ludo_invites%rowtype;
  v_room public.ludo_rooms%rowtype;
  v_seat integer;
begin
  if auth.uid() is null then raise exception 'برای بازی وارد حساب شو'; end if;

  select * into v_inv
  from public.ludo_invites
  where id = p_invite
  for update;

  if not found or v_inv.receiver_id <> auth.uid() or v_inv.status <> 'pending' then
    raise exception 'دعوت معتبر یا فعال نیست';
  end if;

  if not p_accept then
    update public.ludo_invites set status = 'declined' where id = p_invite;
    return v_inv.room_id;
  end if;

  select * into v_room
  from public.ludo_rooms
  where id = v_inv.room_id
  for update;

  if not found or v_room.status <> 'waiting' then
    raise exception 'اتاق دیگر در انتظار بازیکن نیست';
  end if;

  if exists (select 1 from public.ludo_players where room_id = v_inv.room_id and user_id = auth.uid()) then
    update public.ludo_invites set status = 'accepted' where id = p_invite;
    return v_inv.room_id;
  end if;

  select coalesce(max(seat),0) + 1 into v_seat
  from public.ludo_players where room_id = v_inv.room_id;

  if v_seat > v_room.capacity then raise exception 'ظرفیت اتاق تکمیل شده است'; end if;

  insert into public.ludo_players(room_id,user_id,seat)
  values (v_inv.room_id,auth.uid(),v_seat);

  update public.ludo_rooms
  set game_state = jsonb_set(
    coalesce(game_state,'{}'::jsonb),
    '{positions}',
    coalesce(game_state->'positions','{}'::jsonb)
      || jsonb_build_object(auth.uid()::text,'[-1,-1,-1,-1]'::jsonb),
    true
  ),
  status = case when v_seat = capacity then 'playing' else status end
  where id = v_inv.room_id;

  update public.ludo_invites set status = 'accepted' where id = p_invite;
  return v_inv.room_id;
end;
$$;

-- Only the player whose turn is stored can publish the next board state.
create or replace function public.ludo_set_state(p_room uuid,p_state jsonb)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_room public.ludo_rooms%rowtype;
  v_next_user uuid;
begin
  if auth.uid() is null then raise exception 'برای بازی وارد حساب شو'; end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object'
     or coalesce(p_state->>'turn_user','') = '' then
    raise exception 'وضعیت بازی معتبر نیست';
  end if;

  begin
    v_next_user := (p_state->>'turn_user')::uuid;
  exception when invalid_text_representation then
    raise exception 'شناسه نوبت بعدی معتبر نیست';
  end;

  select * into v_room
  from public.ludo_rooms where id = p_room
  for update;

  if not found then raise exception 'اتاق پیدا نشد'; end if;
  if not exists (
    select 1 from public.ludo_players
    where room_id = p_room and user_id = auth.uid()
  ) then raise exception 'عضو این اتاق نیستی'; end if;
  if v_room.status = 'finished' then raise exception 'بازی تمام شده است'; end if;

  if coalesce(v_room.game_state->>'turn_user','') <> '' then
    if v_room.game_state->>'turn_user' <> auth.uid()::text then
      raise exception 'هنوز نوبت تو نیست';
    end if;
  elsif not exists (
    select 1 from public.ludo_players
    where room_id = p_room and user_id = auth.uid() and seat = 1
  ) then
    raise exception 'فقط سازنده اتاق می‌تواند بازی را آغاز کند';
  end if;

  if not exists (
    select 1 from public.ludo_players
    where room_id = p_room and user_id = v_next_user
  ) then raise exception 'بازیکن نوبت بعدی عضو این اتاق نیست'; end if;

  update public.ludo_rooms set game_state = p_state where id = p_room;
end;
$$;

revoke all on function public.ludo_create_room(integer) from public;
revoke all on function public.ludo_send_invite(uuid,uuid) from public;
revoke all on function public.ludo_respond_invite(uuid,boolean) from public;
revoke all on function public.ludo_set_state(uuid,jsonb) from public;

grant execute on function public.ludo_create_room(integer) to authenticated;
grant execute on function public.ludo_send_invite(uuid,uuid) to authenticated;
grant execute on function public.ludo_respond_invite(uuid,boolean) to authenticated;
grant execute on function public.ludo_set_state(uuid,jsonb) to authenticated;
