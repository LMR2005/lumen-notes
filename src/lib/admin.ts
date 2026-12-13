import "server-only";

function parseList(value: string | undefined) {
  return (value || "")
    .split(/[,\s]+/)
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
}

export function getAdminEmails() {
  return parseList(process.env.ADMIN_EMAILS);
}

export function isAdminEmail(email: string | null | undefined) {
  const normalized = (email || "").trim().toLowerCase();
  if (!normalized) return false;
  return getAdminEmails().includes(normalized);
}

export const UPGRADE_CONTACT_MESSAGE =
  "Trial limit reached. Contact the administrator to upgrade your plan: +94 71 173 5584";

export const TRIAL_LIMITS = {
  modules: 1,
  booksPerModule: 1,
  notes: 1,
  shortNotes: 1,
} as const;
