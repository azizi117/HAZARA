-- HAZARA JAT Ludo: rooms and invitations
create table if not exists public.ludo_rooms (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users(id) on delete cascade,
  capacity int not null check (capacity in (3,4)),
  status text not null default 'waiting' check (status in ('waiting','playing','finished')),
  created_at timestamptz not null default now()
);
create table if not exists public.ludo_players (
  room_id uuid not null references public.ludo_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  seat int not null check (seat between 1 and 4),
  joined_at timestamptz not null default now(),
  primary key(room_id,user_id),
  unique(room_id,seat)
);
create table if not exists public.ludo_invites (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.ludo_rooms(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check(status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  unique(room_id,receiver_id)
);
alter table public.ludo_rooms enable row level security;
alter table public.ludo_players enable row level security;
alter table public.ludo_invites enable row level security;
drop policy if exists "ludo rooms visible to signed users" on public.ludo_rooms;
create policy "ludo rooms visible to signed users" on public.ludo_rooms for select to authenticated using (true);
drop policy if exists "ludo players visible to signed users" on public.ludo_players;
create policy "ludo players visible to signed users" on public.ludo_players for select to authenticated using (true);
drop policy if exists "ludo invites visible to participants" on public.ludo_invites;
create policy "ludo invites visible to participants" on public.ludo_invites for select to authenticated using (auth.uid()=sender_id or auth.uid()=receiver_id);
create or replace function public.ludo_create_room(p_capacity int)
returns uuid language plpgsql security definer set search_path=public,auth as $$
declare rid uuid;
begin
 if auth.uid() is null then raise exception 'برای بازی وارد حساب شو'; end if;
 if p_capacity not in (3,4) then raise exception 'ظرفیت باید ۳ یا ۴ باشد'; end if;
 insert into public.ludo_rooms(host_id,capacity) values(auth.uid(),p_capacity) returning id into rid;
 insert into public.ludo_players(room_id,user_id,seat) values(rid,auth.uid(),1);
 return rid;
end; $$;
create or replace function public.ludo_send_invite(p_room uuid,p_user uuid)
returns uuid language plpgsql security definer set search_path=public,auth as $$
declare iid uuid;
begin
 if auth.uid() is null then raise exception 'ورود لازم است'; end if;
 if not exists(select 1 from public.ludo_players where room_id=p_room and user_id=auth.uid()) then raise exception 'عضو این اتاق نیستی'; end if;
 if not exists(select 1 from public.follows where follower_id=auth.uid() and following_id=p_user) then raise exception 'فقط کسانی را دعوت کن که دنبال می‌کنی'; end if;
 if (select status from public.ludo_rooms where id=p_room) <> 'waiting' then raise exception 'اتاق دیگر پذیرای بازیکن نیست'; end if;
 insert into public.ludo_invites(room_id,sender_id,receiver_id) values(p_room,auth.uid(),p_user) returning id into iid;
 return iid;
end; $$;
create or replace function public.ludo_respond_invite(p_invite uuid,p_accept boolean)
returns uuid language plpgsql security definer set search_path=public,auth as $$
declare inv public.ludo_invites; rm public.ludo_rooms; next_seat int;
begin
 if auth.uid() is null then raise exception 'ورود لازم است'; end if;
 select * into inv from public.ludo_invites where id=p_invite for update;
 if inv.receiver_id<>auth.uid() or inv.status<>'pending' then raise exception 'درخواست معتبر نیست'; end if;
 if not p_accept then update public.ludo_invites set status='declined' where id=p_invite; return inv.room_id; end if;
 select * into rm from public.ludo_rooms where id=inv.room_id for update;
 select coalesce(max(seat),0)+1 into next_seat from public.ludo_players where room_id=inv.room_id;
 if rm.status<>'waiting' or next_seat>rm.capacity then raise exception 'اتاق پر شده است'; end if;
 insert into public.ludo_players(room_id,user_id,seat) values(inv.room_id,auth.uid(),next_seat);
 update public.ludo_rooms set game_state=jsonb_set(coalesce(game_state,'{}'::jsonb),'{positions}',coalesce(game_state->'positions','{}'::jsonb)||jsonb_build_object(auth.uid()::text,'[-1,-1,-1,-1]'::jsonb),true) where id=inv.room_id;
 update public.ludo_invites set status='accepted' where id=p_invite;
 if next_seat=rm.capacity then update public.ludo_rooms set status='playing' where id=inv.room_id; end if;
 return inv.room_id;
end; $$;
revoke all on function public.ludo_create_room(int) from public;
revoke all on function public.ludo_send_invite(uuid,uuid) from public;
revoke all on function public.ludo_respond_invite(uuid,boolean) from public;
grant execute on function public.ludo_create_room(int) to authenticated;
grant execute on function public.ludo_send_invite(uuid,uuid) to authenticated;
grant execute on function public.ludo_respond_invite(uuid,boolean) to authenticated;


-- Shared board state for the live game
alter table public.ludo_rooms add column if not exists game_state jsonb not null default '{}'::jsonb;
create or replace function public.ludo_set_state(p_room uuid,p_state jsonb)
returns void language plpgsql security definer set search_path=public,auth as $$
declare rm public.ludo_rooms;
begin
 if auth.uid() is null then raise exception 'ورود لازم است'; end if;
 select * into rm from public.ludo_rooms where id=p_room for update;
 if not exists(select 1 from public.ludo_players where room_id=p_room and user_id=auth.uid()) then
   raise exception 'عضو این اتاق نیستی';
 end if;
 if rm.status not in ('waiting','playing') then raise exception 'بازی تمام شده'; end if;
 -- Only the player whose turn is currently stored may publish the next state.
 if rm.game_state ? 'turn_user' then
   if rm.game_state->>'turn_user' <> auth.uid()::text then
     raise exception 'هنوز نوبت تو نیست';
   end if;
 else
   if not exists(select 1 from public.ludo_players where room_id=p_room and user_id=auth.uid() and seat=1) then
     raise exception 'فقط سازنده اتاق می‌تواند بازی را آغاز کند';
   end if;
 end if;
 if not exists(select 1 from public.ludo_players where room_id=p_room and user_id=(p_state->>'turn_user')::uuid) then
   raise exception 'بازیکن نوبت معتبر نیست';
 end if;
 update public.ludo_rooms set game_state=p_state,status=case when (select count(*) from public.ludo_players where room_id=p_room)>=capacity then 'playing' else status end where id=p_room;
end; $$;
revoke all on function public.ludo_set_state(uuid,jsonb) from public;
grant execute on function public.ludo_set_state(uuid,jsonb) to authenticated;
