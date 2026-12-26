-- HAZARA: repair profile creation for new Auth users
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 name text not null default '',
 handle text not null unique,
 bio text not null default '',
 avatar_url text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
 v_name text;
 v_base text;
 v_handle text;
 v_suffix text;
 v_try integer := 0;
 v_rows integer;
begin
 v_name := coalesce(nullif(trim(new.raw_user_meta_data->>'name'),''),'کاربر هزاره‌جات');
 v_base := regexp_replace(coalesce(nullif(trim(new.raw_user_meta_data->>'handle'),''),'user'),'[^a-zA-Z0-9_]','','g');
 if v_base = '' then v_base := 'user'; end if;
 v_base := left(v_base,32);

 loop
  v_try := v_try + 1;
  if v_try = 1 then
   v_handle := v_base;
  else
   v_suffix := '_' || substr(replace(new.id::text,'-',''),1,10);
   if v_try > 2 then v_suffix := v_suffix || '_' || v_try::text; end if;
   v_handle := left(v_base,50-length(v_suffix)) || v_suffix;
  end if;

  insert into public.profiles(id,name,handle)
  values(new.id,v_name,v_handle)
  on conflict do nothing;

  get diagnostics v_rows = row_count;
  if v_rows = 1 then return new; end if;
  if exists(select 1 from public.profiles where id=new.id) then return new; end if;
  if v_try >= 20 then
   raise exception 'Could not create profile for user %: username conflicts after 20 attempts', new.id;
  end if;
 end loop;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
drop policy if exists "profiles readable" on public.profiles;
create policy "profiles readable" on public.profiles for select using (true);
drop policy if exists "profile owner insert" on public.profiles;
create policy "profile owner insert" on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "profile owner update" on public.profiles;
create policy "profile owner update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
