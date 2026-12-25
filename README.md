# Lumen Notes

Lumen Notes is a study-notes web application that turns lectures into structured, book-grounded study material. Upload your module reference books, add a lecture summary or slide deck, and Lumen generates a detailed note with citations back to your sources, plus a one-page short-note image you can review and download.

## What it does

- **Module-based organization** — group notes by study module and semester.
- **Reference-book grounding** — attach PDFs/EPUBs to a module and generate notes grounded in those books, with page-level citations.
- **AI note generation** — create full lecture notes from a summary and/or slide deck using Gemini.
- **Short notes** — generate a one-page PNG short note for a lecture, or combine short notes across a module.
- **Practice material** — generated notes include worked examples and practice questions drawn from your references.
- **Auth & profiles** — user accounts with Supabase Auth, profiles, and an admin view for plan management.

## Tech stack

- **Framework:** [Next.js](https://nextjs.org/) 16 (App Router) + [React](https://react.dev/) 19
- **Language:** [TypeScript](https://www.typescriptlang.org/)
- **Styling:** [Tailwind CSS](https://tailwindcss.com/) v4
- **Backend / Auth / Database / Storage:** [Supabase](https://supabase.com/) (`@supabase/supabase-js`, `@supabase/ssr`)
- **AI:** [Google Gemini API](https://ai.google.dev/) (server-side note generation)
- **Document handling:** [PDF.js](https://mozilla.github.io/pdf.js/) (`pdfjs-dist`), [fflate](https://github.com/101arrowz/fflate)
- **Icons:** [Lucide React](https://lucide.dev/)

## Prerequisites

- [Node.js](https://nodejs.org/) (LTS recommended)
- npm (comes with Node.js)
- A [Supabase](https://supabase.com/) project
- A [Gemini API key](https://aistudio.google.com/apikey)

## Setup

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd lumen-notes
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create your local environment file from the example:

```bash
cp .env.example .env.local
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Then open `.env.local` and fill in the values:

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Your Supabase project URL (`https://<project-ref>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Your Supabase anon/publishable key. |
| `GEMINI_API_KEY` | Yes | Gemini API key used server-side for note generation. **Do not** prefix with `NEXT_PUBLIC_`. |
| `GEMINI_MODEL` | No | Gemini model to use (defaults to `gemini-3.5-flash-lite`). |
| `ADMIN_EMAILS` | No | Comma-separated emails allowed to access the admin page. |
| `SUPABASE_SERVICE_ROLE_KEY` | For admin features | Supabase service role key (server-only). Required for admin plan grant/revoke actions. **Never expose this publicly.** |

You can find the Supabase URL and keys in your Supabase dashboard under **Project Settings -> API**.

### 4. Set up the Supabase database

Apply the SQL migrations in [`supabase/migrations/`](./supabase/migrations) to your Supabase project (in filename order). You can do this with the Supabase CLI:

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

Or paste and run each migration file in the Supabase **SQL Editor**.

For full database details (tables, storage buckets, auth/email configuration, plans/admin, and seed data), see [`supabase/README.md`](./supabase/README.md).

### 5. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available scripts

```bash
npm run dev    # Start the development server
npm run build  # Create a production build
npm run start  # Start the production server
npm run lint   # Run ESLint
```

## Project notes

- The `.env.local` file contains secrets and is ignored by Git (see [`.gitignore`](./.gitignore)). Use [`.env.example`](./.env.example) as the template.
- Supabase storage buckets used by the app (`reference-books`, `lecture-slides`, `short-note-images`) are private; the app uses signed URLs for access.
- For Supabase auth configuration (email confirmation, password reset, redirect URLs), see [`supabase/README.md`](./supabase/README.md).
