import { redirect } from "next/navigation";
import { Shield, Users } from "lucide-react";
import { AdminCreateUserForm } from "@/components/admin-create-user-form";
import { AdminPlanControls } from "@/components/admin-plan-controls";
import { getAdminEmails, TRIAL_LIMITS, UPGRADE_CONTACT_MESSAGE } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/supabase/queries";

export const instant = false;
export const metadata = {
  title: "Admin — Lumen",
};

type UserRow = {
  id: string;
  email: string;
  name: string;
  plan: "trial" | "full";
  createdAt: string;
};

async function listUsers(): Promise<{
  users: UserRow[];
  error?: string;
  planColumnMissing?: boolean;
}> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return { users: [] };

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
    if (error) return { users: [], error: error.message };

    const ids = (data.users ?? []).map((u) => u.id);
    let profiles: Array<{ id: string; full_name: string | null; plan: string | null }> = [];
    let planColumnMissing = false;

    if (ids.length > 0) {
      const res = await admin
        .from("profiles")
        .select("id, full_name, plan")
        .in("id", ids);
      if (res.error) {
        // Migration may not be applied yet.
        planColumnMissing = true;
        const fallback = await admin
          .from("profiles")
          .select("id, full_name")
          .in("id", ids);
        if (fallback.error) return { users: [], error: res.error.message };
        profiles = ((fallback.data ?? []) as Array<{ id: string; full_name: string | null }>).map((p) => ({ ...p, plan: null }));
      } else {
        profiles = (res.data ?? []) as Array<{ id: string; full_name: string | null; plan: string | null }>;
      }
    }

    const profileMap = new Map(profiles.map((p) => [p.id, p]));
    const users: UserRow[] = (data.users ?? [])
      .map((u) => {
        const profile = profileMap.get(u.id);
        const metaName = typeof u.user_metadata?.full_name === "string" ? u.user_metadata.full_name : "";
        const name = (profile?.full_name || "").trim() || metaName || (u.email || "").split("@")[0] || "User";
        const plan: "trial" | "full" = profile?.plan === "full" ? "full" : "trial";
        return {
          id: u.id,
          email: u.email || "",
          name,
          plan,
          createdAt: u.created_at
            ? new Date(u.created_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
            : "",
        };
      })
      .sort((a, b) => a.email.localeCompare(b.email));

    return { users, planColumnMissing };
  } catch (e) {
    return { users: [], error: e instanceof Error ? e.message : "Could not load users." };
  }
}

export default async function AdminPage() {
  const user = await requireUser();
  if (!user.isAdmin) redirect("/modules");

  const adminConfigured = getAdminEmails().length > 0;
  const serviceRoleConfigured = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const { users, error: usersError, planColumnMissing } = await listUsers();

  return (
    <div className="animate-rise">
      <header className="mb-8">
        <p className="eyebrow">Administration</p>
        <h1 className="mt-2.5 font-serif text-[34px] font-semibold leading-tight tracking-tight text-ink sm:text-[40px]">
          Admin portal
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-soft">
          Manage Lumen access. New users can register and sign in (including Google) and start on a limited trial.
          Grant full access after they upgrade.
        </p>
      </header>

      {!adminConfigured && (
        <div className="mb-5 rounded-xl border border-clay/20 bg-clay-soft/60 px-4 py-3 text-[13px] leading-6 text-clay">
          <p className="font-medium">Admin access is not configured.</p>
          <p className="mt-1">
            Set <code className="rounded bg-white/70 px-1">ADMIN_EMAILS</code> in your server environment to a
            comma-separated list of admin emails (include your email), then redeploy/restart.
          </p>
        </div>
      )}

      {!serviceRoleConfigured && (
        <div className="mb-5 rounded-xl border border-clay/20 bg-clay-soft/60 px-4 py-3 text-[13px] leading-6 text-clay">
          <p className="font-medium">User management is not fully configured.</p>
          <p className="mt-1">
            Add server-only <code className="rounded bg-white/70 px-1">SUPABASE_SERVICE_ROLE_KEY</code> (never{" "}
            <code className="rounded bg-white/70 px-1">NEXT_PUBLIC_*</code>).
          </p>
        </div>
      )}

      {planColumnMissing && (
        <div className="mb-5 rounded-xl border border-clay/20 bg-clay-soft/60 px-4 py-3 text-[13px] leading-6 text-clay">
          <p className="font-medium">Plan changes cannot be saved yet.</p>
          <p className="mt-1">
            Run{" "}
            <code className="rounded bg-white/70 px-1">supabase/migrations/20261210100000_profile_plans.sql</code>{" "}
            and{" "}
            <code className="rounded bg-white/70 px-1">supabase/migrations/20261213120000_fix_plan_change_guard.sql</code>{" "}
            in the Supabase SQL Editor, then reload this page.
          </p>
        </div>
      )}

      {usersError && (
        <div className="mb-5 rounded-xl border border-clay/20 bg-clay-soft/60 px-4 py-3 text-[13px] leading-6 text-clay">
          <p className="font-medium">Could not load users.</p>
          <p className="mt-1">{usersError}</p>
          {usersError.toLowerCase().includes("plan") && (
            <p className="mt-1">
              Apply <code className="rounded bg-white/70 px-1">supabase/migrations/20261210100000_profile_plans.sql</code>{" "}
              in Supabase.
            </p>
          )}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <section className="card overflow-hidden">
            <div className="border-b border-line px-5 py-4 sm:px-6">
              <div className="flex items-center gap-2 text-forest">
                <Users className="size-4" />
                <p className="eyebrow">Users &amp; plans</p>
              </div>
              <h2 className="mt-2 font-serif text-xl font-semibold tracking-tight text-ink">Manage user access</h2>
              <p className="mt-1 text-[13px] leading-6 text-ink-soft">
                Trial users can use Lumen with limits. Switch a user to <span className="font-medium text-ink">Full</span> after upgrade.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-[13px]">
                <thead className="bg-surface-2/60 text-[11px] uppercase tracking-[0.12em] text-ink-faint">
                  <tr>
                    <th className="px-5 py-3 font-semibold">User</th>
                    <th className="px-4 py-3 font-semibold">Plan</th>
                    <th className="px-4 py-3 font-semibold">Created</th>
                    <th className="px-5 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-8 text-center text-ink-soft">
                        {serviceRoleConfigured ? "No users found yet." : "Configure SUPABASE_SERVICE_ROLE_KEY to load users."}
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => {
                      const isSelf = u.id === user.id;
                      return (
                        <tr key={u.id} className="align-middle">
                          <td className="px-5 py-3">
                            <p className="font-medium text-ink">
                              {u.name}
                              {isSelf ? <span className="ml-2 text-[10px] font-normal text-ink-faint">(you)</span> : null}
                            </p>
                            <p className="text-[12px] text-ink-soft">{u.email || "—"}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] ${
                                u.plan === "full" ? "bg-forest-soft text-forest-deep" : "bg-surface-2 text-ink-soft"
                              }`}
                            >
                              {u.plan}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-ink-soft">{u.createdAt || "—"}</td>
                          <td className="px-5 py-3 text-right">
                            <AdminPlanControls
                              userId={u.id}
                              plan={u.plan}
                              disabled={!serviceRoleConfigured || Boolean(planColumnMissing)}
                            />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card overflow-hidden">
            <div className="border-b border-line px-5 py-4 sm:px-6">
              <div className="flex items-center gap-2 text-forest">
                <Shield className="size-4" />
                <p className="eyebrow">Manual account creation</p>
              </div>
              <h2 className="mt-2 font-serif text-xl font-semibold tracking-tight text-ink">Create a user (optional)</h2>
              <p className="mt-1 text-[13px] leading-6 text-ink-soft">
                Public registration is enabled, but you can still create accounts manually here.
              </p>
            </div>
            <div className="px-5 py-5 sm:px-6">
              <AdminCreateUserForm disabled={!serviceRoleConfigured} />
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-faint">Trial limits</p>
            <ul className="mt-3 space-y-2 text-[12px] leading-5 text-ink-soft">
              <li>• New users start on <span className="font-medium text-ink">Trial</span>.</li>
              <li>• {TRIAL_LIMITS.modules} module</li>
              <li>• {TRIAL_LIMITS.booksPerModule} reference book per module</li>
              <li>• {TRIAL_LIMITS.notes} full note</li>
              <li>• {TRIAL_LIMITS.shortNotes} short note image</li>
            </ul>
          </section>

          <section className="rounded-2xl border border-forest/10 bg-forest-soft/50 p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-forest/80">Upgrade contact</p>
            <p className="mt-2 text-[13px] leading-6 text-forest-deep">When users hit a limit they see:</p>
            <p className="mt-2 rounded-xl bg-white/70 px-3 py-2 text-[12px] leading-5 text-ink-soft">
              “{UPGRADE_CONTACT_MESSAGE}”
            </p>
            <p className="mt-2 text-[12px] font-medium text-forest-deep">+94 71 173 5584</p>
          </section>

          <section className="rounded-2xl border border-line bg-surface-2/50 p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-faint">Signed in as</p>
            <p className="mt-2 text-[13px] font-medium text-ink">{user.name}</p>
            <p className="text-[12px] text-ink-soft">{user.email}</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
