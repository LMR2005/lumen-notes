-- Persist one-page short notes as PNG images.
--
-- Run this in the Supabase Dashboard SQL Editor if it was not applied through
-- the CLI. The images live in a private bucket under <user_id>/... so the
-- existing storage ownership pattern still applies.

alter table public.short_notes
  add column if not exists image_path text,
  add column if not exists image_name text,
  add column if not exists image_bytes integer
    check (image_bytes is null or image_bytes >= 0),
  add column if not exists image_generated_at timestamptz;

comment on column public.short_notes.image_path is
  'Storage path of the saved A4 PNG short note (<user_id>/short-notes/<note_id>.png).';
comment on column public.short_notes.image_generated_at is
  'When the saved short note image was last rendered.';

create table if not exists public.combined_short_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  module_id uuid not null references public.modules (id) on delete cascade,
  title text not null check (length(btrim(title)) > 0),
  note_ids uuid[] not null default '{}',
  lectures jsonb not null default '[]'::jsonb
    check (jsonb_typeof(lectures) = 'array'),
  overview jsonb not null default '[]'::jsonb
    check (jsonb_typeof(overview) = 'array'),
  key_points jsonb not null default '[]'::jsonb
    check (jsonb_typeof(key_points) = 'array'),
  at_a_glance jsonb not null default '[]'::jsonb
    check (jsonb_typeof(at_a_glance) = 'array'),
  terms jsonb not null default '[]'::jsonb
    check (jsonb_typeof(terms) = 'array'),
  image_path text not null,
  image_name text not null,
  image_bytes integer not null check (image_bytes > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists combined_short_notes_user_module_idx
  on public.combined_short_notes (user_id, module_id, created_at desc);

drop trigger if exists combined_short_notes_set_updated_at on public.combined_short_notes;
create trigger combined_short_notes_set_updated_at
before update on public.combined_short_notes
for each row execute function public.set_updated_at();

create or replace function public.owns_combined_short_note(p_id uuid)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1 from public.combined_short_notes
    where id = p_id and user_id = (select auth.uid())
  );
$$;

alter table public.combined_short_notes enable row level security;

drop policy if exists "combined_short_notes_manage_own" on public.combined_short_notes;
create policy "combined_short_notes_manage_own"
on public.combined_short_notes for all to authenticated
using (
  user_id = (select auth.uid())
  and public.owns_module(module_id)
)
with check (
  user_id = (select auth.uid())
  and public.owns_module(module_id)
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'short-note-images',
  'short-note-images',
  false,
  10485760,
  array['image/png']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "short_note_images_storage_own" on storage.objects;
create policy "short_note_images_storage_own"
on storage.objects for all to authenticated
using (
  bucket_id = 'short-note-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'short-note-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
