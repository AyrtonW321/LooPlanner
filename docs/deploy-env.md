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

## Firebase & Google Cloud Console Checklist (Task 1 — App Check & Quotas)

1. **Create a reCAPTCHA Enterprise web key** in Google Cloud Console for your production domain(s) (and `localhost` if testing locally), and copy the site key into `VITE_RECAPTCHA_SITE_KEY`.
2. **Register the web app in Firebase Console -> App Check** using the **reCAPTCHA Enterprise** provider and paste the same site key.
3. **Register a local debug token (optional):** If testing locally against the real Firebase project, run with `VITE_APPCHECK_DEBUG_TOKEN=true`, copy the token printed to the browser console, and add it under App Check -> Apps -> Manage debug tokens.
4. **Enforce App Check for Firebase AI Logic first:** Enable enforcement on **Firebase AI Logic**, then watch App Check metrics (verified vs. unverified requests) before enforcing App Check on **Cloud Firestore** and **Cloud Storage**.
5. **Set per-user AI Logic rate limits:** In Firebase Console -> AI Logic -> Settings, configure per-user request limits so a single user cannot exhaust your Gemini quota.
6. **Set a Google Cloud budget alert:** In Google Cloud Console -> Billing -> Budgets & alerts, create a low-threshold budget alert (note: `uw-course-planner-b2e70` is on the free Spark plan; still set an alert if billing is ever linked).
