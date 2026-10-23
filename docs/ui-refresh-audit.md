# UI refresh audit

The existing Graphify report and graph queries identified the app shell, course catalog, degree-planning, timetable, profile, and advisor areas. The refresh preserves their route structure and domain logic.

## Changes

- Persistent light/dark appearance with Waterloo gold, black, white, and neutral surfaces.
- Fixed desktop sidebar; compact top toolbar with catalog search and appearance switch; mobile navigation drawer.
- Shared opaque cards, readable dropdowns, semantic text/border tokens, and theme-aware status colors across existing pages.
- Wider course cards, clearer code/title hierarchy, consistent footers, and actionable empty-search state.
- Planner tabs and responsive term grids, visible course-picker text inputs, and readable calendar event colors.
- Keyboard skip link, labeled controls, reduced-motion support, and retained public canvas/progress/dropdown animations.

## Validation

- Production build passes.
- 50 tests across 10 suites pass.
- ESLint: no errors; 12 existing warnings.
- React Doctor changed scope: 64/100, no reported changed-code issues; unchanged across the two checks. Scope compares against origin/main and includes earlier branch work.
- Design detector: no findings on the principal changed UI files.
- Browser inspection: desktop light/dark routes and eight mobile app routes, without document-level horizontal overflow. No uncaught runtime errors in the final pass.
- Checked course picker suggestions, subject dropdown, empty-filter recovery, toolbar search, theme persistence after reload, and mobile drawer navigation.
- Screenshots retained locally in `.ui-review/` (ignored by Git).

## Limits

Protected pages were exercised using browser-only fixture responses and the existing bundled catalog. Real authentication, network APIs, saving user data, and production account workflows were not end-to-end tested. The profile's existing password-outside-form browser advisory remains. No deployment or commit was made.
