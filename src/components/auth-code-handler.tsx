"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function safeNextPath(value: string | null, fallback = "/modules") {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return fallback;
  }
  return value;
}

function readParams() {
  const url = new URL(window.location.href);
  const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
  const get = (key: string) => url.searchParams.get(key) ?? hash.get(key);
  return {
    code: get("code"),
    tokenHash: get("token_hash"),
    type: get("type"),
    next: get("next"),
    error: get("error"),
  };
}

/**
 * Handles auth callbacks that land on the login page instead of /auth/callback
 * (for example when Supabase falls back to the Site URL). Supports both the PKCE
 * `code` flow and the `token_hash` + `type` email-link flow.
 */
export function AuthCodeHandler() {
  const router = useRouter();

  useEffect(() => {
    const { code, tokenHash, type, next: nextParam, error } = readParams();
    const isRecovery = type === "recovery" || nextParam === "/reset-password";
    const next = safeNextPath(nextParam, isRecovery ? "/reset-password" : "/modules");

    // Implicit-flow recovery links (#access_token=...&type=recovery) are picked up
    // by the Supabase client automatically; just route to the reset page.
    if (!code && !(tokenHash && type)) {
      if (isRecovery && !error) {
        router.replace("/reset-password");
      }
      return;
    }

    if (error) {
      router.replace(isRecovery ? "/reset-password?authError=recovery" : "/?authError=confirmation");
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const supabase = createClient();

        if (code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (cancelled) return;
          if (exchangeError) {
            router.replace(isRecovery ? "/reset-password?authError=recovery" : "/?authError=callback");
            return;
          }
        } else if (tokenHash && type) {
          const { error: verifyError } = await supabase.auth.verifyOtp({
            type: type as
              | "signup"
              | "recovery"
              | "invite"
              | "magiclink"
              | "email_change"
              | "email",
            token_hash: tokenHash,
          });
          if (cancelled) return;
          if (verifyError) {
            router.replace(isRecovery ? "/reset-password?authError=recovery" : "/?authError=confirmation");
            return;
          }
        }

        router.replace(isRecovery ? "/reset-password" : next);
        router.refresh();
      } catch {
        // Supabase env vars are missing; nothing to exchange.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return null;
}
