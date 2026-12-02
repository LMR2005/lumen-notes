import { BookOpen, Check } from "lucide-react";

const heroPoints = ["One-page short note", "Full detailed note", "Book-grounded output"];

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-[1.08fr_1fr]">
      <section className="login-hero relative hidden overflow-hidden px-10 py-9 text-white lg:flex lg:flex-col xl:px-14 xl:py-11">
        <div className="relative z-10 flex items-center gap-3">
          <span className="relative flex size-10 items-center justify-center rounded-xl border border-white/15 bg-white/10">
            <BookOpen className="size-[19px] text-white" strokeWidth={1.9} />
            <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-highlighter ring-2 ring-[#15382e]" />
          </span>
          <span>
            <span className="block font-serif text-[22px] font-semibold tracking-tight">
              Lumen
            </span>
            <span className="block text-[10px] uppercase tracking-[0.18em] text-white/50">
              Grounded notes
            </span>
          </span>
        </div>

        <div className="relative z-10 mt-14 max-w-[520px] xl:mt-20">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[11px] font-medium text-white/75">
            <span className="size-1.5 rounded-full bg-highlighter" />
            Study smarter, not harder
          </span>
          <h1 className="mt-6 font-serif text-[44px] font-semibold leading-[1.06] tracking-tight xl:text-[56px]">
            Notes that{" "}
            <span className="relative whitespace-nowrap italic text-highlighter">
              remember
              <svg
                className="absolute -bottom-1 left-0 h-2 w-full text-highlighter/50"
                viewBox="0 0 120 8"
                fill="none"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M1 6C22 2 64 1 119 4"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </span>{" "}
            what you read.
          </h1>
          <p className="mt-6 max-w-[440px] text-[15px] leading-7 text-white/65">
            Turn each lecture into a focused one-page brief and a full study
            note — every claim grounded in your module&apos;s reference books.
          </p>

          <div className="relative mt-10 max-w-[430px] xl:mt-12">
            <div className="absolute -inset-4 rounded-[26px] border border-white/10" />
            <div className="relative rotate-[-1.4deg] rounded-2xl bg-surface p-5 text-ink shadow-[0_30px_70px_-30px_rgba(0,0,0,0.65)]">
              <div className="flex items-center justify-between gap-3">
                <span className="rounded-full bg-forest-soft px-2.5 py-1 text-[10px] font-semibold tracking-[0.08em] text-forest">
                  PHIL 214
                </span>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-ink-faint">
                  <span className="size-1.5 rounded-full bg-highlighter-strong" />
                  Short note · 1 page
                </span>
              </div>
              <h2 className="mt-4 font-serif text-[22px] font-semibold leading-tight tracking-tight">
                AI and Moral Responsibility
              </h2>
              <p className="mt-2.5 font-note text-[12.5px] leading-[1.65] text-ink-soft">
                Responsibility does not disappear when a system acts
                autonomously — it spreads.{" "}
                <mark>Responsibility gaps</mark> open when no person has the
                knowledge and control to be fairly blamed.
              </p>
              <div className="mt-3.5 space-y-1.5">
                {[
                  "Meaningful human control needs traceability and real authority.",
                  "Accountability by design names an owner before deployment.",
                ].map((line) => (
                  <div key={line} className="flex gap-2">
                    <span className="mt-1.5 size-1 shrink-0 rounded-full bg-forest" />
                    <p className="font-note text-[12px] leading-[1.55] text-ink-soft">
                      {line}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                <div className="flex -space-x-1.5">
                  {["Q", "V", "G"].map((letter, index) => (
                    <span
                      key={letter}
                      className={`flex size-6 items-center justify-center rounded-full border-2 border-surface text-[9px] font-semibold ${
                        index === 0
                          ? "bg-forest-soft text-forest"
                          : index === 1
                            ? "bg-clay-soft text-clay"
                            : "bg-plum-soft text-plum"
                      }`}
                    >
                      {letter}
                    </span>
                  ))}
                </div>
                <span className="text-[10px] text-ink-faint">
                  Grounded in 3 reference books
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-10 text-[11px] text-white/55">
          {heroPoints.map((point) => (
            <span key={point} className="inline-flex items-center gap-1.5">
              <Check className="size-3 text-highlighter" />
              {point}
            </span>
          ))}
        </div>

        <div
          className="pointer-events-none absolute -right-28 top-24 size-80 rounded-full border border-white/10"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-10 top-44 size-52 rounded-full border border-white/[0.07]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/3 size-72 rounded-full bg-white/[0.03] blur-2xl"
          aria-hidden="true"
        />
      </section>

      <section className="flex min-h-screen flex-col bg-surface">
        <div className="flex items-center justify-between px-6 py-5 lg:hidden">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-forest text-white">
              <BookOpen className="size-4" />
            </span>
            <span className="font-serif text-xl font-semibold">Lumen</span>
          </div>
          <span className="chip">Book-grounded notes</span>
        </div>

        <div className="flex flex-1 items-center justify-center px-6 py-10 sm:px-10">
          <div className="w-full max-w-[400px] animate-rise">{children}</div>
        </div>

        <div className="flex items-center justify-center gap-2 px-6 py-6 text-[11px] text-ink-faint">
          <span>Lumen</span>
          <span className="size-1 rounded-full bg-line-strong" />
          <span>Built for university study</span>
        </div>
      </section>
    </div>
  );
}
