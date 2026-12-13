"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2, LoaderCircle, UserPlus } from "lucide-react";
import { createUserAction, type CreateUserState } from "@/app/(app)/admin/actions";

const initialState: CreateUserState = { ok: false, message: "" };

export function AdminCreateUserForm({ disabled }: { disabled?: boolean }) {
  const [state, formAction, pending] = useActionState(createUserAction, initialState);

  return (
    <form action={formAction} className="space-y-4 max-w-xl">
      <div>
        <label htmlFor="fullName" className="label">
          Full name <span className="font-normal text-ink-faint">(optional)</span>
        </label>
        <input
          id="fullName"
          name="fullName"
          type="text"
          className="field"
          placeholder="e.g. Jane Perera"
          autoComplete="off"
          disabled={pending || disabled}
        />
      </div>

      <div>
        <label htmlFor="email" className="label">
          Email address <span className="text-clay">*</span>
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          className="field"
          placeholder="user@example.com"
          autoComplete="off"
          disabled={pending || disabled}
        />
      </div>

      <div>
        <label htmlFor="password" className="label">
          Temporary password <span className="text-clay">*</span>
        </label>
        <input
          id="password"
          name="password"
          type="text"
          required
          minLength={8}
          className="field"
          placeholder="At least 8 characters"
          autoComplete="off"
          disabled={pending || disabled}
        />
        <p className="mt-2 text-[11px] leading-5 text-ink-faint">
          Set a password and share it with the user securely. They can sign in immediately.
        </p>
      </div>

      {state.message && (
        <div
          role={state.ok ? "status" : "alert"}
          className={`flex items-start gap-2 rounded-xl border px-3.5 py-3 ${
            state.ok
              ? "border-forest/20 bg-forest-soft/60"
              : "border-clay/20 bg-clay-soft/60"
          }`}
        >
          {state.ok ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-forest" />
          ) : (
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-clay" />
          )}
          <p className={`text-[12px] leading-5 ${state.ok ? "text-forest-deep" : "text-clay"}`}>
            {state.message}
          </p>
        </div>
      )}

      <button type="submit" disabled={pending || disabled} className="btn-primary">
        {pending ? (
          <>
            <LoaderCircle className="size-4 animate-spin" />
            Creating account…
          </>
        ) : (
          <>
            <UserPlus className="size-4" />
            Create account
          </>
        )}
      </button>

      {disabled && (
        <p className="text-[11px] leading-5 text-ink-faint">
          User creation is disabled until <code className="rounded bg-surface-2 px-1">SUPABASE_SERVICE_ROLE_KEY</code> is configured on the server.
        </p>
      )}
    </form>
  );
}
