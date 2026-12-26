-- HAZARA messenger media and channel permissions upgrade
-- Run once in Supabase SQL Editor.
alter table public.messages add column if not exists media_url text;
alter table public.messages add column if not exists media_kind text;
alter table public.messages add column if not exists media_name text;
alter table public.chat_group_messages add column if not exists media_url text;
alter table public.chat_group_messages add column if not exists media_kind text;
alter table public.chat_group_messages add column if not exists media_name text;

-- A group member may read its membership list; group owners can manage members.
drop policy if exists "chat members read own" on public.chat_group_members;
create policy "chat members read own or owned space" on public.chat_group_members
for select to authenticated using (
 user_id=auth.uid()
 or exists(select 1 from public.chat_groups g where g.id=group_id and g.owner_id=auth.uid())
);

-- Only group members may send to groups; only the channel owner may publish to a channel.
drop policy if exists "chat group messages member send" on public.chat_group_messages;
create policy "chat group messages member send" on public.chat_group_messages
for insert to authenticated with check (
 auth.uid()=sender_id
 and exists(
  select 1 from public.chat_group_members m
  join public.chat_groups g on g.id=m.group_id
  where m.group_id=chat_group_messages.group_id
    and m.user_id=auth.uid()
    and (g.kind='group' or g.owner_id=auth.uid())
 )
);

-- Add messages to Supabase Realtime publication if it exists and the table is not already present.
do $$
begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime')
 and not exists(
  select 1 from pg_publication_tables
  where pubname='supabase_realtime' and schemaname='public' and tablename='chat_group_messages'
 ) then
  alter publication supabase_realtime add table public.chat_group_messages;
 end if;
end $$;
