# Deploy Environment & Console Checklist

Keep real keys, DSNs, and tokens in your hosting provider's environment variables or local `.env` (never commit them). Every optional service is a no-op when its env var is omitted or in emulator mode (`VITE_USE_EMULATOR=true`).

## Environment Variables

### Client (`VITE_*`, bundled into the browser)

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_FIREBASE_API_KEY` | Yes | Firebase web app API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Yes | Firebase Auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Yes | Firebase project ID (`uw-course-planner-b2e70`) |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Yes | Firebase messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Yes | Firebase web app ID |
| `VITE_RECAPTCHA_SITE_KEY` | Prod | reCAPTCHA Enterprise site key for Firebase App Check (no-op when omitted or in emulator mode) |
| `VITE_APPCHECK_DEBUG_TOKEN` | Local only | Debug token (`true` or a registered UUID) for local runs against the real Firebase project. Never set in production. |
| `VITE_UW_PROXY_URL` | Prod | Base URL for the UW Open Data proxy (set to `/api/uw` on Vercel). Omit to use the bundled mock catalog. |
| `VITE_SENTRY_DSN` | Prod | Sentry DSN for lazy-loaded web crash reporting (no-op when omitted or in emulator mode). |
| `VITE_SENTRY_ENVIRONMENT` | Optional | Sentry environment tag (defaults to Vite mode, e.g. `production`). |
| `VITE_APP_RELEASE` | Optional | Release tag sent with Sentry events (e.g. git SHA or semver). |
| `VITE_PRIVACY_CONTACT_EMAIL` | Prod | Contact email displayed on `/privacy` for data-deletion requests (falls back to `PRIVACY_CONTACT_EMAIL`). |

### Server-side (`api/uw/[...path].ts` on Vercel — never `VITE_*`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `UWATERLOO_API_KEY` | Prod | UW Open Data API v3 key kept strictly server-side (sent as `X-API-KEY` by `api/uw/[...path].ts`). |
| `FIREBASE_PROJECT_ID` | Prod | Firebase project ID (`uw-course-planner-b2e70`) used to verify signed-in Firebase Auth ID tokens. |
| `FIREBASE_PROJECT_NUMBER` | Prod | Numeric Firebase project number (`990547949409`) used to verify App Check JWTs. |
| `UW_PROXY_ENFORCE_APP_CHECK` | Optional | Defaults to enforced (`true`). Set to `false` temporarily only if deploying before reCAPTCHA Enterprise is configured. |

## Firebase & Google Cloud Console Checklist (Task 1 — App Check & Quotas)

1. **Create a reCAPTCHA Enterprise web key** in Google Cloud Console for your production domain(s) (and `localhost` if testing locally), and copy the site key into `VITE_RECAPTCHA_SITE_KEY`.
2. **Register the web app in Firebase Console -> App Check** using the **reCAPTCHA Enterprise** provider and paste the same site key.
3. **Register a local debug token (optional):** If testing locally against the real Firebase project, run with `VITE_APPCHECK_DEBUG_TOKEN=true`, copy the token printed to the browser console, and add it under App Check -> Apps -> Manage debug tokens.
4. **Enforce App Check for Firebase AI Logic first:** Enable enforcement on **Firebase AI Logic**, then watch App Check metrics (verified vs. unverified requests) before enforcing App Check on **Cloud Firestore** and **Cloud Storage**.
5. **Set per-user AI Logic rate limits:** In Firebase Console -> AI Logic -> Settings, configure per-user request limits so a single user cannot exhaust your Gemini quota.
6. **Set a Google Cloud budget alert:** In Google Cloud Console -> Billing -> Budgets & alerts, create a low-threshold budget alert (note: `uw-course-planner-b2e70` is on the free Spark plan; still set an alert if billing is ever linked).

## Vercel Checklist (Task 2 — UW Open Data Proxy on Free Plan)

Because `uw-course-planner-b2e70` is on the free Firebase Spark plan (where Cloud Functions are unavailable), the UW Open Data proxy is implemented as a Vercel serverless function at `api/uw/[...path].ts` with SPA rewrites in `vercel.json`.

1. **Connect the repo to Vercel** (Framework Preset: Vite, build command `npm run build`, output directory `dist`).
2. **Add all client `VITE_*` variables** above in Vercel -> Project Settings -> Environment Variables, including `VITE_UW_PROXY_URL=/api/uw`.
3. **Add server-only variables** (do NOT prefix with `VITE_`): `UWATERLOO_API_KEY`, `FIREBASE_PROJECT_ID=uw-course-planner-b2e70`, and `FIREBASE_PROJECT_NUMBER=990547949409`.
4. **Authorized domains:** Add your Vercel domain (`*.vercel.app` or custom domain) under Firebase Console -> Authentication -> Settings -> Authorized domains, and allow it in your reCAPTCHA Enterprise key.
5. **Rollout option:** If deploying before reCAPTCHA Enterprise is ready, set `UW_PROXY_ENFORCE_APP_CHECK=false` temporarily, then remove it once App Check is active.

## Sentry Checklist (Task 3 — Error Reporting)

1. **Create a React project in Sentry** (free Developer plan) and copy the DSN into `VITE_SENTRY_DSN`.
2. **Optional tags:** Set `VITE_SENTRY_ENVIRONMENT=production` and `VITE_APP_RELEASE` (e.g. `$VERCEL_GIT_COMMIT_SHA`) in Vercel so crashes map to deploys.
3. **Privacy defaults already enabled in code:** Session replay is disabled, `tracesSampleRate` is `0.1`, request bodies/cookies/auth headers and email/name/grades/plan fields are scrubbed in `src/lib/monitoring.ts`, and only a SHA-256 hashed Firebase UID is attached.
4. **Follow-up (not yet configured):** Upload Vite source maps to Sentry (`@sentry/vite-plugin` with `SENTRY_AUTH_TOKEN` in CI/Vercel) for readable production stack traces.

## Privacy & Account Deletion Follow-ups (Task 4)

1. **Set `VITE_PRIVACY_CONTACT_EMAIL`** in Vercel to your real contact email so `/privacy` renders a working `mailto:` link instead of the `PRIVACY_CONTACT_EMAIL` placeholder.
2. **Follow-up (not yet implemented):** Add a self-serve "Delete account & data" button in `src/pages/profile/AccountCard.tsx` (removing `users/{uid}`, `avatars/{uid}/*`, and calling `deleteUser(user)` after recent-login re-auth) and update `/privacy` once it ships.
