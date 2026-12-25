-- Add simple plan field for trial/full access control.
-- trial = limited access (default for all new users)
-- full  = upgraded access granted by admin

alter table public.profiles
  add column if not exists plan text not null default 'trial'
    check (plan in ('trial', 'full'));

alter table public.profiles
  add column if not exists plan_updated_at timestamptz;
alter table public.profiles
  add column if not exists plan_updated_by uuid references auth.users (id);

create or replace function public.is_full_plan(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = p_user_id and plan = 'full'
  );
$$;

-- 1 module per trial user
create or replace function public.enforce_trial_module_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  if public.is_full_plan(new.user_id) then
    return new;
  end if;
  select count(*) into n from public.modules where user_id = new.user_id;
  if n >= 1 then
    raise exception 'Trial limit reached: you can create only 1 module. Contact the administrator to upgrade your plan: +94 71 173 5584'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists modules_trial_limit on public.modules;
create trigger modules_trial_limit
before insert on public.modules
for each row execute function public.enforce_trial_module_limit();

-- 1 reference book per module for trial users
create or replace function public.enforce_trial_book_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_id uuid;
  n integer;
begin
  select user_id into owner_id from public.modules where id = new.module_id;
  if owner_id is null then return new; end if;
  if public.is_full_plan(owner_id) then return new; end if;
  select count(*) into n from public.refer_books where module_id = new.module_id;
  if n >= 1 then
    raise exception 'Trial limit reached: you can add only 1 reference book for this module. Contact the administrator to upgrade your plan: +94 71 173 5584'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists refer_books_trial_limit on public.refer_books;
create trigger refer_books_trial_limit
before insert on public.refer_books
for each row execute function public.enforce_trial_book_limit();

-- 1 note per trial user
create or replace function public.enforce_trial_note_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  if public.is_full_plan(new.user_id) then
    return new;
  end if;
  select count(*) into n from public.notes where user_id = new.user_id;
  if n >= 1 then
    raise exception 'Trial limit reached: you can generate only 1 full note. Contact the administrator to upgrade your plan: +94 71 173 5584'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists notes_trial_limit on public.notes;
create trigger notes_trial_limit
before insert on public.notes
for each row execute function public.enforce_trial_note_limit();

-- 1 short note (image) per trial user
create or replace function public.enforce_trial_short_note_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_id uuid;
  n integer;
begin
  select user_id into owner_id from public.notes where id = new.note_id;
  if owner_id is null then return new; end if;
  if public.is_full_plan(owner_id) then return new; end if;
  select count(*) into n
  from public.short_notes sn
  join public.notes n2 on n2.id = sn.note_id
  where n2.user_id = owner_id;
  if n >= 1 then
    raise exception 'Trial limit reached: you can generate only 1 short note image. Contact the administrator to upgrade your plan: +94 71 173 5584'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists short_notes_trial_limit on public.short_notes;
create trigger short_notes_trial_limit
before insert on public.short_notes
for each row execute function public.enforce_trial_short_note_limit();

-- Prevent users from upgrading their own plan via normal client updates.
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
    jwt_role := coalesce(current_setting('request.jwt.claim.role', true), '');
    if jwt_role <> 'service_role' then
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
