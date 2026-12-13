"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  LoaderCircle,
  Plus,
  Sparkles,
} from "lucide-react";
import { accentStyles } from "@/lib/accents";
import { createClient } from "@/lib/supabase/client";
import type { AccentName } from "@/lib/data";

const accentOptions: { value: AccentName; label: string }[] = [
  { value: "forest", label: "Forest" },
  { value: "ocean", label: "Ocean" },
  { value: "clay", label: "Clay" },
  { value: "plum", label: "Plum" },
];

const steps = [
  "Add at least one reference book",
  "Add a day's lecture input",
  "Generate & download your notes",
];

const semesters = Array.from({ length: 8 }, (_, index) => index + 1);

export function NewModuleForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [semester, setSemester] = useState("5");
  const [description, setDescription] = useState("");
  const [accent, setAccent] = useState<AccentName>("forest");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const styles = accentStyles[accent];
  const canCreate = title.trim().length > 0 && code.trim().length > 0 && !saving;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate) return;

    setSaving(true);
    setError(null);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/");
      return;
    }

    // Trial plan limit (also enforced in DB when migration is applied).
    const { data: profile } = await supabase
      .from("profiles")
      .select("plan")
      .eq("id", user.id)
      .maybeSingle();
    const plan = profile?.plan === "full" ? "full" : "trial";
    if (plan !== "full") {
      const { count } = await supabase
        .from("modules")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id);
      if ((count ?? 0) >= 1) {
        setError(
          "Trial limit reached: you can create only 1 module. Contact the administrator to upgrade your plan: +94 71 173 5584"
        );
        setSaving(false);
        return;
      }
    }

    const { data, error: insertError } = await supabase
      .from("modules")
      .insert({
        user_id: user.id,
        title: title.trim(),
        code: code.trim(),
        description: description.trim(),
        semester: Number(semester),
        accent,
      })
      .select("id")
      .single();

    if (insertError) {
      setError(
        insertError.code === "23505"
          ? "You already have a module with this code in that semester."
          : insertError.message
      );
      setSaving(false);
      return;
    }

    router.push(`/modules/${data.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="mt-7 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="card overflow-hidden">
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <p className="eyebrow">Module details</p>
            <h2 className="mt-1 font-serif text-xl font-semibold tracking-tight text-ink">
              Set up your module
            </h2>
          </div>

          <fieldset disabled={saving} className="space-y-5 px-5 py-5 sm:px-6">
            <div>
              <label htmlFor="module-title" className="label">
                Module name <span className="text-clay">*</span>
              </label>
              <input
                id="module-title"
                required
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="field"
                placeholder="e.g. Ethics & Technology"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="module-code" className="label">
                  Course code <span className="text-clay">*</span>
                </label>
                <input
                  id="module-code"
                  required
                  value={code}
                  onChange={(event) => setCode(event.target.value.toUpperCase())}
                  className="field uppercase"
                  placeholder="PHIL 214"
                  maxLength={12}
                />
              </div>
              <div>
                <label htmlFor="module-semester" className="label">
                  Semester
                </label>
                <select
                  id="module-semester"
                  value={semester}
                  onChange={(event) => setSemester(event.target.value)}
                  className="field appearance-none bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%238b938b%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-[length:12px] bg-[right_14px_center] bg-no-repeat pr-9"
                >
                  {semesters.map((value) => (
                    <option key={value} value={value}>
                      Semester {value}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="module-description" className="label">
                Short description{" "}
                <span className="font-normal text-ink-faint">(optional)</span>
              </label>
              <textarea
                id="module-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                className="field resize-none leading-6"
                placeholder="What does this module cover?"
              />
            </div>

            <div>
              <span className="label">Module colour</span>
              <div className="flex flex-wrap gap-2">
                {accentOptions.map((option) => {
                  const optionStyles = accentStyles[option.value];
                  const selected = accent === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setAccent(option.value)}
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                        selected
                          ? "border-ink/20 bg-surface-2 text-ink"
                          : "border-line bg-surface text-ink-soft hover:bg-surface-2"
                      }`}
                      aria-pressed={selected}
                    >
                      <span className={`size-2.5 rounded-full ${optionStyles.dot}`} />
                      {option.label}
                      {selected && <Check className="size-3" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </fieldset>

          {error && (
            <div
              role="alert"
              className="mx-5 mb-4 flex items-start gap-2 rounded-xl border border-clay/20 bg-clay-soft/60 px-3.5 py-3 sm:mx-6"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-clay" />
              <p className="text-[12px] leading-5 text-clay">{error}</p>
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-line bg-surface-2/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <Link href="/modules" className="btn-ghost justify-center">
              <ArrowLeft className="size-4" />
              Cancel
            </Link>
            <button type="submit" disabled={!canCreate} className="btn-primary">
              {saving ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" />
                  Creating module…
                </>
              ) : (
                <>
                  <Plus className="size-4" />
                  Create module
                </>
              )}
            </button>
          </div>
        </section>

        <aside className="space-y-4">
          <section className="card overflow-hidden">
            <div className="border-b border-line px-4 py-3">
              <p className="eyebrow">Preview</p>
            </div>
            <div className="p-4">
              <div className="rounded-xl border border-line bg-surface-2/40 p-4">
                <div className="flex items-start justify-between">
                  <span className="inline-flex items-center gap-2">
                    <span className={`h-4 w-1 rounded-full ${styles.bar}`} />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
                      {code || "COURSE 101"}
                    </span>
                  </span>
                  <span className="text-[10px] text-ink-faint">Semester {semester}</span>
                </div>
                <h3 className="mt-3 font-serif text-lg font-semibold leading-snug text-ink">
                  {title || "Your module name"}
                </h3>
                <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-ink-soft">
                  {description ||
                    "A short description will help you recognise the module at a glance."}
                </p>
                <div className="mt-4 flex items-center gap-3 border-t border-line pt-3 text-[10px] text-ink-faint">
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="size-3" /> 0 books
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="size-3" /> 0 notes
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-forest/10 bg-forest-soft/60 p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-forest/70">
              What happens next
            </p>
            <ol className="mt-3 space-y-3">
              {steps.map((step, index) => (
                <li key={step} className="flex gap-2.5">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-surface text-[10px] font-semibold text-forest shadow-sm">
                    {index + 1}
                  </span>
                  <span className="pt-0.5 text-[11.5px] leading-4 text-forest-deep">
                    {step}
                  </span>
                </li>
              ))}
            </ol>
            <p className="mt-3 flex items-center gap-1 border-t border-forest/10 pt-2.5 text-[10.5px] text-forest/70">
              Reference books are mandatory
              <ArrowRight className="size-3" />
            </p>
          </section>
        </aside>
      </div>
    </form>
  );
}
