import { confirmEmail } from "@/lib/auth/confirm-email";

export async function GET(request: Request) {
  return confirmEmail(request);
}
