# Supabase email templates

These files are pasted into the Supabase dashboard. The app does not send
authentication email itself; Supabase Auth does.

## Confirm signup

1. Open **Supabase Dashboard → Authentication → Emails → Confirm signup**.
2. Set the subject to:

   ```text
   Confirm your email for Lumen
   ```

3. Replace the message body with the contents of
   [`confirm-signup.html`](./confirm-signup.html).
4. Save, then request a new confirmation email. Links already in an inbox were
   rendered with the old template.

The template uses these Supabase variables:

| Variable | Purpose |
| --- | --- |
| `{{ .Email }}` | Address being confirmed |
| `{{ .RedirectTo }}` | The app's `emailRedirectTo` value, `https://…/auth/confirm` |
| `{{ .TokenHash }}` | One-time token verified by `/auth/confirm` |
| `{{ .SiteURL }}` | Configured Supabase Site URL, shown in the footer |

The button uses the `token_hash` flow, so it works when the email is opened on
a different browser or device. Do **not** replace it with
`{{ .ConfirmationURL }}`; that uses the PKCE code-verifier cookie from the
sign-up browser and fails when the link is opened elsewhere.

## Reset password

1. Open **Supabase Dashboard → Authentication → Emails → Reset password**.
2. Set the subject to:

   ```text
   Reset your Lumen password
   ```

3. Replace the message body with the contents of
   [`recovery.html`](./recovery.html).

The button links to `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery`.
`{{ .RedirectTo }}` is the app's recovery redirect, `https://…/auth/recovery`,
which verifies the token and sends the user to `/reset-password`. The token-hash
flow works even when the email is opened on a different device.

`resetPasswordForEmail` is called from the **Forgot password?** screen in the
app. If no email arrives, check **Authentication → Rate Limits** and the SMTP
settings below — the built-in sender only allows a couple of messages per hour.

## Before sending

The deployed origin must be allowed in **Authentication → URL Configuration**.
See [the deployment section](../README.md#email-confirmation-on-vercel) for the
Site URL, redirect URLs, and the `/auth/confirm` route.

## Sender identity

The template controls the message body, not the From address. Supabase's
built-in sender uses a Supabase address and has a small hourly quota. For a
production launch, configure **Authentication → Emails → SMTP Settings** with
your own provider, set the sender name to `Lumen`, use an address such as
`no-reply@yourdomain.com`, and add the provider's SPF/DKIM records. That keeps
the email out of spam and makes the sender line match the design.

## Design notes

- No external images, fonts, or CSS files, so the email renders even when the
  client blocks remote content.
- Table-based layout with inline styles for Gmail, Outlook, Apple Mail, and
  mobile clients.
- Brand colours match the app: forest `#1f4d3f`, paper `#f5f2ea`, surface
  `#fffdf8`, ink `#1d2a24`, gold `#f5df9c`.
- The visible fallback link is useful when a client strips the button link.
