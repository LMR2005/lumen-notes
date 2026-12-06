import { confirmEmail } from "@/lib/auth/confirm-email";

/**
 * Kept for confirmation links that were sent before /auth/confirm existed.
 */
export async function GET(request: Request) {
  return confirmEmail(request);
}
