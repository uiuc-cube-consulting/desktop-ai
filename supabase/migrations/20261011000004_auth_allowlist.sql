-- Sign-up allowlist. Two layers:
-- 1. hook_before_user_created (Supabase Auth hook) rejects the sign-up outright.
--    Enable it in the dashboard: Authentication -> Hooks -> "Before User Created"
--    -> Postgres function public.hook_before_user_created. (Locally: supabase/config.toml.)
-- 2. handle_new_user only creates a profile for allowlisted emails. Without a profile,
--    every RLS helper returns false, so a user who slipped past layer 1 still sees nothing.

create function public.hook_before_user_created(event jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  user_email text := lower(event -> 'user' ->> 'email');
begin
  if user_email is null or not exists (
    select 1 from public.allowed_emails a where a.email = user_email
  ) then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 403,
      'message', 'This account is not on the CUBE allowlist. Ask an exec to add your email.'
    ));
  end if;
  return '{}'::jsonb;
end $$;

revoke execute on function public.hook_before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  allow public.allowed_emails;
begin
  select * into allow from public.allowed_emails a where a.email = lower(new.email);
  if not found then
    return new;  -- no profile -> no access
  end if;
  insert into public.profiles (id, email, full_name, is_exec)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    allow.grant_exec
  )
  on conflict (id) do nothing;
  return new;
end $$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
