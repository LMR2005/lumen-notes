"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MailCheck,
  UserRound,
} from "lucide-react";
import { GoogleAuthButton } from "@/components/google-auth-button";
import { createClient } from "@/lib/supabase/client";

const semesters = Array.from({ length: 8 }, (_, index) => index + 1);

function friendlyAuthError(message: string) {
  const lower = message.toLowerCase();

  if (
    lower.includes("already registered") ||
    lower.includes("already been registered") ||
    lower.includes("user already exists")
  ) {
    return "An account with this email already exists. Try signing in instead.";
  }

  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Too many confirmation emails were sent recently. Please wait a little while and try again.";
  }

  if (lower.includes("invalid email") || lower.includes("email address is invalid")) {
    return "Enter a valid university email address.";
  }

  return message;
}

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [university, setUniversity] = useState("");
  const [semester, setSemester] = useState("5");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const mismatch = confirm.length > 0 && password !== confirm;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || mismatch) return;

    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/confirm`,
        data: {
          full_name: name.trim(),
          university: university.trim(),
          semester: Number(semester),
        },
      },
    });

    if (signUpError) {
      setError(friendlyAuthError(signUpError.message));
      setLoading(false);
      return;
    }

    if (data.session) {
      router.replace("/modules");
      router.refresh();
      return;
    }

    setSentTo(email.trim());
    setLoading(false);
  }

  if (sentTo) {
    return (
      <div className="w-full text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-forest-soft text-forest">
          <MailCheck className="size-6" />
        </span>
        <p className="eyebrow mt-6">Almost there</p>
        <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight text-ink">
          Confirm your email
        </h1>
        <p className="mt-3 text-[14px] leading-6 text-ink-soft">
          We sent a confirmation link to{" "}
          <span className="font-medium text-ink">{sentTo}</span>. Open it to
          activate your account and save your profile, then sign in.
        </p>
        <Link href="/" className="btn-primary mt-7 w-full py-3">
          Go to sign in
          <ArrowRight className="size-4" />
        </Link>
        <button
          type="button"
          onClick={() => {
            setSentTo(null);
            setPassword("");
            setConfirm("");
          }}
          className="mt-4 text-[12.5px] font-medium text-ink-soft transition-colors hover:text-forest"
        >
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <form className="w-full" onSubmit={handleSubmit}>
      <div className="mb-7">
        <p className="eyebrow">Get started</p>
        <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight text-ink sm:text-[42px]">
          Create your account
        </h1>
        <p className="mt-3 text-[15px] leading-6 text-ink-soft">
          Set up Lumen once, then turn every lecture into notes grounded in
          your own module books.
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
          or register with email
        </span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <fieldset disabled={loading} className="space-y-3.5">
        <div>
          <label htmlFor="name" className="label">
            Full name
          </label>
          <div className="relative">
            <UserRound className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
            <input
              id="name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="field pl-10"
              placeholder="Amara Okafor"
            />
          </div>
        </div>

        <div>
          <label htmlFor="email" className="label">
            University email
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
          <label htmlFor="university" className="label">
            University
          </label>
          <div className="relative">
            <GraduationCap className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
            <input
              id="university"
              type="text"
              autoComplete="organization"
              required
              value={university}
              onChange={(event) => setUniversity(event.target.value)}
              className="field pl-10"
              placeholder="Northfield University"
            />
          </div>
        </div>

        <div>
          <label htmlFor="semester" className="label">
            Current semester
          </label>
          <div className="relative">
            <GraduationCap className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
            <select
              id="semester"
              value={semester}
              onChange={(event) => setSemester(event.target.value)}
              className="field appearance-none bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%238b938b%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-[length:12px] bg-[right_14px_center] bg-no-repeat pl-10 pr-9"
            >
              {semesters.map((value) => (
                <option key={value} value={value}>
                  Semester {value}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="password" className="label">
            Password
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
            Confirm password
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
              placeholder="Re-enter your password"
              aria-invalid={mismatch}
            />
          </div>
          {mismatch && (
            <p className="mt-1.5 text-[11px] text-clay">
              Passwords don&apos;t match yet.
            </p>
          )}
        </div>
      </fieldset>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl border border-clay/20 bg-clay-soft/60 px-3.5 py-3"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-clay" />
          <p className="text-[12px] leading-5 text-clay">{error}</p>
        </div>
      )}

      <button
        type="submit"
        disabled={loading || mismatch}
        className="btn-primary mt-5 w-full py-3"
      >
        {loading ? (
          <>
            <LoaderCircle className="size-4 animate-spin" />
            Creating your account???
          </>
        ) : (
          <>
            Create account
            <ArrowRight className="size-4" />
          </>
        )}
      </button>

      <p className="mt-5 text-center text-[13px] text-ink-soft">
        Already have an account?{" "}
        <Link href="/" className="font-medium text-forest hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
