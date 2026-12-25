-- Link the full notes generated from one oversized lecture.
-- A split lecture produces 2 or more rows that share part_group_id, with
-- part_number / part_count used for end-of-note navigation. Older notes keep
-- the defaults (1 of 1) and are unaffected.

alter table public.notes
  add column if not exists part_group_id uuid,
  add column if not exists part_number integer not null default 1,
  add column if not exists part_count integer not null default 1;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'notes_part_number_check'
      and conrelid = 'public.notes'::regclass
  ) then
    alter table public.notes
      add constraint notes_part_number_check
      check (part_number >= 1 and part_number <= part_count);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'notes_part_count_check'
      and conrelid = 'public.notes'::regclass
  ) then
    alter table public.notes
      add constraint notes_part_count_check
      check (part_count >= 1);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'notes_part_group_consistency_check'
      and conrelid = 'public.notes'::regclass
  ) then
    alter table public.notes
      add constraint notes_part_group_consistency_check
      check (part_group_id is not null or part_count = 1);
  end if;
end $$;

create index if not exists notes_part_group_idx
  on public.notes (user_id, module_id, part_group_id, part_number);

comment on column public.notes.part_group_id is
  'Shared id for full notes generated from one split lecture.';
comment on column public.notes.part_number is
  '1-based position of this note within its linked part group.';
comment on column public.notes.part_count is
  'Total number of linked notes generated from the lecture.';
