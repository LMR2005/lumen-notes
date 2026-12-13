"use client";

import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { GoogleIcon } from "@/components/google-icon";
import { createClient } from "@/lib/supabase/client";

type GoogleAuthButtonProps = {
  label: string;
  disabled?: boolean;
  onError: (message: string | null) => void;
};

function friendlyOAuthError(message: string) {
  const lower = message.toLowerCase();
  if (lower.includes("provider is not enabled")) {
    return "Google sign-in is not available yet. Please use email and password for now.";
  }
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Too many attempts. Please wait a moment and try again.";
  }
  return "Google sign-in could not be completed. Please try again.";
}

export function GoogleAuthButton({
  label,
  disabled = false,
  onError,
}: GoogleAuthButtonProps) {
  const [loading, setLoading] = useState(false);

  async function handleGoogleSignIn() {
    if (loading || disabled) return;
    setLoading(true);
    onError(null);

    try {
      const supabase = createClient();
      const redirectTo = new URL("/auth/callback", window.location.origin);
      redirectTo.searchParams.set("next", "/modules");

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: redirectTo.toString(),
          // Ask Google to show the account picker so users can choose the
          // intended account instead of being silently re-signed into the
          // wrong one on a shared device.
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) {
        onError(friendlyOAuthError(error.message));
        setLoading(false);
      }
      // On success the browser navigates to Google; keep the loading state.
    } catch {
      onError("Could not start Google sign-in. Please try again.");
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleGoogleSignIn}
      disabled={loading || disabled}
      className="btn-secondary w-full gap-2.5 py-3"
    >
      {loading ? (
        <LoaderCircle className="size-4 animate-spin" />
      ) : (
        <GoogleIcon className="size-4" />
      )}
      {loading ? "Connecting to Google???" : label}
    </button>
  );
}
