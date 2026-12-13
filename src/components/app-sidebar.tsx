"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  LayoutGrid,
  LibraryBig,
  LogOut,
  Menu,
  Plus,
  Shield,
  X,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { accentStyles } from "@/lib/accents";
import { createClient } from "@/lib/supabase/client";
import type { AppUser, Module } from "@/lib/data";

const navItems = [
  {
    href: "/modules",
    label: "Modules",
    icon: LayoutGrid,
    isActive: (path: string) => path.startsWith("/modules"),
  },
  {
    href: "/library",
    label: "Note library",
    icon: LibraryBig,
    isActive: (path: string) => path.startsWith("/library"),
  },
  {
    href: "/admin",
    label: "Admin",
    icon: Shield,
    isActive: (path: string) => path.startsWith("/admin"),
    adminOnly: true,
  },
];

function SidebarContent({
  user,
  modules,
  onNavigate,
}: {
  user: AppUser;
  modules: Module[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);

    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      router.replace("/");
      router.refresh();
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="px-2">
        <Logo />
      </div>

      <Link
        href="/modules/new"
        onClick={onNavigate}
        className="btn-primary mt-7 w-full justify-between px-3.5"
      >
        <span className="inline-flex items-center gap-2">
          <Plus className="size-4" />
          New module
        </span>
        <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white/70">
          N
        </span>
      </Link>

      <nav className="mt-7 space-y-1" aria-label="Main navigation">
        {navItems
          .filter((item) => !("adminOnly" in item && item.adminOnly) || user.isAdmin)
          .map((item) => {
          const active = item.isActive(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-forest-soft text-forest-deep"
                  : "text-ink-soft hover:bg-surface-2 hover:text-ink"
              }`}
            >
              <item.icon
                className={`size-[17px] ${active ? "text-forest" : "text-ink-faint"}`}
                strokeWidth={1.9}
              />
              {item.label}
              {active && <span className="ml-auto size-1.5 rounded-full bg-forest" />}
            </Link>
          );
        })}
      </nav>

      <div className="mt-8 flex items-center justify-between px-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-faint">
          Your modules
        </p>
        <Link
          href="/modules/new"
          onClick={onNavigate}
          className="text-ink-faint transition-colors hover:text-forest"
          aria-label="Create a module"
        >
          <Plus className="size-4" />
        </Link>
      </div>

      <div className="mt-2 space-y-0.5">
        {modules.length === 0 && (
          <p className="px-3 py-2 text-[12px] leading-5 text-ink-faint">
            No modules yet.
          </p>
        )}
        {modules.map((activeModule) => {
          const active = pathname.startsWith(`/modules/${activeModule.id}`);
          const styles = accentStyles[activeModule.accent];
          return (
            <Link
              key={activeModule.id}
              href={`/modules/${activeModule.id}`}
              onClick={onNavigate}
              className={`group flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition-colors ${
                active
                  ? "bg-surface-2 font-medium text-ink"
                  : "text-ink-soft hover:bg-surface-2 hover:text-ink"
              }`}
            >
              <span
                className={`size-2 shrink-0 rounded-full ${styles.dot} opacity-80`}
              />
              <span className="truncate">{activeModule.title}</span>
              <ArrowUpRight className="ml-auto size-3.5 shrink-0 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100" />
            </Link>
          );
        })}
      </div>

      <div className="mt-auto">
        <div className="rounded-2xl border border-line bg-surface-2/70 p-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-forest text-[11px] font-semibold text-white">
              {user.initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-ink">{user.name}</p>
              <p className="truncate text-[11px] text-ink-faint">
                {user.program}
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
            <span className="truncate text-[10px] text-ink-faint">
              {user.university || `Semester ${user.semester}`}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-ink-soft transition-colors hover:bg-surface hover:text-clay disabled:opacity-50"
            >
              <LogOut className="size-3" />
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
        <p className="mt-3 px-1 text-center text-[10px] text-ink-faint">
          Lumen v1
        </p>
      </div>
    </div>
  );
}

export function AppSidebar({
  user,
  modules,
}: {
  user: AppUser;
  modules: Module[];
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[272px] border-r border-line bg-surface/85 px-5 py-6 backdrop-blur lg:flex lg:flex-col print:hidden">
        <SidebarContent user={user} modules={modules} />
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-paper/90 px-4 py-3 backdrop-blur lg:hidden print:hidden">
        <Logo compact />
        <div className="flex items-center gap-2">
          <Link href="/modules/new" className="btn-secondary btn-sm">
            <Plus className="size-4" />
            New module
          </Link>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="icon-btn"
            aria-label="Open navigation menu"
            aria-expanded={open}
          >
            <Menu className="size-[18px]" />
          </button>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden print:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 bg-ink/25 backdrop-blur-[2px]"
            aria-label="Close navigation menu"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-[288px] animate-rise bg-surface px-5 py-5 shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="icon-btn absolute right-4 top-4 z-10"
              aria-label="Close navigation menu"
            >
              <X className="size-4" />
            </button>
            <SidebarContent
              user={user}
              modules={modules}
              onNavigate={() => setOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}
