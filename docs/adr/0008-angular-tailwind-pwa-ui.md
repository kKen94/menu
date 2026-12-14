# 0008. The interface: zoneless Angular 22, Tailwind 4 and PWA

- **Status:** accepted, 2026-12-13
- **Criteria:** A2, A3, A4, C1

## Context

The interface must be polished, and UX comes first. It is a normal web page, not full screen (C1), responsive from 360
px (A2), installable on the iPhone (A3) and in Italian (A4). The clickable prototype of 2026-12-13 is the reference for
screens, flows and palette.

## Options

- **Framework:** Angular, chosen on 2026-12-13.
- **Styles:** Tailwind with plain CSS, Tailwind with SCSS, or Angular Material.
- **Installation:** PWA, yes or no.

## Decision

- **Zoneless Angular 22,** with standalone components and signals.
- **Tailwind 4 with plain CSS,** without SCSS and without Angular Material. Tailwind advises against Sass, because it
  already acts as a preprocessor, and nesting and variables are plain CSS today
  ([Tailwind, compatibility](https://tailwindcss.com/docs/compatibility)).
- **PWA,** with `@angular/service-worker` and a manifest.
- **The prototype's "flour and terracotta" palette:** Tailwind's `stone` grays and a single terracotta accent
  (`#b04c26`, and `#dd8461` in the dark theme), the Figtree font, and the light and dark theme that follows the phone,
  with an Auto, Light and Dark switch.

## Consequences

- Pages are tested at 360 px and in both themes. Text contrast stays above 4.5:1 (WCAG AA), control contrast above 3:1.
- The app serves the font: no requests to external services.
- The service worker caches the app, not the data: what Claude writes from chat shows up when the page is reloaded (M4).
- Interface text is in Italian; code, logs and configuration are in English.
- Stylelint checks the CSS.
