# Refactor + UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reorganize and split the React codebase without changing behavior, then ship four UI changes (landing hierarchy, light-theme gold, toolbar notification bell, floating advisor popup).

**Architecture:** Keep the pages/components/lib layers; group `src/lib` into `data/`, `catalog/`, `prereq/`, `schedule/`. Big pages split into a `pages/<page>/` folder holding the page plus its pieces. Four workers (Opus main thread, Sonnet subagent, Haiku subagent, Codex via Orca) edit disjoint owned file lists on one checkout; only the main thread commits, after the gate passes.

**Tech Stack:** React 19 + TypeScript + Vite, Tailwind v4 (CSS-first, `src/index.css`), shadcn `src/components/ui/*`, Firebase Auth/Firestore/Storage, vitest.

**Spec:** `docs/superpowers/specs/2026-11-16-get-back-on-track-design.md` (decisions 1–11, 23–27)

## Global Constraints

- Branch `get-back-on-track`. No merge to `main` until this whole plan is done. No push without user OK.
- Behavior unchanged during Phases 1–2: no logic edits, only moves, renames, extractions.
- Naming: PascalCase `.tsx` for components/pages; camelCase `.ts` for modules/hooks; `src/components/ui/*` stays lowercase.
- Case-only renames: `git mv a.tsx tmp.tsx && git mv tmp.tsx A.tsx` (Windows/OneDrive is case-insensitive).
- Do not add `onSnapshot`/`getDoc` for user data; slices go through `useUserDoc()` (CLAUDE.md).
- Reuse `src/lib/ui.ts` tokens and `src/components/ui/*`; no new dependencies.
- Excluded from Phases 1–2 edits beyond import-path fixes: `src/pages/advisor.tsx`, `src/lib/advisor/*` (rewritten in advisor workstream).
- Workers never commit, never touch files outside their owned list. Need a file you don't own → stop, report to main thread.
- Light theme only for gold changes: never edit `.dark { … }` blocks.
- Gate (run by main thread after every task): `npm run build` exit 0, `npm run test` all pass, `npm run lint` 0 errors and warnings ≤ 12 (Phase 2 drives it down), browser smoke pass on emulator (Task 1).

## Review Focus

- Signed-in user with 0 alerts: bell renders with no badge, dropdown shows "You're all caught up" — Task 7 test `badgeLabel(0) === ""`.
- 10+ alerts: badge reads `9+`, not overflowing the circle — Task 7 test `badgeLabel(12) === "9+"`.
- Old bookmark to `/app/advisor`: lands on `/app` with popup open, not a 404/redirect-to-`/` — Task 8 smoke step.
- Advisor popup open on a phone (375px): full-screen, closable, no horizontal scroll, launcher not covering the composer — Task 8 smoke step.
- Gold text (`text-gold`) on white after Task 6 still reads ≥ 4.5:1 — Task 6 contrast check step.

---

## Phase 0 — Main thread (Opus), sequential

### Task 1: Firebase emulators for local smoke testing

**Files:**
- Modify: `firebase.json` (add `emulators` block)
- Modify: `src/lib/firebase.ts`
- Modify: `.env.example` (document flag), `package.json` (script)
- Create: `docs/smoke-test.md`

**Interfaces:**
- Produces: `VITE_USE_EMULATOR=true` env flag; `npm run emulators` script; smoke checklist used by every gate.

- [ ] **Step 1:** Add to `firebase.json`: `"emulators": { "auth": {"port": 9099}, "firestore": {"port": 8080}, "storage": {"port": 9199}, "ui": {"enabled": true} }`.
- [ ] **Step 2:** In `src/lib/firebase.ts`, after the `getStorage` line: if `import.meta.env.VITE_USE_EMULATOR === "true"`, call `connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true })`, `connectFirestoreEmulator(db, "127.0.0.1", 8080)`, `connectStorageEmulator(storage, "127.0.0.1", 9199)`.
- [ ] **Step 3:** Add script `"emulators": "firebase emulators:start --only auth,firestore,storage --project demo-uw-planner"` (`demo-` project id = offline-only, can never touch prod).
- [ ] **Step 4:** Write `docs/smoke-test.md`: start emulators + `VITE_USE_EMULATOR=true npm run dev`; register test user; finish onboarding; visit every route in `src/App.tsx`; add a course in planner terms, add a section on timetable, save profile; console has no errors.
- [ ] **Step 5:** Run the checklist once on current code. Expected: all routes load, flows work. Record baseline.
- [ ] **Step 6:** Gate, then commit `chore: firebase emulators for local smoke tests`.

---

## Phase 1 — Haiku alone (all others idle)

### Task 2: Move lib into subfolders + rename files

**Files (moves; update every importer):**
- `src/lib/data/`: `userDoc.tsx`, `profile.ts`, `degreePlan.ts`+test, `completed.ts`+test, `coop.ts`
- `src/lib/catalog/`: `uwapi.ts`, `uwflow.ts`, `catalog.ts`, `cache.ts`, `courses.ts`
- `src/lib/prereq/`: `prereqParser.ts`+test, `requirements.ts`+test, `usePrereq.ts`, `record.ts`+test
- `src/lib/schedule/`: `timetable.ts`, `schedules.ts`, `conflicts.ts`+test, `ics.ts`+test, `questImport.ts`+test
- Stay at `src/lib/`: `firebase.ts`, `errors.ts`+test, `ui.ts`, `utils.ts`, `alerts.ts`+test, `advisor/`
- Renames: `components/navbar.tsx`→`NavBar.tsx`; `pages/homepage.tsx`→`HomePage.tsx`, `mainpage`→`MainPage`, `dashboard`→`Dashboard`, `courses`→`CoursesPage`, `courseinfo`→`CourseInfoPage`, `timetable`→`TimetablePage`, `profilepage`→`ProfilePage`, `advisor`→`AdvisorPage`; `pages/login/{login,register,onboarding}`→`{Login,Register,Onboarding}`; `pages/planner/{completed,coop,mydegree,terms}`→`{CompletedPage,CoopPage,MyDegree,PlannerTerms}`.
- Delete: `src/assets/react.svg` (confirm unused with grep first).

- [ ] **Step 1:** `git mv` each file (two-step for case-only). Fix imports, including `lazy(() => import(...))` paths in `src/App.tsx` and relative imports inside moved files.
- [ ] **Step 2:** `grep -rn "lib/\(userDoc\|profile\|degreePlan\|completed\|coop\|uwapi\|uwflow\|catalog\|cache\|courses\|prereqParser\|requirements\|usePrereq\|record\|timetable\|schedules\|conflicts\|ics\|questImport\)\"" src` → expected: no hits with old flat paths.
- [ ] **Step 3:** Gate. Expected: build 0, 50 tests pass, same lint count, smoke pass.
- [ ] **Step 4:** Main thread commits `refactor: group lib into subfolders and PascalCase page files` (pure moves; `git diff -M --stat` shows renames).

---

## Phase 2 — Parallel splits (4 workers, owned files only)

Split rule: extract presentational sections to components and stateful logic to `use*` hooks inside `pages/<page>/`. A page under ~250 lines splits only where one piece is clearly separable. New unit test only for an extracted hook containing real logic (not pure wiring). Each task ends with the gate; main thread commits per task.

### Task 3 (Opus): split ProfilePage and TimetablePage
**Owns:** `src/pages/ProfilePage.tsx` → `src/pages/profile/*`; `src/pages/TimetablePage.tsx` → `src/pages/timetable/*`; `src/App.tsx` import lines for these two only.
- [ ] Each page file ≤ ~200 lines after split; sections (e.g. account, program, data import/export; calendar, section picker, saved schedules) become components.
- [ ] Fix the profile "password field outside form" advisory (wrap password inputs in a `<form>`).
- [ ] Gate → commit `refactor(profile,timetable): split into page folders`.

### Task 4 (Sonnet): split PlannerTerms, CourseInfoPage, Onboarding
**Owns:** `src/pages/planner/PlannerTerms.tsx` → `src/pages/planner/terms/*`; `src/pages/CourseInfoPage.tsx` → `src/pages/courseinfo/*`; `src/pages/login/Onboarding.tsx` (+ `src/pages/login/onboarding/*`); matching `src/App.tsx` import lines.
- [ ] Drag-and-drop behavior in terms unchanged (smoke: drag a course between terms).
- [ ] Gate → commit `refactor(planner,courseinfo,onboarding): split large pages`.

### Task 5 (Codex via Orca): medium pages
**Owns:** `src/pages/login/Register.tsx`, `src/pages/login/Login.tsx`, `src/pages/Dashboard.tsx`, `src/pages/planner/{CoopPage,CompletedPage,MyDegree}.tsx`, and any new files beside them.
- [ ] Split only obvious separable pieces; shared login/register form bits may go to `src/pages/login/AuthFields.tsx`.
- [ ] Gate → commit `refactor(auth,dashboard,planner): tidy medium pages`.

### Task 5b (Haiku): lint + small fixes
**Owns:** `src/components/*` (not `ui/`), `src/pages/CoursesPage.tsx`, `src/pages/MainPage.tsx`, `src/pages/HomePage.tsx`, `src/pages/planner/{PlannerLayout,RequirementsAside}.tsx`, `src/lib/**` except `advisor/`.
- [ ] `npm run lint` warnings in owned files → 0, no behavior change.
- [ ] Gate → commit `chore: clear lint warnings`.

Phase 2 exit: lint warnings repo-wide reported; CLAUDE.md updated (Task 10).

---

## Phase 3 — UI changes (parallel, new owned lists)

### Task 6 (Haiku): light-theme gold
**Owns:** `src/index.css` `:root { … }` block only.
- [ ] **Step 1:** Light tokens: `--primary: #f2b01e`, `--primary-foreground: #1f1700`, `--brand: #b07800` (progress fill + gold text), `--brand-hover: #8f6100`, `--brand-soft: #fde49a`, `--accent-foreground: #6b4800`. `.dark` untouched.
- [ ] **Step 2:** Contrast check with a node one-liner (WCAG relative luminance): `--brand` text on `#ffffff` and on `--brand-soft` must be ≥ 4.5:1; `--primary-foreground` on `--primary` ≥ 4.5:1. If `--brand` fails, darken `--brand` in 4% steps until it passes; report final values.
- [ ] **Step 3:** Screenshot dashboard light (Overview nav, avatar, Open Degree Planner, progress bar) + dark (unchanged) and send to user for approval of the exact shades.
- [ ] Gate → commit `style(ui): brighter gold in light theme`.

### Task 7 (Sonnet): notification bell
**Owns:** create `src/components/NotificationBell.tsx`; modify `src/lib/alerts.ts` (add helper) and `src/lib/alerts.test.ts` (add cases). Does NOT touch `NavBar.tsx` or `MainPage.tsx` (Task 8 owns both and mounts the bell).
**Interfaces:** Produces `export function badgeLabel(count: number): string` in `src/lib/alerts.ts`; `export default function NotificationBell()` (no props; reads `useAlerts()`).
- [ ] **Step 1 (test):** in `alerts.test.ts`: `badgeLabel(0) === ""`, `badgeLabel(1) === "1"`, `badgeLabel(9) === "9"`, `badgeLabel(12) === "9+"`. Run → FAIL.
- [ ] **Step 2:** Implement `badgeLabel`. Run → PASS.
- [ ] **Step 3:** `NotificationBell`: `lucide-react` `Bell` icon button styled like `.theme-toggle`; red badge (`bg-destructive text-white`, top-right corner, `min-w-[18px] h-[18px] rounded-full text-[10px]`) only when label non-empty; `aria-label={\`Notifications, ${count} unread\`}`. Uses `src/components/ui/dropdown-menu.tsx`; items = each alert's dot + title + detail, `Link to={a.to}`; empty state "You're all caught up". Reuse `KIND_DOT` styling from old AlertBar.
- [ ] Report done; main thread runs Task 8 Step 4b, then gate → commit `feat(ui): toolbar notification bell replaces alert banner`.

### Task 8 (Opus): advisor popup launcher
**Owns:** create `src/components/advisor/AdvisorChat.tsx`, `AdvisorLauncher.tsx`, `AdvisorContext.tsx`; modify `src/pages/AdvisorPage.tsx` (becomes thin or removed), `src/pages/MainPage.tsx`, `src/App.tsx` (advisor route), `src/pages/Dashboard.tsx` (remove teaser card only), `src/components/NavBar.tsx` (sidebar advisor item + mounting the bell), delete `src/components/AlertBar.tsx`.
**Interfaces:** Produces `useAdvisorPopup(): { open: boolean; setOpen(v: boolean): void }` from `AdvisorContext.tsx` (`AdvisorProvider` wraps MainPage content); `AdvisorChat` = current advisor page body (messages, composer, starters, sessionStorage) with no page chrome.
- [ ] **Step 1:** Move chat body from AdvisorPage into `AdvisorChat` unchanged (still Gemini-backed until advisor workstream).
- [ ] **Step 2:** `AdvisorLauncher`: `fixed bottom-6 right-6 z-40` 56px gold circle, `Sparkles` icon, `aria-label="Open academic advisor"`. Teaser bubble left of it: "Ask me about your degree", shown once per session (sessionStorage key `advisor-teaser-seen`) 3s after mount, auto-hides after 6s, dismiss ×, hidden under `prefers-reduced-motion` animation only (still shows statically). Click → panel `fixed bottom-24 right-6 w-[380px] h-[560px] max-h-[calc(100vh-8rem)]` card with header (title + close), `AdvisorChat` inside; Escape closes; focus moves into composer on open and back to launcher on close. `< 640px`: use `src/components/ui/sheet.tsx` side="bottom" full-height instead.
- [ ] **Step 3:** MainPage: remove `<AlertBar />`, wrap in `AdvisorProvider`, render `<AdvisorLauncher />`.
- [ ] **Step 4:** App.tsx: `advisor` route → element that calls `setOpen(true)` and `<Navigate to="/app" replace />`. NavBar sidebar advisor item → button calling `setOpen(true)`. Dashboard: delete "AI Advisor teaser" card, let the grid reflow.
- [ ] **Step 4b (after Task 7 reports done):** NavBar toolbar: insert `<NotificationBell />` before `<ThemeToggle />`; `git rm src/components/AlertBar.tsx`.
- [ ] **Step 5:** Smoke: launcher visible on every `/app/*` route; `/app/advisor` opens popup on `/app`; 375px viewport full-screen and closable; chat survives close/reopen.
- [ ] Gate → commit `feat(ui): floating advisor launcher with chat popup`.

### Task 9 (Codex via Orca): landing page hierarchy
**Owns:** `src/pages/HomePage.tsx` only.
- [ ] "University of Waterloo" eyebrow: `font-semibold`, ~14–15px, `tracking-[0.12em]`, `text-gold`, preceded by a small gold bar or the "W." mark used in the sidebar.
- [ ] Headline: same size; `font-semibold`; "clarity." wrapped in `text-gold`.
- [ ] Feature cards: title `font-semibold text-base`, small lucide icon each (`ListChecks`, `GitBranch`, `CalendarDays`).
- [ ] Sign-in CTA stays the most prominent element; "Create an account" becomes a secondary outlined button.
- [ ] Screenshot light + dark for user approval. Gate → commit `style(home): stronger visual hierarchy on landing`.

---

## Phase 4 — Main thread close-out

### Task 10: Docs + final review
- [ ] Update `CLAUDE.md`: new lib paths, pages folders, replace "NEVER spin up subagents…" with "Parallel workers only on disjoint owned file lists; main thread commits after the gate."
- [ ] `graphify update .`
- [ ] Full gate + full smoke checklist in light and dark at 1440px and 375px.
- [ ] Commit `docs: update CLAUDE.md for new layout and worker rules`.
- [ ] Report to user; ask approval to merge `get-back-on-track` → `main` with `--no-ff` (decision 11). Degree-planner change grilled next.
