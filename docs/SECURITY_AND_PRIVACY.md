# Value Time security and privacy notes

## Default screen privacy

- Super Admin analytics returns masked member email addresses only. It does not send full member emails in its normal analytics payload.
- Full member email addresses are retrieved through the separate `admin-user-export` Edge Function only after an explicit export action. The function requires a valid Supabase session and checks the authenticated email against the configured primary Super Admin identity.
- Account suspension/restoration responses return the member ID and status, not the member's email.
- Client email addresses and phone numbers are masked in the client list by default. A deliberate reveal control is available when the user needs to view contact details.
- Team collaborator emails, invitation addresses and activity actor emails are masked by default. A deliberate reveal control is available.
- Assigned collaborator emails in task lists are masked.
- Editing a client or team invitation requires the relevant details to be visible in the form. Avoid screenshots while editing private records or while a reveal control is enabled.

## Server-side access controls

- Super Admin Edge Functions have platform JWT verification enabled and independently verify the bearer token with Supabase Auth.
- Administrative functions check the authenticated account against the primary Super Admin identity before using the service-role credential.
- The service-role credential is read from Edge Function environment variables and is not placed in browser code.
- The browser uses a Supabase publishable key. Publishable keys are public application identifiers; Row Level Security and user authentication must protect data access.
- Google Calendar OAuth has JWT verification disabled because its callback must accept Google's unauthenticated redirect. Its handler validates one-time, expiring OAuth state for callbacks and validates the signed-in user for POST actions.

## Browser security headers

The Next.js response configuration adds:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

A strict Content Security Policy has not yet been introduced because it needs a compatibility review with Next.js runtime scripts and Google OAuth.

## Dependency security

- Production dependency audit is part of GitHub Actions.
- Transitive dependency overrides patch the audited PostCSS, Terser, unzipper, Glob and UUID ranges.
- Wrangler is pinned to a patched 4.x release; OpenNext Cloudflare is pinned rather than using `latest`.
- Re-run the dependency audit after dependency changes. Do not use `npm audit fix --force` as a general remediation.

## Remaining manual security action

Supabase Security Advisor currently reports that leaked-password protection is disabled. Enable leaked-password protection in Supabase Authentication settings. This feature checks new passwords against known compromised-password lists. It has not been enabled from this repository integration.

## Verification boundaries

A passing GitHub workflow verifies TypeScript, reminder-worker types, Deno checks for Google Calendar and Super Admin Edge Functions, production dependency audit, and the production Next.js build. It does not by itself confirm that the frontend has been deployed to Cloudflare or that every browser-visible data path has been manually tested.
