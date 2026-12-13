import { confirmEmail } from "@/lib/auth/confirm-email";

/**
 * Password-recovery links point here (instead of /auth/confirm) so the reset
 * destination is fixed and cannot be lost in nested query strings.
 */
export async function GET(request: Request) {
  return confirmEmail(request, "/reset-password");
}
