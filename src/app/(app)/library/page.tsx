import Link from "next/link";
import { Plus } from "lucide-react";
import { LibraryList } from "@/components/library-list";
import { getModules, getNotes, requireUser } from "@/lib/supabase/queries";

export const instant = false;

export default async function LibraryPage() {
  const user = await requireUser();
  const [modules, notes] = await Promise.all([
    getModules(user.id),
    getNotes(user.id),
  ]);

  return (
    <div className="animate-rise">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Your study archive</p>
          <h1 className="mt-2.5 font-serif text-[34px] font-semibold leading-tight tracking-tight text-ink sm:text-[40px]">
            Note library
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-ink-soft">
            Every short note and full note you&apos;ve generated, in one place.
            Search by topic or jump back into a module.
          </p>
        </div>
        <Link href="/modules" className="btn-secondary shrink-0">
          <Plus className="size-4" />
          Generate a note
        </Link>
      </header>

      <LibraryList modules={modules} notes={notes} />
    </div>
  );
}
