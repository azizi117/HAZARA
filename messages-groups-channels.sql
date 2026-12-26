-- HAZARA group chats and channels migration
create table if not exists public.chat_groups (
 id uuid primary key default gen_random_uuid(),
 name text not null,
 description text not null default '',
 kind text not null check (kind in ('group','channel')),
 owner_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
create table if not exists public.chat_group_members (
 group_id uuid not null references public.chat_groups(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null default 'member' check (role in ('owner','member')),
 created_at timestamptz not null default now(),
 primary key (group_id,user_id)
);
create table if not exists public.chat_group_messages (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references public.chat_groups(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 text text not null,
 created_at timestamptz not null default now()
);
create index if not exists chat_group_messages_group_created_idx on public.chat_group_messages(group_id,created_at);
alter table public.chat_groups enable row level security;
alter table public.chat_group_members enable row level security;
alter table public.chat_group_messages enable row level security;
grant select,insert,update on public.chat_groups to authenticated;
grant select,insert,delete on public.chat_group_members to authenticated;
grant select,insert on public.chat_group_messages to authenticated;
drop policy if exists "chat groups member read" on public.chat_groups;
drop policy if exists "chat groups owner or member read" on public.chat_groups;
create policy "chat groups owner or member read" on public.chat_groups for select to authenticated using (
 owner_id=auth.uid()
 or exists(select 1 from public.chat_group_members m where m.group_id=id and m.user_id=auth.uid())
);
drop policy if exists "chat groups owner create" on public.chat_groups;
create policy "chat groups owner create" on public.chat_groups for insert to authenticated with check (auth.uid()=owner_id);
drop policy if exists "chat groups owner update" on public.chat_groups;
create policy "chat groups owner update" on public.chat_groups for update to authenticated using (auth.uid()=owner_id) with check (auth.uid()=owner_id);
drop policy if exists "chat members read own" on public.chat_group_members;
drop policy if exists "chat members read own or owner" on public.chat_group_members;
create policy "chat members read own" on public.chat_group_members for select to authenticated using (user_id=auth.uid());
drop policy if exists "chat members add self or owner" on public.chat_group_members;
create policy "chat members add self or owner" on public.chat_group_members for insert to authenticated with check (
 user_id=auth.uid() or exists(select 1 from public.chat_groups g where g.id=group_id and g.owner_id=auth.uid())
);
drop policy if exists "chat members leave or owner remove" on public.chat_group_members;
create policy "chat members leave or owner remove" on public.chat_group_members for delete to authenticated using (
 user_id=auth.uid() or exists(select 1 from public.chat_groups g where g.id=group_id and g.owner_id=auth.uid())
);
drop policy if exists "chat group messages member read" on public.chat_group_messages;
create policy "chat group messages member read" on public.chat_group_messages for select to authenticated using (
 exists(select 1 from public.chat_group_members m where m.group_id=group_id and m.user_id=auth.uid())
);
drop policy if exists "chat group messages member send" on public.chat_group_messages;
create policy "chat group messages member send" on public.chat_group_messages for insert to authenticated with check (
 auth.uid()=sender_id and exists(select 1 from public.chat_group_members m where m.group_id=group_id and m.user_id=auth.uid())
);
