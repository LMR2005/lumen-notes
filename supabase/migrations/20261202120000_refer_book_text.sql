-- Store extracted book text for large PDFs that exceed the 50 MB Supabase
-- Free-plan upload limit. The text lives in the same private bucket as a
-- small `.txt` object; the original PDF is optional.
--
-- Run this in Supabase Dashboard → SQL Editor if it was not applied through
-- the CLI.

alter table public.refer_books
  add column if not exists text_path text,
  add column if not exists text_chars integer
    check (text_chars is null or text_chars >= 0);

update storage.buckets
set allowed_mime_types = array[
  'application/pdf',
  'application/epub+zip',
  'text/plain'
]
where id = 'reference-books';

comment on column public.refer_books.text_path is
  'Storage path of the extracted plain-text book content (<user_id>/<uuid>.txt).';
comment on column public.refer_books.text_chars is
  'Number of characters in the extracted text.';
