"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MailCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Phase = "checking" | "request" | "verify" | "ready";

function friendlyCodeError(message: string) {
  const lower = message.toLowerCase();
  if (lower.includes("expired") || lower.includes("invalid")) {
    return "That recovery code is invalid or has expired. Request a new password reset email.";
  }
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Too many attempts. Please wait a moment and try again.";
  }
  return "We couldn't verify that code. Please check it and try again.";
}

function friendlySendError(message: string) {
  const lower = message.toLowerCase();
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Too many reset emails have been requested. Wait a few minutes and try again, or contact the administrator.";
  }
  if (lower.includes("invalid email") || lower.includes("unable to validate email")) {
    return "Enter a valid email address.";
  }
  if (lower.includes("smtp") || lower.includes("sending") || lower.includes("email")) {
    return "We couldn't send the reset email right now. Please try again shortly, or contact the administrator.";
  }
  return message;
}

export function ResetPasswordForm() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("checking");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const mismatch = confirm.length > 0 && password !== confirm;

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    async function establishSession() {
      try {
        const params = new URLSearchParams(window.location.search);
        const codeParam = params.get("code");
        const tokenHash = params.get("token_hash");
        const type = params.get("type");

        // Handle recovery links that land directly on this page.
        if (codeParam) {
          await supabase.auth.exchangeCodeForSession(codeParam);
        } else if (tokenHash && type) {
          await supabase.auth.verifyOtp({
            type: type as
              | "signup"
              | "recovery"
              | "invite"
              | "magiclink"
              | "email_change"
              | "email",
            token_hash: tokenHash,
          });
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (cancelled) return;

        if (user) {
          setPhase("ready");
          // Clean sensitive auth params from the URL.
          if (codeParam || tokenHash) {
            window.history.replaceState({}, "", "/reset-password");
          }
          return;
        }

        // No session yet: start with the request-email step. This is the
        // normal entry point from the "Forgot password?" link.
        const authError = params.get("authError");
        if (authError === "recovery" || codeParam || tokenHash || type === "recovery") {
          // An expired/invalid link was opened; let them request a new one or
          // enter the recovery code from their email.
          setPhase("verify");
          setError(
            "This reset link is invalid or has expired. Request a new reset email below, or enter the recovery code from your email."
          );
        } else {
          setPhase("request");
        }
      } catch {
        if (!cancelled) setPhase("request");
      }
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      if ((event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") && session) {
        setPhase("ready");
        setError(null);
      }
    });

    void establishSession();

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  async function requestReset(address: string) {
    const trimmed = address.trim();
    if (!trimmed) {
      setError("Enter the email address for your account.");
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/recovery`;
      const { error: sendError } = await supabase.auth.resetPasswordForEmail(trimmed, {
        redirectTo,
      });

      if (sendError) {
        setError(friendlySendError(sendError.message));
        return;
      }

      setEmail(trimmed);
      setSentTo(trimmed);
      setPhase("request");
    } catch {
      setError("We couldn't send the reset email. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleSendReset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    void requestReset(email);
  }

  async function handleVerifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (verifying) return;

    const trimmedEmail = email.trim();
    const trimmedCode = code.trim();
    if (!trimmedEmail || !trimmedCode) {
      setError("Enter your email address and the recovery code from your email.");
      return;
    }

    setVerifying(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: trimmedEmail,
        token: trimmedCode,
        type: "recovery",
      });

      if (verifyError) {
        setError(friendlyCodeError(verifyError.message));
        return;
      }

      setNotice("Code verified. You can set a new password now.");
      setPhase("ready");
      window.history.replaceState({}, "", "/reset-password");
    } catch {
      setError("We couldn't verify that code. Please try again.");
    } finally {
      setVerifying(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || mismatch) return;

    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setPhase("verify");
        setError(
          "Your reset session is missing or has expired. Request a new reset email, or enter the recovery code from your email."
        );
        setLoading(false);
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        const lower = updateError.message.toLowerCase();
        if (lower.includes("same password")) {
          setError("Choose a new password that is different from your current one.");
        } else if (lower.includes("password")) {
          setError("This password could not be used. Please choose a stronger password.");
        } else {
          setError("We couldn't update your password. Please try again.");
        }
        setLoading(false);
        return;
      }

      setDone(true);
      window.setTimeout(() => {
        router.replace("/modules");
        router.refresh();
      }, 1200);
    } catch {
      setError("We couldn't update your password. Please try again.");
      setLoading(false);
    }
  }

  const heading =
    phase === "ready"
      ? "Set a new password"
      : phase === "verify"
        ? "Enter your recovery code"
        : "Reset your password";

  const subheading =
    phase === "ready"
      ? "Choose a new password for your Lumen account. After saving, you'll be signed in."
      : phase === "verify"
        ? "Enter the recovery code from your email, or request a fresh reset link below."
        : "Enter the email address you use for Lumen and we'll send you a link to reset your password.";

  return (
    <div className="w-full">
      <div className="mb-8">
        <p className="eyebrow">Account security</p>
        <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight text-ink sm:text-[42px]">
          {heading}
        </h1>
        <p className="mt-3 text-[15px] leading-6 text-ink-soft">{subheading}</p>
      </div>

      {phase === "checking" ? (
        <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/60 px-4 py-4 text-[13px] text-ink-soft">
          <LoaderCircle className="size-4 animate-spin text-forest" />
          Checking your reset link…
        </div>
      ) : phase === "request" ? (
        sentTo ? (
          <div>
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-forest-soft text-forest">
              <MailCheck className="size-6" />
            </span>
            <p className="mt-5 text-center text-[14px] leading-6 text-ink-soft">
              If an account exists for <span className="font-medium text-ink">{sentTo}</span>, a password
              reset link is on its way. Open it to choose a new password. Check your spam folder if it
              hasn&apos;t arrived in a few minutes.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-clay/20 bg-clay-soft/60 px-3.5 py-3"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-clay" />
                <p className="text-[12px] leading-5 text-clay">{error}</p>
              </div>
            )}

            <div className="mt-5 space-y-3">
              <button
                type="button"
                onClick={() => void requestReset(sentTo)}
                disabled={loading}
                className="btn-primary w-full py-3"
              >
                {loading ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin" />
                    Sending…
                  </>
                ) : (
                  <>
                    Resend email
                    <ArrowRight className="size-4" />
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSentTo(null);
                  setError(null);
                }}
                className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-surface-2"
              >
                Use a different email
              </button>
            </div>

            <p className="mt-5 text-center text-[13px] text-ink-soft">
              Have a recovery code instead?{" "}
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setPhase("verify");
                }}
                className="font-medium text-forest hover:underline"
              >
                Enter it here
              </button>
            </p>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={handleSendReset}>
            <div>
              <label htmlFor="reset-email" className="label">
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
                <input
                  id="reset-email"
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

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-clay/20 bg-clay-soft/60 px-3.5 py-3"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-clay" />
                <p className="text-[12px] leading-5 text-clay">{error}</p>
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary mt-2 w-full py-3">
              {loading ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" />
                  Sending reset email…
                </>
              ) : (
                <>
                  Send reset link
                  <ArrowRight className="size-4" />
                </>
              )}
            </button>

            <p className="text-center text-[13px] text-ink-soft">
              Already have a recovery code?{" "}
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setPhase("verify");
                }}
                className="font-medium text-forest hover:underline"
              >
                Enter it here
              </button>
            </p>
          </form>
        )
      ) : phase === "verify" ? (
        <form className="space-y-4" onSubmit={handleVerifyCode}>
          <div>
            <label htmlFor="reset-email" className="label">
              Email address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
              <input
                id="reset-email"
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
            <label htmlFor="recovery-code" className="label">
              Recovery code
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
              <input
                id="recovery-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={code}
                onChange={(event) => setCode(event.target.value)}
                className="field pl-10"
                placeholder="Enter the code from your email"
              />
            </div>
            <p className="mt-1.5 text-[11px] leading-4 text-ink-faint">
              If your email has a reset button or link, open it instead.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-clay/20 bg-clay-soft/60 px-3.5 py-3"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-clay" />
              <p className="text-[12px] leading-5 text-clay">{error}</p>
            </div>
          )}

          <button type="submit" disabled={verifying} className="btn-primary mt-2 w-full py-3">
            {verifying ? (
              <>
                <LoaderCircle className="size-4 animate-spin" />
                Verifying code…
              </>
            ) : (
              <>
                Verify code
                <ArrowRight className="size-4" />
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setError(null);
              setPhase("request");
            }}
            className="w-full text-center text-[13px] text-ink-soft transition-colors hover:text-forest"
          >
            Email me a reset link instead
          </button>
        </form>
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit}>
          <fieldset disabled={loading || done} className="space-y-4">
            <div>
              <label htmlFor="password" className="label">
                New password
              </label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="field px-10"
                  placeholder="At least 8 characters"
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

            <div>
              <label htmlFor="confirm-password" className="label">
                Confirm new password
              </label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
                <input
                  id="confirm-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  className="field pl-10"
                  placeholder="Re-enter your new password"
                  aria-invalid={mismatch}
                />
              </div>
              {mismatch && (
                <p className="mt-1.5 text-[11px] text-clay">Passwords don&apos;t match yet.</p>
              )}
            </div>
          </fieldset>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-clay/20 bg-clay-soft/60 px-3.5 py-3"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-clay" />
              <p className="text-[12px] leading-5 text-clay">{error}</p>
            </div>
          )}

          {notice && !error && !done && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-forest/20 bg-forest-soft/60 px-3.5 py-3"
            >
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-forest" />
              <p className="text-[12px] leading-5 text-forest-deep">{notice}</p>
            </div>
          )}

          {done && !error && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-forest/20 bg-forest-soft/60 px-3.5 py-3"
            >
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-forest" />
              <p className="text-[12px] leading-5 text-forest-deep">
                Password updated. Taking you to your modules…
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || mismatch || done}
            className="btn-primary mt-2 w-full py-3"
          >
            {loading ? (
              <>
                <LoaderCircle className="size-4 animate-spin" />
                Updating password…
              </>
            ) : (
              <>
                Save new password
                <ArrowRight className="size-4" />
              </>
            )}
          </button>
        </form>
      )}

      <p className="mt-5 text-center text-[13px] text-ink-soft">
        {phase === "ready" ? "Remembered it? " : "Back to "}
        <Link href="/" className="font-medium text-forest hover:underline">
          {phase === "ready" ? "Back to sign in" : "sign in"}
        </Link>
      </p>
    </div>
  );
}
