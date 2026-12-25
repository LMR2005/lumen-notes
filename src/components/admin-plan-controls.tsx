"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2, LoaderCircle, RotateCcw, Sparkles } from "lucide-react";
import { setUserPlanAction, type PlanActionResult } from "@/app/(app)/admin/actions";

const initialState: PlanActionResult = { ok: true, message: "" };

export function AdminPlanControls({
  userId,
  plan,
  disabled,
}: {
  userId: string;
  plan: "trial" | "full";
  disabled: boolean;
}) {
  const [state, formAction, pending] = useActionState(setUserPlanAction, initialState);

  return (
    <form action={formAction} className="inline-flex flex-col items-end gap-1.5">
      <input type="hidden" name="userId" value={userId} />
      <div className="flex items-center justify-end gap-1.5">
        <button
          type="submit"
          name="plan"
          value="full"
          disabled={disabled || pending || plan === "full"}
          className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-3 py-1.5 text-[11px] font-medium text-white transition-colors hover:bg-forest/90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending ? <LoaderCircle className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
          Grant full
        </button>
        <button
          type="submit"
          name="plan"
          value="trial"
          disabled={disabled || pending || plan === "trial"}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[11px] font-medium text-ink-soft transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="size-3.5" />
          Revoke
        </button>
      </div>

      {state.message && (
        <p
          role={state.ok ? "status" : "alert"}
          className={`flex max-w-[240px] items-start gap-1 text-right text-[10.5px] leading-4 ${
            state.ok ? "text-forest" : "text-clay"
          }`}
        >
          {state.ok ? (
            <CheckCircle2 className="mt-0.5 size-3 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 size-3 shrink-0" />
          )}
          <span>{state.message}</span>
        </p>
      )}
    </form>
  );
}
