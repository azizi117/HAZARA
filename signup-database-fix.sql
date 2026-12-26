-- HAZARA: safely repair the new-user profile trigger
-- Does not delete or modify existing user profiles.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_handle text;
  v_base text;
  v_suffix text;
begin
  v_name := coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), 'کاربر هزاره‌جات');
  v_base := coalesce(nullif(trim(new.raw_user_meta_data->>'handle'), ''), 'user');
  v_base := regexp_replace(v_base, '[^a-zA-Z0-9_]', '', 'g');
  if v_base = '' then
    v_base := 'user';
  end if;

  v_handle := left(v_base, 40);

  -- Avoid collisions with an existing profile handle.
  if exists (select 1 from public.profiles p where p.handle = v_handle and p.id <> new.id) then
    v_suffix := '_' || substr(replace(new.id::text, '-', ''), 1, 10);
    v_handle := left(v_base, 50 - length(v_suffix)) || v_suffix;
  end if;

  insert into public.profiles (id, name, handle)
  values (new.id, v_name, v_handle)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
