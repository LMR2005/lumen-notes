-- Lumen — initial database schema
--
-- Covers the v1 data model:
--   auth.users -> profiles
--   profiles -> modules (semester 1-8)
--   modules -> refer_books (mandatory for note generation)
--   modules -> notes -> short_notes + note_sections
--   notes / short_notes / note_sections -> refer_books (citations)
--
-- Apply with the Supabase CLI (`supabase db push`) or paste this file into the
-- Supabase SQL Editor.

-- ---------------------------------------------------------------------------
-- Extensions and shared helpers
-- ---------------------------------------------------------------------------

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles (one row per Supabase Auth user)
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  university text,
  program text,
  semester smallint not null default 1 check (semester between 1 and 8),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Create a profile automatically after sign-up. Semester and name can be sent
-- in the sign-up metadata: { data: { full_name, university, semester } }.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, university, semester)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    new.raw_user_meta_data ->> 'university',
    case
      when new.raw_user_meta_data ->> 'semester' ~ '^[1-8]$'
        then (new.raw_user_meta_data ->> 'semester')::smallint
      else 1
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Backfill profiles for users that already existed before this migration.
insert into public.profiles (id, full_name, semester)
select
  id,
  coalesce(
    nullif(raw_user_meta_data ->> 'full_name', ''),
    split_part(coalesce(email, ''), '@', 1)
  ),
  1
from auth.users
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Modules
-- ---------------------------------------------------------------------------

create table public.modules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  code text not null check (length(btrim(code)) > 0),
  title text not null check (length(btrim(title)) > 0),
  description text not null default '',
  semester smallint not null default 1 check (semester between 1 and 8),
  accent text not null default 'forest'
    check (accent in ('forest', 'ocean', 'clay', 'plum')),
  next_session text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint modules_user_code_semester_key unique (user_id, code, semester),
  -- Lets notes carry a composite FK so a note can never point at another
  -- user's module.
  constraint modules_id_user_id_key unique (id, user_id)
);

create index modules_user_id_idx on public.modules (user_id);
create index modules_user_semester_idx on public.modules (user_id, semester);

create trigger modules_set_updated_at
before update on public.modules
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Reference books (persistent per module; at least one is required to
-- generate notes)
-- ---------------------------------------------------------------------------

create table public.refer_books (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules (id) on delete cascade,
  title text not null check (length(btrim(title)) > 0),
  authors text not null default '',
  edition text,
  year smallint check (year is null or year between 1000 and 2100),
  pages integer check (pages is null or pages > 0),
  file_path text,
  file_name text,
  mime_type text,
  size_bytes bigint check (size_bytes is null or size_bytes >= 0),
  created_at timestamptz not null default now()
);

create index refer_books_module_id_idx on public.refer_books (module_id);

-- ---------------------------------------------------------------------------
-- Notes (full detailed note) + short notes
-- ---------------------------------------------------------------------------

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null,
  user_id uuid not null,
  title text not null check (length(btrim(title)) > 0),
  subtitle text not null default '',
  lecture_date date not null default current_date,
  read_minutes smallint not null default 5 check (read_minutes > 0),
  slides_path text,
  slides_name text,
  summary_provided boolean not null default false,
  input_summary text,
  status text not null default 'ready'
    check (status in ('draft', 'generating', 'ready', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notes_module_owner_fkey
    foreign key (module_id, user_id)
    references public.modules (id, user_id)
    on delete cascade
);

create index notes_module_id_created_at_idx
  on public.notes (module_id, created_at desc);
create index notes_user_id_idx on public.notes (user_id);

create trigger notes_set_updated_at
before update on public.notes
for each row execute function public.set_updated_at();

-- The product rule: never generate a note for a module that has no book.
create or replace function public.require_module_book()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.refer_books where module_id = new.module_id
  ) then
    raise exception
      'Add at least one reference book before generating notes for this module.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger notes_require_module_book
before insert on public.notes
for each row execute function public.require_module_book();

create table public.short_notes (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null unique references public.notes (id) on delete cascade,
  overview jsonb not null default '[]'::jsonb
    check (jsonb_typeof(overview) = 'array'),
  key_points jsonb not null default '[]'::jsonb
    check (jsonb_typeof(key_points) = 'array'),
  at_a_glance jsonb not null default '[]'::jsonb
    check (jsonb_typeof(at_a_glance) = 'array'),
  terms jsonb not null default '[]'::jsonb
    check (jsonb_typeof(terms) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger short_notes_set_updated_at
before update on public.short_notes
for each row execute function public.set_updated_at();

create table public.note_sections (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notes (id) on delete cascade,
  position smallint not null check (position >= 0),
  heading text not null check (length(btrim(heading)) > 0),
  blocks jsonb not null default '[]'::jsonb
    check (jsonb_typeof(blocks) = 'array'),
  created_at timestamptz not null default now(),
  constraint note_sections_note_position_key unique (note_id, position)
);

-- ---------------------------------------------------------------------------
-- Citations — notes, short notes and individual sections all point back to
-- the module's reference books.
-- ---------------------------------------------------------------------------

create table public.note_sources (
  note_id uuid not null references public.notes (id) on delete cascade,
  book_id uuid not null references public.refer_books (id) on delete cascade,
  pages text[] not null default '{}',
  primary key (note_id, book_id)
);

create table public.short_note_sources (
  short_note_id uuid not null references public.short_notes (id) on delete cascade,
  book_id uuid not null references public.refer_books (id) on delete cascade,
  pages text[] not null default '{}',
  primary key (short_note_id, book_id)
);

create table public.note_section_citations (
  section_id uuid not null references public.note_sections (id) on delete cascade,
  book_id uuid not null references public.refer_books (id) on delete cascade,
  page text not null,
  primary key (section_id, book_id, page)
);

-- ---------------------------------------------------------------------------
-- Ownership helpers used by RLS. These are security-invoker functions, so the
-- queries inside them still run under the caller's RLS policies.
-- ---------------------------------------------------------------------------

create or replace function public.owns_module(p_module_id uuid)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1 from public.modules
    where id = p_module_id and user_id = (select auth.uid())
  );
$$;

create or replace function public.owns_note(p_note_id uuid)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1 from public.notes
    where id = p_note_id and user_id = (select auth.uid())
  );
$$;

create or replace function public.owns_short_note(p_short_note_id uuid)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.short_notes sn
    join public.notes n on n.id = sn.note_id
    where sn.id = p_short_note_id and n.user_id = (select auth.uid())
  );
$$;

create or replace function public.owns_note_section(p_section_id uuid)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.note_sections ns
    join public.notes n on n.id = ns.note_id
    where ns.id = p_section_id and n.user_id = (select auth.uid())
  );
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.modules enable row level security;
alter table public.refer_books enable row level security;
alter table public.notes enable row level security;
alter table public.short_notes enable row level security;
alter table public.note_sections enable row level security;
alter table public.note_sources enable row level security;
alter table public.short_note_sources enable row level security;
alter table public.note_section_citations enable row level security;

create policy "profiles_select_own"
on public.profiles for select to authenticated
using (id = (select auth.uid()));

create policy "profiles_update_own"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "modules_manage_own"
on public.modules for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "refer_books_manage_own"
on public.refer_books for all to authenticated
using (public.owns_module(module_id))
with check (public.owns_module(module_id));

create policy "notes_manage_own"
on public.notes for all to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and public.owns_module(module_id)
);

create policy "short_notes_manage_own"
on public.short_notes for all to authenticated
using (public.owns_note(note_id))
with check (public.owns_note(note_id));

create policy "note_sections_manage_own"
on public.note_sections for all to authenticated
using (public.owns_note(note_id))
with check (public.owns_note(note_id));

create policy "note_sources_manage_own"
on public.note_sources for all to authenticated
using (public.owns_note(note_id))
with check (public.owns_note(note_id));

create policy "short_note_sources_manage_own"
on public.short_note_sources for all to authenticated
using (public.owns_short_note(short_note_id))
with check (public.owns_short_note(short_note_id));

create policy "note_section_citations_manage_own"
on public.note_section_citations for all to authenticated
using (public.owns_note_section(section_id))
with check (public.owns_note_section(section_id));

-- ---------------------------------------------------------------------------
-- Storage buckets for uploaded books and lecture slides
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'reference-books',
    'reference-books',
    false,
    41943040,
    array['application/pdf', 'application/epub+zip']
  ),
  (
    'lecture-slides',
    'lecture-slides',
    false,
    52428800,
    array[
      'application/pdf',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    ]
  )
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Files are stored under a folder named after the user id:
--   reference-books/<user_id>/<file>
--   lecture-slides/<user_id>/<file>

create policy "reference_books_storage_own"
on storage.objects for all to authenticated
using (
  bucket_id = 'reference-books'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'reference-books'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "lecture_slides_storage_own"
on storage.objects for all to authenticated
using (
  bucket_id = 'lecture-slides'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'lecture-slides'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
