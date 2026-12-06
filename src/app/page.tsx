import { AuthCodeHandler } from "@/components/auth-code-handler";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "@/components/login-form";

export const instant = false;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ authError?: string }>;
}) {
  const { authError } = await searchParams;

  return (
    <AuthShell>
      <AuthCodeHandler />
      <LoginForm
        initialError={
          authError === "confirmation"
            ? "That confirmation link is invalid or has expired. Open the newest link in the same browser, or ask for a new one by registering again. If you already confirmed your email, sign in below."
            : undefined
        }
      />
    </AuthShell>
  );
}
