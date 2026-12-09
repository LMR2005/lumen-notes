import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/** Only allow redirects that stay inside this app. */
export function safeNextPath(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/modules";
  }
  return value;
}

/**
 * Vercel terminates TLS in front of the app, so request.url can occasionally
 * describe the internal hop. Prefer the public forwarded host when present.
 */
function publicOrigin(request: Request) {
  const url = new URL(request.url);
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();

  if (!forwardedHost) return url.origin;

  const protocol = forwardedProto || url.protocol.replace(":", "");
  return `${protocol}://${forwardedHost}`;
}

/**
 * Completes an email confirmation or magic-link sign-in.
 *
 * Supabase can return either a `code` (the default confirmation URL with the
 * PKCE flow) or a `token_hash` + `type` pair (the email-template flow). The
 * token hash does not need the PKCE verifier cookie, so it also works when the
 * email is opened on a different device.
 */
export async function confirmEmail(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = publicOrigin(request);
  const next = safeNextPath(searchParams.get("next"));
  const supabase = await createClient();

  const fail = (reason: "confirmation" | "oauth" | "callback" = "confirmation") =>
    NextResponse.redirect(`${origin}/?authError=${reason}`);

  // Supabase forwards provider/verification errors to this route.
  if (searchParams.get("error")) {
    return fail(searchParams.get("code") ? "confirmation" : "oauth");
  }

  const code = searchParams.get("code");
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    // The code may belong to an OAuth flow or an email confirmation flow.
    return fail("callback");
  }

  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type: type as EmailOtpType,
      token_hash: tokenHash,
    });
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    return fail("confirmation");
  }

  return fail("confirmation");
}
