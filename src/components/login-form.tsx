"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
} from "lucide-react";
import { GoogleAuthButton } from "@/components/google-auth-button";
import { createClient } from "@/lib/supabase/client";

function friendlyAuthError(message: string) {
  const lower = message.toLowerCase();

  if (
    lower.includes("invalid login credentials") ||
    lower.includes("invalid credentials")
  ) {
    return "That email and password combination is not correct.";
  }

  if (lower.includes("email not confirmed")) {
    return "Confirm your email address before signing in. Check your inbox for the link.";
  }

  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Too many attempts. Please wait a moment and try again.";
  }

  return message;
}

export function LoginForm({ initialError }: { initialError?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError) {
      setError(friendlyAuthError(signInError.message));
      setLoading(false);
      return;
    }

    router.replace("/modules");
    router.refresh();
  }

  return (
    <form className="w-full" onSubmit={handleSubmit}>
      <div className="mb-9">
        <p className="eyebrow">Welcome back</p>
        <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight text-ink sm:text-[42px]">
          Sign in to Lumen
        </h1>
        <p className="mt-3 text-[15px] leading-6 text-ink-soft">
          Pick up where your lectures left off. Your modules, books, and notes
          are waiting.
        </p>
      </div>

      <GoogleAuthButton
        label="Continue with Google"
        disabled={loading}
        onError={setError}
      />

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
          or continue with email
        </span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <div className="space-y-4">
        <div>
          <label htmlFor="email" className="label">
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="field pl-10"
              placeholder="you@university.edu"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="label">
              Password
            </label>
            <button
              type="button"
              className="mb-1.5 text-[12px] font-medium text-forest hover:underline"
              title="Password recovery is not available yet."
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="field px-10"
              placeholder="Enter your password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-2.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-surface-2 hover:text-ink"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        <label className="flex w-fit cursor-pointer items-center gap-2.5 text-[13px] text-ink-soft">
          <input
            type="checkbox"
            defaultChecked
            className="size-4 rounded border-line-strong accent-forest"
          />
          Keep me signed in on this device
        </label>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl border border-clay/20 bg-clay-soft/60 px-3.5 py-3"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-clay" />
          <p className="text-[12px] leading-5 text-clay">{error}</p>
        </div>
      )}

      <button type="submit" disabled={loading} className="btn-primary mt-6 w-full py-3">
        {loading ? (
          <>
            <LoaderCircle className="size-4 animate-spin" />
            Signing you in…
          </>
        ) : (
          <>
            Sign in
            <ArrowRight className="size-4" />
          </>
        )}
      </button>

      <p className="mt-5 text-center text-[13px] text-ink-soft">
        New to Lumen?{" "}
        <Link href="/register" className="font-medium text-forest hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
