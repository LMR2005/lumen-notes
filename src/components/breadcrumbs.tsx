import Link from "next/link";
import { ChevronRight } from "lucide-react";

type Crumb = {
  label: string;
  href?: string;
};

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1 text-[12px] text-ink-faint">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-1">
              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className="rounded px-1 py-0.5 transition-colors hover:text-forest"
                >
                  {item.label}
                </Link>
              ) : (
                <span className={isLast ? "px-1 py-0.5 font-medium text-ink-soft" : "px-1 py-0.5"}>
                  {item.label}
                </span>
              )}
              {!isLast && <ChevronRight className="size-3 text-line-strong" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
