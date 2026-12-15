# Lumen database (Supabase)

The initial schema lives in [`migrations/20261202090000_init_lumen.sql`](./migrations/20261202090000_init_lumen.sql).

## Tables

| Table | Purpose |
| --- | --- |
| `profiles` | One row per `auth.users` user; name, university, program, semester (1–8) |
| `modules` | A study module owned by a user, with its semester and accent colour |
| `refer_books` | Persistent reference books attached to a module |
| `notes` | Full detailed note for a lecture (plus its lecture input metadata) |
| `short_notes` | One-page short note image, one per note, plus its structured text |
| `combined_short_notes` | Saved combined short note images that span several notes in a module |
| `note_sections` | Ordered sections/blocks of the full note |
| `note_sources` | Books used by a full note |
| `short_note_sources` | Books used by a short note |
| `note_section_citations` | Page-level book citations for each full-note section |

All tables have Row Level Security enabled and are scoped to the signed-in user.

## Business rules enforced in the database

- `semester` only accepts **1 through 8** on profiles and modules.
- A note's `user_id` must own the module it belongs to (composite foreign key).
- Inserting a note is rejected if its module has **no reference books** — the
  mandatory-book rule from the UI.
- A user can only read/write rows they own, including nested rows such as
  citations and note sections.
- Uploaded books and slides are private storage objects stored under
  `<user_id>/…` and protected by storage policies.

## Apply to Supabase

### Option A — Supabase CLI (recommended)

```bash
npx supabase login
npx supabase init          # only once, in the project root
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

### Option B — SQL Editor

Open your Supabase project → **SQL Editor** → **New query**, paste the contents
of each file in [`migrations/`](./migrations) in filename order, and run it.
The storage bucket statements are idempotent.

## Large reference books

Textbooks often exceed the Supabase Free plan's **50 MB per-file** limit (and
the app's `reference-books` bucket is capped at **40 MB**). The add-book form
handles this without extra work:

- Any PDF is read in the browser with PDF.js, and the extracted text is stored
  as a small `.txt` object in the `reference-books` bucket
  (`<user_id>/<uuid>.txt`, recorded in `refer_books.text_path` / `text_chars`).
- The original PDF is uploaded too when it is **40 MB or smaller**. Larger
  PDFs are represented by their text only.
- Scanned PDFs (no selectable text layer) are rejected with a message asking
  for an OCR'd or chapter-split copy.
- EPUB files still need to be **40 MB or smaller**, since browsers cannot
  extract their text the same way.
- PDFs over **150 MB** are rejected in the browser; split them into chapters.

Page markers (`--- Page N ---`) are kept in the extracted text so citations
still map back to page numbers.

## Viewing and removing reference books

Each book row on a module links to `/modules/<moduleId>/books/<bookId>`. That
page shows the book's metadata, a signed download link for the original file
(or the extracted `.txt` when the PDF was too large to store), and the extracted
text Lumen reads for grounding.

The same page has a **Remove** action. `DELETE /api/books/<bookId>` verifies the
module owner, deletes the `refer_books` row (which cascades to that book's
citations and note sources), then removes the stored original and text objects.
Notes that were already generated keep their content.

## AI note generation (Gemini)

`POST /api/notes` turns a lecture summary and/or slide deck into a full note
that is grounded in the module's reference books.

- The route authenticates with the caller's Supabase session, verifies the
  module and selected books belong to that user, then downloads the stored
  book text.
- Book text is split on its page markers and the most relevant passages are
  selected for the lecture (a simple keyword/IDF ranking). Only those excerpts
  are sent to Gemini, which keeps requests fast and citations focused.
- Gemini returns structured JSON (title, subtitle, sections, blocks, and
  page-level citations). Citations are rejected unless the book id and page
  actually exist in the supplied excerpts.
- Blocks may also be visual: `chart` (bar or line, with labels, numeric values,
  and an optional unit) or `diagram` (2–6 steps for a process, cycle, or
  hierarchy). Visuals are capped at three per note, rendered as inline SVG, and
  use only numbers present in the lecture input or book excerpts — the model is
  told never to invent data.
- Slide decks are uploaded to the `lecture-slides` bucket first. Small PDF
  decks are sent to Gemini directly; large PDFs are read server-side as
  page-marked text. PPTX decks are unzipped server-side and their slide text
  plus speaker notes are extracted. Legacy `.ppt` files are rejected.
- Books without extracted text (EPUB-only, or PDFs added before text storage
  existed) are shown as unavailable on the generate screen.
- The full note, its sections, citations, and source books are stored in
  `notes`, `note_sections`, `note_section_citations`, and `note_sources`.
  If a write fails midway, the partial note is deleted.
- There is no fixed slide-page limit. Oversized lecture text (and large PDF
  slide decks that are read as page-marked text) is split into linked notes:
  two parts produce two full notes. They share `part_group_id` and carry
  `part_number` / `part_count` for previous/next navigation at the end of each
  note. A short note generated from any part uses all parts together and saves
  one PNG.

Apply `migrations/20261215100000_linked_note_parts.sql` before using linked
notes. The columns default to `1 of 1`, so existing notes are unaffected.

Each full note ends with two extra sections:

- **Worked examples from the lecture** — 1–3 questions taken from the slides or
  summary, each with a full worked answer (with steps for maths).
- **Practice questions — try these yourself** — 2–4 questions drawn from the
  reference books, each citing the book and page, with no answer or hint so the
  student solves them alone. Practice questions prefer calculations and
  derivations over definitions.

## Short note images

Short notes are stored as **PNG images**, not PDFs or editable documents.

- `POST /api/notes/<noteId>/short-note` asks Gemini for the brief (only if the
  note has no stored short note yet), renders an original A4 PNG, uploads it to
  the private `short-note-images` bucket at
  `<user_id>/short-notes/<noteId>.png`, and records the path on `short_notes`.
- `DELETE /api/notes/<noteId>/short-note` removes both the stored PNG and the
  `short_notes` row, so the user can delete a short note they no longer want.
- `POST /api/modules/<moduleId>/combined-short-note` combines 2–8 notes into one
  saved A4 PNG at `<user_id>/combined-short-notes/<id>.png` and stores the
  metadata (title, note ids, lectures, brief text) in `combined_short_notes`.
- `GET /api/modules/<moduleId>/combined-short-note` lists saved combined images;
  `DELETE /api/combined-short-notes/<id>` removes one.
- The reader and module page only show image previews with PNG download and
  delete actions. There is no Print / PDF / TXT export for short notes.

Apply [`migrations/20261204100000_stored_short_note_images.sql`](./migrations/20261204100000_stored_short_note_images.sql)
before using this feature. It adds the image columns, the
`combined_short_notes` table, RLS policies, and the `short-note-images` bucket.

## App environment variables

Add these to `.env.local` once the app is wired to Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
GEMINI_API_KEY=<your-gemini-api-key>
GEMINI_MODEL=gemini-3.5-flash-lite
```

`GEMINI_API_KEY` is read only by the server route — never prefix it with
`NEXT_PUBLIC_`. `GEMINI_MODEL` is optional and defaults to
`gemini-3.5-flash-lite`; set it to any `generateContent` model your key can
access. Full `gemini-3.5-flash` is much slower and can exceed the request
timeout, so the lite model is the default.

Keep the `service_role` key server-side only and never expose it with a
`NEXT_PUBLIC_` prefix.

## Sign-up metadata

The `handle_new_user` trigger creates the matching profile automatically. Send
profile fields when creating an account:

```ts
await supabase.auth.signUp({
  email,
  password,
  options: {
    emailRedirectTo: `${origin}/auth/confirm`,
    data: {
      full_name: "Amara Okafor",
      university: "Northfield University",
      semester: 5,
    },
  },
});
```

## Registration in the app

- `/register` calls `supabase.auth.signUp()` with the profile fields above.
- The `on_auth_user_created` trigger inserts the matching `public.profiles`
  row in the same transaction, so the profile is saved even before the email
  is confirmed.
- Confirmation links return to `/auth/confirm`, which accepts either a
  `token_hash` + `type` pair or a PKCE `code`. `/auth/callback` remains as an
  alias for links created before `/auth/confirm` existed.
- **Local development:** turn off **Authentication → Sign In / Providers →
  Email → Confirm email** in the Supabase dashboard to sign new users in
  immediately. With it on, the project's email quota (2 messages/hour on the
  built-in sender) applies.
- Verify saved profiles in the SQL Editor:

```sql
select id, full_name, university, semester, created_at
from public.profiles
order by created_at desc;
```

## Email confirmation on Vercel

The confirmation link must point at the deployed domain. If Supabase still has
`http://localhost:3000` as its Site URL, a confirmation email opened in
production will send the browser back to localhost and the link will appear
broken.

In **Supabase Dashboard → Authentication → URL Configuration**:

- **Site URL:** `https://<your-production-domain>` (for example
  `https://lumen-notes.vercel.app`)
- **Redirect URLs:** add every origin that can register:
  - `https://<your-production-domain>/auth/confirm`
  - `https://<your-production-domain>/auth/callback`
  - `https://<your-production-domain>/auth/recovery`
  - `http://localhost:3000/auth/confirm`
  - `http://localhost:3000/auth/callback`
  - `http://localhost:3000/auth/recovery`
  - For Vercel preview deployments, also add the exact preview origin plus
    `/auth/confirm`, `/auth/callback`, and `/auth/recovery`, or a scoped wildcard
    such as `https://*-<your-team>.vercel.app/**`.

Then open **Authentication → Emails → Confirm signup** and use the ready-made
template in [`email-templates/confirm-signup.html`](./email-templates/confirm-signup.html).
Set the subject to `Confirm your email for Lumen`. The important part of the
body is the confirmation button:

```html
<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email">Confirm your email address</a>
```

`{{ .RedirectTo }}` is the app's `emailRedirectTo` value
(`https://.../auth/confirm`). This token-hash flow works even when the email is
opened on a different device, whereas the default `{{ .ConfirmationURL }}` PKCE
flow needs the code-verifier cookie from the browser that signed up.

After changing the template or URL configuration, request a new confirmation
email. Existing links were generated with the old settings.

## Password reset

The **Forgot password?** link opens `/reset-password`, which calls
`supabase.auth.resetPasswordForEmail(email, { redirectTo: "<origin>/auth/recovery" })`.
The email link hits `/auth/recovery`; that route verifies the `token_hash` and
sends the browser to `/reset-password`, where the user sets a new password.

Supabase must be configured for the email to arrive:

- **Authentication → URL Configuration → Redirect URLs** must include
  `https://<your-production-domain>/auth/recovery` and
  `http://localhost:3000/auth/recovery`.
- **Authentication → Emails → Reset password** should use the branded template
  in [`email-templates/recovery.html`](./email-templates/recovery.html) with the
  subject `Reset your Lumen password`.
- **Authentication → Emails → SMTP Settings** should use your own provider for
  production. The built-in sender is limited to a few messages per hour
  (2/hour on the free plan), so reset and confirmation emails can silently stop
  arriving once that quota is hit.

## Plans and admin access

Admins manage access at `/admin` (the email must be listed in `ADMIN_EMAILS`,
and `SUPABASE_SERVICE_ROLE_KEY` must be set). Each row has two actions:

- **Grant full** sets `profiles.plan = 'full'`.
- **Revoke** sets it back to `'trial'`. This does not delete any modules, books,
  or notes; it only re-applies the trial limits.

Apply both migrations before using these controls:

1. `migrations/20261210100000_profile_plans.sql` — adds the plan columns,
   trial-limit triggers, and the plan-change guard.
2. `migrations/20261213120000_fix_plan_change_guard.sql` — lets the service
   role change plans. The original guard read only
   `request.jwt.claim.role`, which some projects leave empty, so every grant or
   revoke raised `Not allowed to change plan.`

The guard still blocks signed-in users from changing their own plan.

## Test user (manual seed)

Use [`seed/create-test-user.sql`](./seed/create-test-user.sql) in the SQL Editor
to create a pre-confirmed test account without sending any email. It also
deletes and recreates the account on each run, so it always starts with no
modules, books, or notes.

| Field | Value |
| --- | --- |
| Email | `qastudy@euploading.com` |
| Password | `Lumen-QA-2026!` |
| Profile | QA Student · Test University · Computer Science · Semester 5 |

The final `select` in the script prints the auth user, its confirmed status,
the generated profile, and the module/book/note counts (all `0`).

## Storage layout

| Bucket | Path | Used for |
| --- | --- | --- |
| `reference-books` | `<user_id>/<file>` | Book PDFs / EPUBs |
| `lecture-slides` | `<user_id>/<file>` | Lecture PDFs / PPTs |
| `short-note-images` | `<user_id>/short-notes/`, `<user_id>/combined-short-notes/` | Saved PNG short notes |

All buckets are private. Use signed URLs when displaying or downloading files.
