# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).

## Documentation

Always use Context7 for library/API documentation, code generation, setup, or
configuration steps — without being asked.

## Commands

- `npm run dev` — Vite dev server
- `npm run build` — `tsc -b && vite build` (typecheck then build; build fails on type errors)
- `npm run lint` — ESLint over the whole repo
- `npm run test` — `vitest run` (all tests, single pass)
- Single test file: `npx vitest run src/lib/alerts.test.ts`
- `npm run doctor` — `react-doctor` diagnostics (lint/a11y/bundle/architecture)
- `npm run emulators` + `npm run dev:emulator` — local Firebase emulators (`demo-uw-planner`, never touches prod). Start `npm run emulators`, then `vite --mode emulator --port 5174` with `VITE_FIREBASE_API_KEY=fake` (and `VITE_UW_PROXY_URL=/api/uw` to exercise the local proxy fixtures), sign in with a seeded emulator account, and verify screens in both 1440px and 375px viewports.

Tests live next to the module they cover (`foo.ts` / `foo.test.ts`) under `src/lib/`.

### File layout and naming

- `src/lib/` is grouped by domain: `data/` (Firestore slices), `catalog/` (UW API + cache + offering seasons), `prereq/` (parsing, requirements, record, degree audit), `schedule/` (timetable, conflicts, plan load, ics, Quest import). `firebase`, `errors`, `ui`, `utils`, `alerts`, `appCheck`, `monitoring`, and `advisor/` stay at the top level.
- `.tsx` files are PascalCase, `.ts` files camelCase; `src/components/ui/` (shadcn) stays lowercase.
- Big pages stay at their route path; pieces extracted from them live in a sibling folder named after the page (e.g. `pages/TimetablePage.tsx` + `pages/timetable/`).

## Architecture

React + TypeScript + Vite SPA (Tailwind v4, CSS-first config in `src/index.css`, no `tailwind.config.*`) hosted on **Vercel** (`vercel.json` rewrites non-`/api/*` routes to `/index.html`), paired with:

- **Firebase** (Auth, Firestore, Storage, AI Logic, App Check via reCAPTCHA Enterprise on the free Spark plan — no Cloud Functions). App Check is initialized in `src/lib/firebase.ts` via `src/lib/appCheck.ts` (disabled in emulator mode; debug tokens honored only in Vite `DEV`).
- **Vercel serverless UW Open Data proxy** (`api/uw/[...path].ts`, `api/_lib/firebaseJwt.ts`): keeps `UWATERLOO_API_KEY` strictly server-side, validates an allowlist (`src/lib/catalog/uwProxyPath.ts`), verifies Firebase Auth ID tokens (RS256 against Google JWKS with key-rotation refresh; emulator tokens rejected when `VERCEL_ENV=production`) and App Check JWTs, applies best-effort per-uid rate limiting (`60 req/min`), caps its in-memory cache at 500 entries (plus 5-minute 404 caching), and enforces a 10-second upstream timeout. `vite.config.ts` mirrors this route for `vite --mode emulator`.
- **Sentry web monitoring** (`src/lib/monitoring.ts`, `src/lib/sentryClient.ts`): lazy-loaded when `VITE_SENTRY_DSN` is set outside emulator mode, with PII scrubbing, hashed user IDs, session replay off, and `build.sourcemap: "hidden"` in `vite.config.ts`.

### Single-document data model (the load-bearing pattern)

All per-user app state — profile, degree plan, timetable, completed courses/grades, co-op plan, saved schedules, locked terms — lives in **one Firestore document**, `users/{uid}`. `src/lib/data/userDoc.tsx` opens a single `onSnapshot` on that document and exposes it via a `UserDocProvider` context (`useUserDoc()`).

Every feature-specific hook (`useProfileMeta`, `useDegreePlan`, `useTimetable`, `useCompleted`, `useCoopPlan`, `useSchedules`, etc.) reads a slice of that same snapshot and writes back through `update()`, which merges into the one document. **Do not add a new `onSnapshot`/`getDoc` call for user data** — add a new slice/hook on top of `useUserDoc()` instead, or the app will regress to N redundant listeners.

### Course catalog layer

- `src/lib/catalog/uwapi.ts` — thin client for the UW Open Data API v3 (terms, subjects, courses, schedules).
- `src/lib/catalog/catalog.ts` — maps raw API responses into the app's domain types (`Course`/`Section`/`Meeting` from `src/lib/catalog/courses.ts`), and falls back to a small hardcoded `COURSES` mock set when no API key is configured (`USE_API` flag). This is the layer pages should import from, not `uwapi.ts` directly.
- `src/lib/catalog/cache.ts` — generic localStorage TTL cache used to avoid re-hitting the UW API every session.

### Prerequisite system

- `src/lib/prereq/prereqParser.ts` — parses UW's free-text requirement strings (e.g. "Prereq: CS 135 or CS 145; Antireq: ...") into structured `PrereqClause[]` (AND-of-OR groups).
- `src/lib/prereq/requirements.ts` — hand-curated `PREREQS` fallbacks (used only when the catalog text yields no rule), plus per-program requirement definitions used by the degree audit.
- `src/lib/prereq/usePrereq.ts` — builds a term-wide prereq index once (forward prereqs + reverse "leads to" edges) and caches it in a module-level variable across renders.
- `src/lib/prereq/record.ts` — derives passed/failed course sets from the combination of degree-plan course grades and standalone completed-course entries (a course can be both planned-with-a-grade and separately marked completed; this reconciles them).
- `src/lib/alerts.ts` — pure `computeAlerts()` (tested directly) plus a `useAlerts()` hook wrapper, surfacing things like "missing grade" or "failed course needs a retake" in the toolbar `NotificationBell`. This split (pure function + thin hook) is the pattern to follow for any new derived-state logic that needs unit tests.

### AI Advisor (`src/lib/advisor/`, `src/components/advisor/`)

The advisor is a floating popup, not a page: `AdvisorLauncher` (bottom-right button + chat panel, full screen under 640px) is mounted by `MainPage`, and `useAdvisorPopup()` (from `AdvisorContext.ts`) opens it from anywhere under `/app`. `/app/advisor` just opens the popup and redirects to `/app`.

Uses the **Firebase AI Logic client SDK** (`firebase/ai`) directly from the browser — there is no custom backend/Cloud Function proxy for this.

- `tools.ts` declares Gemini `FunctionDeclaration[]` and a matching executor hook that wires each tool to existing read hooks (`useProfileMeta`, `useDegreePlan`, catalog/prereq lookups, etc.), so the model can only query state through the same data layer the UI uses.
- `agent.ts` runs the conversation turn loop: send the user message, handle any `functionCalls` in the response by invoking the matching tool, feed results back, repeat until the model returns text (bounded by a max-rounds guard).

### Routing (`src/App.tsx`)

All routes are `React.lazy`-loaded. Everything under `/app` is nested inside `MainPage` (layout: NavBar + `<Outlet>` + advisor launcher); `/app/planner/*` has its own nested layout (`PlannerLayout`). Unknown routes redirect to `/`.

### UI tokens

`src/lib/ui.ts` centralizes shared className strings (`cardSurface`, `inputSurface`, `primaryButton`, `subtleButton`, heading/body text styles, etc.) that reference the theme tokens and the `.glass` surface defined in `src/index.css`. Light/dark colours are CSS variables in `:root` / `.dark` there (gold for text is `--brand`, bright gold fills are `--primary`). Reuse these tokens rather than re-writing the glass/border/blur classes inline.

## Execution Rules
- Parallel workers are allowed (main thread, Sonnet/Haiku subagents, Codex), but each owns a disjoint list of files for the phase; no two workers edit the same file.
- Workers never run git checkout/switch/stash/reset/add/commit/push. Only the main thread commits, after the gate (`npm run build`, `npm run test`, `npm run lint`, emulator smoke test) passes.
- Always run the full gate above before a commit. Between commits, run only the checks the change needs. Keep output short: show failures and a one-line summary, not full logs.
- Scope changes to specific components/pages rather than whole-repo refactors in a single prompt.