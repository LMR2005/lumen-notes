import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookPlus, Lock } from "lucide-react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { GenerateForm } from "@/components/generate-form";
import { getBooks, getModule, requireUser } from "@/lib/supabase/queries";

export const instant = false;

export default async function GeneratePage({
  params,
}: {
  params: Promise<{ moduleId: string }>;
}) {
  const { moduleId } = await params;
  const user = await requireUser();
  const activeModule = await getModule(user.id, moduleId);

  if (!activeModule) notFound();

  const moduleBooks = await getBooks(moduleId);
  const hasBooks = moduleBooks.length > 0;
  const defaultDate = new Date().toISOString().slice(0, 10);

  return (
    <div className="animate-rise">
      <Breadcrumbs
        items={[
          { label: "Modules", href: "/modules" },
          { label: activeModule.title, href: `/modules/${activeModule.id}` },
          { label: "New note" },
        ]}
      />

      <header className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">
            {activeModule.code} · Daily input
          </p>
          <h1 className="mt-2.5 font-serif text-[34px] font-semibold leading-tight tracking-tight text-ink sm:text-[40px]">
            Create today&apos;s note
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-ink-soft">
            Give Lumen the lecture summary or slides, and it will write a full
            detailed note grounded in this module&apos;s reference books.
          </p>
        </div>
        <Link
          href={`/modules/${activeModule.id}`}
          className="btn-ghost shrink-0 self-start sm:self-auto"
        >
          <ArrowLeft className="size-4" />
          Back to module
        </Link>
      </header>

      {hasBooks ? (
        <GenerateForm
          module={activeModule}
          moduleBooks={moduleBooks}
          defaultDate={defaultDate}
        />
      ) : (
        <section className="card mt-7 overflow-hidden">
          <div className="border-b border-line bg-clay-soft/30 px-6 py-10 text-center sm:px-10 sm:py-14">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-surface text-clay shadow-sm">
              <Lock className="size-5" />
            </span>
            <h2 className="mt-4 font-serif text-2xl font-semibold tracking-tight text-ink">
              This module needs a reference book first
            </h2>
            <p className="mx-auto mt-2 max-w-md text-[13px] leading-6 text-ink-soft">
              Notes must be grounded in at least one book. Add the course
              textbook or a recommended reading, then come back to add today&apos;s
              lecture.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <Link
                href={`/modules/${activeModule.id}/books/new`}
                className="btn-primary"
              >
                <BookPlus className="size-4" />
                Add reference book
              </Link>
              <Link href={`/modules/${activeModule.id}`} className="btn-secondary">
                Back to module
              </Link>
            </div>
          </div>
          <div className="flex items-start gap-2.5 px-6 py-4">
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-highlighter-strong" />
            <p className="text-[11px] leading-5 text-ink-faint">
              Reference books are persistent: once added, they stay available
              for every note generated in this module.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
