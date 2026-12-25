-- Fix plan changes being blocked for the service role.
--
-- The original guard read only the legacy `request.jwt.claim.role` setting.
-- Supabase projects can expose the role only in the `request.jwt.claims` JSON,
-- which made every admin plan change (and revoke) raise "Not allowed to change
-- plan." This version checks both, and only blocks end-user roles.

alter table public.profiles
  add column if not exists plan text not null default 'trial'
    check (plan in ('trial', 'full'));
alter table public.profiles
  add column if not exists plan_updated_at timestamptz;
alter table public.profiles
  add column if not exists plan_updated_by uuid references auth.users (id);

create or replace function public.prevent_self_plan_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  jwt_role text;
begin
  if new.plan is distinct from old.plan then
    jwt_role := coalesce(
      nullif(current_setting('request.jwt.claim.role', true), ''),
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'),
      ''
    );

    -- Service-role requests and direct SQL (no end-user JWT) may change plans.
    -- Regular signed-in users and anonymous requests may not.
    if jwt_role in ('authenticated', 'anon') then
      raise exception 'Not allowed to change plan.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_prevent_plan_escalation on public.profiles;
create trigger profiles_prevent_plan_escalation
before update on public.profiles
for each row execute function public.prevent_self_plan_escalation();
