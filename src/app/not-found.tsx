import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-6 py-12">
      <div className="w-full max-w-md text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-forest text-white shadow-lg shadow-forest/20">
          <BookOpen className="size-5" />
        </span>
        <p className="eyebrow mt-6">404 · Not in the syllabus</p>
        <h1 className="mt-3 font-serif text-4xl font-semibold leading-tight tracking-tight text-ink">
          This page isn&apos;t in your notes.
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-[13px] leading-6 text-ink-soft">
          The page may have moved, or the module or note you&apos;re looking for
          doesn&apos;t exist.
        </p>
        <Link href="/modules" className="btn-primary mt-6">
          <ArrowLeft className="size-4" />
          Back to modules
        </Link>
      </div>
    </main>
  );
}
