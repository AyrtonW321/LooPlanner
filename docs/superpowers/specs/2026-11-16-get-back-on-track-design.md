# Get Back On Track — Design Spec

Status: DRAFT — grilling in progress. Decisions fill in as answered. No code until user confirms shared understanding.
Branch: `get-back-on-track` (from `ui-updates`).
Modes: caveman ultra, ponytail full.

## Current state (2026-11-16)

- UI refresh committed on `ui-updates`; 7 commits ahead of `main`, unmerged.
- `advisor-service` (Python NLU): Tasks 1–5 of 17 done (scaffold, entities, index, search, encoder; 34 tests). Tasks 6–17 open. Plan: `docs/superpowers/plans/2026-07-27-python-advisor.md`.
- Gemini advisor (`src/lib/advisor/`) still live in frontend.
- Not deployed. `apphosting.yaml`, `firebase.json` present.
- Health: build ok, 50 frontend tests pass, ESLint 12 warnings, React Doctor 64/100.
- Largest pages: `profilepage.tsx` 526, `timetable.tsx` 510, `planner/terms.tsx` 380 lines.
- Untested end-to-end: real auth, Firestore writes, live UW API.
- Graphify graph refreshed on branch.

## Workstreams

1. Deploy v1 (merge, e2e check, host)
2. Refactor + file organization
3. UI changes
4. Finish advisor-service (Tasks 6–17)

## Decisions

| # | Question | Decision |
|---|----------|----------|
| 1 | Workstream order | Refactor + UI (B) → advisor-service (A) → deploy (C). |
| 2 | Refactor depth | Reorganize + rename + delete dead files + split big pages into components/hooks. No data-layer redesign. Behavior unchanged. |
| 3 | Folder layout | Keep layers (pages/components/lib). Group lib into data/, catalog/, prereq/, schedule/ subfolders. Page-specific pieces in pages/<page>/. |
| 4 | File naming | PascalCase for component/page .tsx; camelCase for .ts modules/hooks; shadcn ui/ stays lowercase. Case-only renames via two-step git mv. |
| 5 | Workers | 3 parallel: Opus 5.5 (main, big changes), Sonnet 5.5 subagent (medium), Haiku subagent (renames, small fixes). Overrides CLAUDE.md "no subagents" rule for this work. |
| 6 | Worker coordination | Phase 1: Haiku alone does all renames/moves, build verified. Phase 2: 4 editors on disjoint owned files, one checkout. Opus: profilepage, timetable. Sonnet: planner/terms, courseinfo, login/onboarding. Codex: login/register, login/login, dashboard, planner/coop, planner/completed, planner/mydegree. Haiku: lint + small fixes in components/, courses, unowned rest. Excluded: advisor.tsx + lib/advisor/ (rewritten in advisor phase). Pages under ~250 lines split only if obvious separable piece. |
| 7 | UI changes | Deferred. User supplies list after remaining questions; grilled separately. |
| 8 | Verification gate | After each phase: build + test + lint, plus browser smoke pass on dev server (all routes load, no console errors, add-course/timetable/profile-save flows). New unit test only for extracted hooks with real new logic. |
| 9 | Smoke-test data | Firebase emulators (Auth + Firestore) behind VITE_USE_EMULATOR flag; test account in emulator only. No prod writes. |
| 10 | Commits | One commit per logical step, each passing the gate. Workers never commit; main thread commits after gate. No merge to main until the branch's whole workstream is done. No push without user OK. |
| 11 | Branches | One branch per workstream; workers share the active branch. get-back-on-track (refactor+UI) merges to main --no-ff when done, bringing ui-updates commits. Advisor branch then cut fresh from main. Deploy from main after advisor merges. |
| 12 | Advisor plan | Re-grill July design (docs/superpowers/specs/2026-07-27-python-advisor-design.md) decision by decision; user expects most to hold. Step 0: rebuild index for current term. |
| 13 | Advisor constraints | Unchanged from July: Python (learning goal), zero recurring cost, no third-party LLM (Gemini = last resort, avoid), slow cold starts OK. |
| 14 | Gemini code | Delete (July Task 16). Keyword fallback covers service downtime. Recoverable from git 587e357. |
| 15 | Intent taxonomy | Keep July 6 intents as-is. coop_planning deferred to v2. |
| 16 | Codex (ChatGPT) | 4th editing worker via Orca, own owned file list, same rules as others (no commits; main thread commits after gate). Bills ChatGPT plan. |
| 17 | Classifier | Keep July design: frozen MiniLM + linear head, ~40 examples/intent, <0.5 confidence -> out_of_scope, gate macro F1 >= 0.85 and out_of_scope recall >= 0.90. |
| 18 | Training data | Codex drafts all ~240 examples; user edits a subset (UW slang/phrasing), not all. |
| 19 | Advisor hosting + failure | Keep July: HF Spaces free Docker, /health warmup on mount, 8s timeout -> keyword fallback, 1-500 chars, 4KB body, 30 req/min/IP, CORS Firebase+localhost, no user text in logs, fail-fast startup. Re-check HF free terms at Task 10; fallback Render/Fly free. |
| 20 | Advisor scope | v1 = July v1 (6 intents, regex entities, semantic search, TS templates, two-turn lastContext, keyword fallback, Gemini deleted). v2 constraint slots + solver deferred until real use justifies. |
| 21 | Frontend host | Vercel (free). Needs: vercel.json SPA rewrite to /index.html, VITE_* env vars in Vercel project, Vercel domain added to Firebase Auth authorized domains and advisor CORS list. Delete unused apphosting.yaml. Verify firestore.rules owner-only on users/{uid} before go-live. |
| 22 | Domain | Free *.vercel.app subdomain. Custom domain later = add to Auth domains + CORS only. |
| 23 | CLAUDE.md | Refactor final commit updates architecture paths to new layout and replaces "never subagents" rule with "parallel workers only on disjoint owned file lists; main thread commits". |
| 24 | UI: landing hierarchy | homepage.tsx: stronger hierarchy. "University of Waterloo" eyebrow bold + larger + gold; headline keeps size, key word in gold; feature card titles bolder. Font sizes otherwise unchanged. |
| 25 | UI: light-theme gold | Light theme only: gold too washed (active nav, avatar = --brand-soft) and too dark (buttons, progress = --primary/--brand). Brighten/saturate light tokens in index.css :root. .dark untouched. Text-on-white gold keeps >= 4.5:1 contrast. |
| 26 | UI: notifications | Remove AlertBar banner from page. Toolbar bell button (before theme toggle) with red count badge on corner (cap 9+); click opens dropdown listing alerts, each links to fix. Hidden badge when 0. |
| 27 | UI: advisor launcher | Floating circle button bottom-right, same Sparkles icon, no title text. Occasional speech-bubble teaser beside it. Click opens chat popup panel bottom-right (full-screen sheet on mobile), not a page. /app/advisor route redirects to /app; sidebar advisor item opens popup; dashboard advisor teaser card removed. |
| 28 | Degree planner big change | Deferred; separate grilling after this plan. |

## Open questions

- Deadline driving priority? (unanswered)
- Degree planner big change (user to describe after refactor+UI plan)
