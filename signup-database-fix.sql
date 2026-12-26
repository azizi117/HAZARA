-- HAZARA signup repair: never let profile creation failure block Auth signup.
-- The app also creates a missing profile after login via ensureProfile().
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_name text;
  v_base text;
  v_handle text;
  v_suffix text;
  v_try integer := 0;
  v_inserted integer := 0;
begin
  v_name := coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), 'کاربر هزاره‌جات');
  v_base := coalesce(nullif(trim(new.raw_user_meta_data->>'handle'), ''), 'user');
  v_base := regexp_replace(v_base, '[^a-zA-Z0-9_]', '', 'g');
  if v_base = '' then v_base := 'user'; end if;
  v_base := left(v_base, 32);

  -- Do not fail account creation if a requested handle is already taken.
  loop
    v_try := v_try + 1;
    if v_try = 1 then
      v_handle := v_base;
    else
      v_suffix := '_' || substr(replace(new.id::text, '-', ''), 1, 8) || '_' || v_try::text;
      v_handle := left(v_base, 50 - length(v_suffix)) || v_suffix;
    end if;

    insert into public.profiles (id, name, handle)
    values (new.id, v_name, v_handle)
    on conflict do nothing;

    get diagnostics v_inserted = row_count;
    exit when v_inserted = 1;

    -- Profile already exists for this auth user: nothing else to do.
    if exists (select 1 from public.profiles where id = new.id) then
      exit;
    end if;

    if v_try >= 20 then
      raise warning 'HAZARA: could not create profile for auth user % after % attempts', new.id, v_try;
      exit;
    end if;
  end loop;

  return new;
exception
  when others then
    -- Keep Auth signup working; app ensureProfile() retries after login.
    raise warning 'HAZARA profile trigger failed for auth user %: %', new.id, sqlerrm;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
