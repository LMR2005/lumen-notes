import { accentStyles } from "@/lib/accents";
import type { AccentName } from "@/lib/data";

type BookCoverProps = {
  title: string;
  accent: AccentName;
  size?: "sm" | "md";
};

export function BookCover({ title, accent, size = "sm" }: BookCoverProps) {
  const styles = accentStyles[accent];
  const initial = title.replace(/^(the|a|an)\s+/i, "").charAt(0).toUpperCase();

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-[5px] border border-line-strong bg-surface-2 shadow-[1px_3px_8px_-4px_rgba(29,42,36,0.35)] ${
        size === "md" ? "h-[72px] w-[52px]" : "h-14 w-10"
      }`}
      aria-hidden="true"
    >
      <span className={`absolute inset-y-0 left-0 w-[4px] ${styles.bar} opacity-60`} />
      <span className={`absolute inset-x-1.5 top-1.5 h-px ${styles.bar} opacity-30`} />
      <span className={`font-serif font-semibold ${styles.text} ${size === "md" ? "text-xl" : "text-base"}`}>
        {initial}
      </span>
      <span className={`absolute inset-x-1.5 bottom-1.5 h-px ${styles.bar} opacity-30`} />
    </div>
  );
}
