# Design system

## Direction
A calm academic workspace in Waterloo gold, black, and white. The reference informs clear navigation, restrained borders, and readable spacing. Keep operational data and controls ahead of decoration.

## Surfaces and color
Light is the initial appearance; dark is available on every route. Preference is stored locally as `uw-theme` and applied before React mounts. Theme tokens live in `src/index.css`. Use semantic tokens instead of hardcoded white text or translucent white surfaces.

- Canvas: light gray / near black.
- Cards, sidebar, dropdowns: opaque white / charcoal.
- Primary actions: rich gold `#D4A017` with dark labels in both themes. Avoid pale yellow fills.
- Accent text: deep gold `#875B00` in light mode; saturated gold `#E0A91B` in dark mode. Selection surfaces use a stronger gold tint. Warnings, focus states, calendar gold, and canvas animation share this gold family.
- Status and calendar colors retain distinct meanings with theme-specific readable inks.

## Navigation
Desktop sidebar is 244px wide, with a 76px toolbar for context, course search, appearance, and profile. Below 1024px, use a dismissible navigation drawer. Main content uses responsive gutters and a 1600px cap. Preserve existing route hierarchy and planner subnavigation.

## Components
Cards use 12px corners and a single quiet border. Inputs and actions use 8px corners. Pills are for compact status labels. Course cards have a course-code badge, clear title, short description, ratings, and a consistent footer. Grid density must leave course titles readable.

## Type and motion
Retain incumbent Inter UI, Switzer headings, and JetBrains Mono course codes. Workspace headings are 28–32px. Preserve progress and loading animations, public prerequisite canvas, dropdown motion, and hover feedback. Workspace content has a short entrance; avoid a constantly moving canvas behind operational data. Respect reduced-motion preferences.

## Accessibility
Visible keyboard focus, skip-to-content link, labeled theme/search controls, native dropdown and sheet focus behavior, and readable light/dark status colors. All new controls must work by keyboard. Course pickers must remain editable text inputs.
