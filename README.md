# AgentGuard

AgentGuard is a privacy control center for personal AI agents. The premium Next.js dashboard is connected to authenticated server routes and a dedicated Supabase PostgreSQL backend. It does not use browser local storage for application state.

## What is implemented

- Supabase Auth email/password sessions, Google sign-in architecture, and session-refresh middleware.
- User-scoped agents, rules, privacy settings, activity events, recipients, approvals, and integration-credential records.
- Server-side permission checks, per-action spending limits, monthly authorized-purchase budgets, deletion review, new-recipient approvals, and a global kill switch.
- SHA-256-only virtual gateway keys, one-time plaintext key display, key rotation, and revocation.
- AES-256-GCM encrypted Google OAuth token envelopes in server-only database columns.
- Authenticated redaction using the signed-in user's saved privacy settings.
- An MCP JSON-RPC endpoint with `initialize`, `tools/list`, and `tools/call`.
- Automated authorization, permission, redaction, approval, and gateway-blocking unit tests.

The gateway is an **authorization gateway**, not a provider proxy. `agentguard.perform_action` returns a decision and explicitly reports `externalActionExecuted: false`; it does not send email, delete files, make purchases, or call Gmail/Calendar/Drive. Activity rows are real authorization/audit decisions, not evidence that an external action completed. The packaging page is a preview and billing is not connected.

## Run locally

```bash
npm install
cp .env.example .env.local
# Fill in a dedicated Supabase project and server-only values in .env.local.
npm run dev
```

Open `http://localhost:3000`. The service-role key and `AGENTGUARD_ENCRYPTION_KEY` must remain server-only. Do not commit `.env.local` or any credentials.

Apply `supabase/schema.sql` to the new AgentGuard project before using authenticated data routes. The schema enables user-level Row Level Security, grants browser roles read access only to non-secret tables, and keeps gateway keys and encrypted integration credentials inaccessible to `anon` and `authenticated` roles. It was designed for a new project; do not apply it to `EduPilot-Staging` or another existing project.

## Configuration

Copy `.env.example` and set:

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or the legacy anon-key fallback).
- `SUPABASE_SERVICE_ROLE_KEY` for server-authorized writes.
- `AGENTGUARD_ENCRYPTION_KEY` as 32 random bytes encoded as 64 hex characters or base64.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and optionally `GOOGLE_REDIRECT_URI` / `GOOGLE_OAUTH_SCOPES` for direct Google Workspace OAuth.

Supabase Google sign-in is a separate provider setting from direct Google Workspace OAuth. Both require the appropriate provider configuration in their respective consoles. No Google credentials are included in this repository.

## API and MCP

Authenticated dashboard routes include `/api/bootstrap`, `/api/agents`, `/api/rules`, `/api/privacy`, `/api/kill-switch`, `/api/approvals`, `/api/guard`, `/api/gateway`, and `/api/redact`. Browser privacy objects are not trusted by `/api/redact`; it loads saved settings from the authenticated user's database record.

For MCP, send JSON-RPC 2.0 requests to `/api/mcp`. Use either a Supabase session cookie or:

```text
Authorization: Bearer ag_live_...
```

The virtual key is shown once when an MCP agent is registered or its key is rotated. Only its hash and safe prefix are persisted. A virtual key is bound to its agent; user-session requests must own the requested agent.

## Verification

```bash
npx tsc --noEmit
npm test
npm run build
```

The unit tests use explicit test doubles only under `tests/`; application runtime code does not contain fake integrations or fabricated provider events. Cloud RLS and OAuth behavior still require verification against the configured dedicated project and provider consoles; a local unit-test pass is not a production-security certification.

## Vercel deployment

`vercel.json` uses `npm ci` and `npm run build`; Vercel auto-detects the Next.js framework. Create a dedicated AgentGuard Vercel project linked to `reyyanking110/AgentGuard`, then add these variables for the required environments:

- `NEXT_PUBLIC_SUPABASE_URL` (plain/public)
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (plain/public)
- `SUPABASE_SERVICE_ROLE_KEY` (secret/sensitive, server-only)
- `AGENTGUARD_ENCRYPTION_KEY` (secret/sensitive, 32 random bytes encoded as hex or base64)

`SUPABASE_SECRET_KEY` is supported as a fallback for the service-role variable. Never create these server-only values with a `NEXT_PUBLIC_` prefix. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` as secrets only if direct Google Workspace OAuth is required; `GOOGLE_REDIRECT_URI` and `GOOGLE_OAUTH_SCOPES` are optional.

After deployment, set the Supabase Auth site URL to the deployed origin and add the deployment callback URLs to the Auth redirect allow list. For direct Google OAuth, set `GOOGLE_REDIRECT_URI` to `https://<deployment-host>/api/integrations/google/callback` and register the same URI in Google Cloud Console. Email confirmation requires a working SMTP configuration; do not enable auto-confirm merely to bypass it.

## Cloud status

A dedicated Supabase project named `AgentGuard-App` was created with project reference `hdtrtdthtmfchjzbxnld`. Migration `agentguard_backend_schema` is applied. Database metadata checks confirmed RLS on all nine AgentGuard tables plus least-privilege browser access to non-secret records. A rolled-back two-user transaction also verified own-row visibility, cross-user denial, and secret-table privilege denial; follow-up checks confirmed no test users or agents remained. `EduPilot-Staging` was not modified.

Application server credentials, Google provider credentials, and a deployed Vercel target still need to be configured securely. Live Auth/OAuth and end-to-end provider behavior have not been verified; the local unit/build checks are not a production-security certification.
