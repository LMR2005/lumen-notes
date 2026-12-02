import Link from "next/link";
import { BookOpen } from "lucide-react";

type LogoProps = {
  compact?: boolean;
  href?: string;
};

export function Logo({ compact = false, href = "/modules" }: LogoProps) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-forest/15"
      aria-label="Lumen home"
    >
      <span className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-forest text-surface shadow-[0_2px_8px_rgba(21,56,46,0.22)]">
        <BookOpen className="size-[19px]" strokeWidth={1.9} />
        <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-highlighter ring-2 ring-paper" />
      </span>
      {!compact && (
        <span className="leading-none">
          <span className="block font-serif text-[22px] font-semibold tracking-tight text-ink">
            Lumen
          </span>
          <span className="mt-1 block text-[10px] font-medium uppercase tracking-[0.16em] text-ink-faint">
            Grounded notes
          </span>
        </span>
      )}
    </Link>
  );
}
