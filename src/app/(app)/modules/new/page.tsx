import { Breadcrumbs } from "@/components/breadcrumbs";
import { NewModuleForm } from "@/components/new-module-form";

export default function NewModulePage() {
  return (
    <div className="animate-rise">
      <Breadcrumbs
        items={[{ label: "Modules", href: "/modules" }, { label: "New module" }]}
      />

      <header className="mt-5">
        <p className="eyebrow">New study module</p>
        <h1 className="mt-2.5 font-serif text-[34px] font-semibold leading-tight tracking-tight text-ink sm:text-[40px]">
          Create a module
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-ink-soft">
          A module keeps a course&apos;s reference books, daily lecture inputs,
          and generated notes together for the whole semester.
        </p>
      </header>

      <NewModuleForm />
    </div>
  );
}
