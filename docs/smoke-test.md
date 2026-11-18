# Smoke test (local, Firebase emulators)

Never touches production: emulator mode forces project id `demo-uw-planner` (demo- ids are offline-only).

## Run
1. `npm run emulators` (Auth 9099, Firestore 8080, Storage 9199, UI http://127.0.0.1:4000)
2. `npm run dev:emulator` (loads `.env.emulator`, sets `VITE_USE_EMULATOR=true`)
   - Preview configs: `emulators`, `dev-emulator` (port 5174) in `.claude/launch.json`.

## Test account (emulator only)
- Email `smoke@test.local`, password `Smoke#Test1`. Register at `/register` after each emulator restart (emulator data is wiped on stop).
- Skip onboarding by seeding the profile (owner bypass header `Authorization: Bearer owner`):
  - uid: `POST http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-uw-planner/accounts:query` body `{}`
  - seed: `PATCH http://127.0.0.1:8080/v1/projects/demo-uw-planner/databases/(default)/documents/users/<uid>` with fields faculty, program, coop, gradTerm, gradYear, currentTerm (updateMask per field).

## Checklist
- [ ] Every route loads, no error boundary: `/`, `/login`, `/register`, `/onboarding`, `/app`, `/app/courses`, `/app/courses/CS%20136`, `/app/advisor`, `/app/planner`, `/app/planner/degree`, `/app/planner/completed`, `/app/planner/coop`, `/app/profile`, `/app/timetable` (lazy routes: allow ~5s on cold load)
- [ ] Console: no errors
- [ ] Planner: add a course to a term, drag it to another term
- [ ] Timetable: add a section, save schedule
- [ ] Profile: click edit on display name, save, reload, value persists
- [ ] Light + dark theme; 1440px and 375px widths

## Baseline (2026-11-17, get-back-on-track @ c4f7515, before refactor)
- All 10 `/app/*` routes load, 0 console errors.
- build ok, 50/50 tests, lint 0 errors / 12 warnings.
