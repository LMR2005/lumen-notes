"use server";

import { revalidatePath } from "next/cache";
import { isAdminEmail } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type CreateUserState = {
  ok: boolean;
  message: string;
};

export type PlanActionResult = {
  ok: boolean;
  message: string;
};

function clean(value: FormDataEntryValue | null, max = 200) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    throw new Error("You are not allowed to perform this action.");
  }
  return user;
}

function friendlyPlanError(message: string) {
  const lower = message.toLowerCase();

  if (
    (lower.includes("plan") || lower.includes("column")) &&
    (lower.includes("does not exist") || lower.includes("schema cache"))
  ) {
    return "The plan columns are missing. Apply supabase/migrations/20261210100000_profile_plans.sql in Supabase, then try again.";
  }

  if (lower.includes("not allowed to change plan")) {
    return "The database blocked the change. Apply supabase/migrations/20261213120000_fix_plan_change_guard.sql in Supabase, then try again.";
  }

  return message;
}

export async function createUserAction(
  _prev: CreateUserState,
  formData: FormData
): Promise<CreateUserState> {
  try {
    await requireAdmin();
  } catch {
    return { ok: false, message: "You are not allowed to create accounts." };
  }

  const email = clean(formData.get("email"), 320).toLowerCase();
  const password = typeof formData.get("password") === "string" ? String(formData.get("password")) : "";
  const fullName = clean(formData.get("fullName"), 120);

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, message: "Enter a valid email address." };
  }
  if (password.length < 8) {
    return { ok: false, message: "Password must be at least 8 characters." };
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: fullName ? { full_name: fullName } : undefined,
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("already") || msg.includes("exists") || msg.includes("registered")) {
        return { ok: false, message: "A user with this email already exists." };
      }
      return { ok: false, message: error.message };
    }

    if (data.user) {
      await admin.from("profiles").upsert(
        {
          id: data.user.id,
          full_name: fullName,
          plan: "trial",
        },
        { onConflict: "id" }
      );
    }

    const createdEmail = data.user?.email || email;
    revalidatePath("/admin");
    return { ok: true, message: `Account created for ${createdEmail}. They can sign in now.` };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create the account.";
    return { ok: false, message };
  }
}

export async function setUserPlanAction(
  _prev: PlanActionResult,
  formData: FormData
): Promise<PlanActionResult> {
  let adminUser: Awaited<ReturnType<typeof requireAdmin>>;

  try {
    adminUser = await requireAdmin();
  } catch {
    return { ok: false, message: "You are not allowed to change plans." };
  }

  const userId = clean(formData.get("userId"), 100);
  const plan = clean(formData.get("plan"), 20);

  if (!userId || (plan !== "trial" && plan !== "full")) {
    return { ok: false, message: "That plan change was not valid. Please try again." };
  }

  const targetPlan = plan as "trial" | "full";
  const now = new Date().toISOString();

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("profiles")
      .update({
        plan: targetPlan,
        plan_updated_at: now,
        plan_updated_by: adminUser.id,
      })
      .eq("id", userId)
      .select("id");

    if (error) {
      console.error("setUserPlanAction failed:", error.message);
      return { ok: false, message: friendlyPlanError(error.message) };
    }

    if (!data || data.length === 0) {
      // Some auth users can predate the profile trigger; create the row so the
      // plan sticks instead of silently updating nothing.
      const { error: upsertError } = await admin.from("profiles").upsert(
        {
          id: userId,
          full_name: "",
          plan: targetPlan,
          plan_updated_at: now,
          plan_updated_by: adminUser.id,
        },
        { onConflict: "id" }
      );

      if (upsertError) {
        console.error("setUserPlanAction upsert failed:", upsertError.message);
        return { ok: false, message: friendlyPlanError(upsertError.message) };
      }
    }

    revalidatePath("/admin");
    return {
      ok: true,
      message: targetPlan === "full" ? "Full access granted." : "Full access revoked.",
    };
  } catch (error) {
    console.error("setUserPlanAction failed:", error);
    const message = error instanceof Error ? error.message : "Could not update the plan.";
    return { ok: false, message: friendlyPlanError(message) };
  }
}
