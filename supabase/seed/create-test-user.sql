-- Lumen — manual test user
--
-- Run this once in Supabase Dashboard → SQL Editor for the Lumen project.
-- It creates a pre-confirmed email/password user with an empty profile and
-- no modules, books, or notes. The on_auth_user_created trigger creates the
-- matching public.profiles row automatically.
--
-- Re-running the script deletes and recreates this test account (cascading
-- through its data), so it is safe to use while testing.
--
-- Credentials created:
--   email:    qastudy@euploading.com
--   password: Lumen-QA-2026!
--   profile:  QA Student · Test University · Computer Science · Semester 5

do $$
declare
  test_id uuid := 'b77c4903-8e52-4e12-9ce4-86eb2aec49ee';
  test_email text := 'qastudy@euploading.com';
  test_password text := 'Lumen-QA-2026!';
begin
  delete from auth.users where email = test_email;

  insert into auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at
  )
  values (
    '00000000-0000-0000-0000-000000000000',
    test_id,
    'authenticated',
    'authenticated',
    test_email,
    extensions.crypt(test_password, extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object(
      'full_name', 'QA Student',
      'university', 'Test University',
      'semester', 5
    ),
    now(),
    now()
  );

  insert into auth.identities (
    id,
    provider_id,
    user_id,
    identity_data,
    provider,
    last_sign_in_at,
    created_at,
    updated_at
  )
  values (
    gen_random_uuid(),
    test_id::text,
    test_id,
    jsonb_build_object(
      'sub', test_id::text,
      'email', test_email,
      'email_verified', true,
      'phone_verified', false
    ),
    'email',
    now(),
    now(),
    now()
  );

  update public.profiles
  set
    full_name = 'QA Student',
    university = 'Test University',
    program = 'Computer Science',
    semester = 5
  where id = test_id;
end
$$;

select
  u.id,
  u.email,
  u.email_confirmed_at is not null as email_confirmed,
  p.full_name,
  p.university,
  p.program,
  p.semester,
  (select count(*) from public.modules m where m.user_id = u.id) as modules,
  (select count(*) from public.refer_books b
     join public.modules m on m.id = b.module_id
    where m.user_id = u.id) as books,
  (select count(*) from public.notes n where n.user_id = u.id) as notes
from auth.users u
left join public.profiles p on p.id = u.id
where u.email = 'qastudy@euploading.com';
