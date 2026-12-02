import { notFound } from "next/navigation";
import { BookForm } from "@/components/book-form";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { getModule, requireUser } from "@/lib/supabase/queries";

export const instant = false;

export default async function NewBookPage({
  params,
}: {
  params: Promise<{ moduleId: string }>;
}) {
  const { moduleId } = await params;
  const user = await requireUser();
  const activeModule = await getModule(user.id, moduleId);

  if (!activeModule) notFound();

  return (
    <div className="animate-rise">
      <Breadcrumbs
        items={[
          { label: "Modules", href: "/modules" },
          { label: activeModule.title, href: `/modules/${activeModule.id}` },
          { label: "Add book" },
        ]}
      />

      <header className="mt-5">
        <p className="eyebrow">{activeModule.code} · Reference book</p>
        <h1 className="mt-2.5 font-serif text-[34px] font-semibold leading-tight tracking-tight text-ink sm:text-[40px]">
          Add a reference book
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-ink-soft">
          This book becomes a permanent source for {activeModule.title}. Every
          note from this module can draw on it.
        </p>
      </header>

      <BookForm module={activeModule} />
    </div>
  );
}
