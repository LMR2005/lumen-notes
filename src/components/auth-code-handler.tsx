"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Handles the final step of email confirmation. Supabase redirects back with
 * a `code` query parameter when the project's redirect URL is the login page
 * rather than /auth/callback, so we exchange it here as a fallback.
 */
export function AuthCodeHandler() {
  const router = useRouter();

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("code");
    if (!code) return;

    let cancelled = false;

    try {
      const supabase = createClient();
      supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
        if (cancelled || error) return;
        router.replace("/modules");
        router.refresh();
      });
    } catch {
      // Supabase env vars are missing; nothing to exchange.
    }

    return () => {
      cancelled = true;
    };
  }, [router]);

  return null;
}
