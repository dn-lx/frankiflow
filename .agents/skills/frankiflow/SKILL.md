---
name: frankiflow
description: Maintain the FrankiFlow static cleaning website, Preisrechner, bilingual content and browser admin while preserving its Neon and Netlify architecture. Use for this repository, not FrankiHolz bookings or FrankiFlow Mail.
---

# FrankiFlow maintenance

Follow the root AGENTS.md branch and simplicity rules. Verify the current source before relying on a graph or historical documentation.

## Find the active path

- `public/` is the deployed site. The public pages in it are generated from `site/` with `npm run site`; edit the sources, never the generated files. Netlify functions live in `netlify/functions/`.
- `site/build.cjs` holds the page templates, `site/content/` the wording, `site/src/` the CSS and JavaScript. `docs/HOW-IT-WORKS.md` chapter 4 lists them.
- `admin.js` layers `admin-base.js`, enhancements, logo settings, CMS and unified UI. The admin is not generated. Preserve these loading relationships.
- `site/calculator-page.cjs` and `site/src/calculator.js` are the calculator. Pricing arithmetic lives in `public/assets/calculator-engine.js`.
- `pricing.js` owns the shared database client (`db`) and pricing fallback; `site-i18n.js` extends `site-i18n-base.js`. Reuse them when applicable.
- The contact form (`site/src/site.js`) and the calculator must work without esm.sh: visitor reads and writes go through `public-rest.js`. Do not import `backend.js` or `pricing.js` statically there; the calculator loads the client on demand for admin mode only.

## Preserve behavior and boundaries

- Pricing must reconcile at cents: per-visit totals, monthly visit count, equipment, VAT, first-month discounts, window-only work and recurring window add-ons have explicit tests. Read `tests/calculator-engine.test.mjs` before changing arithmetic.
- The calculator quotation uses browser print / Save as PDF and waits for images. Keep the enquiry and checklist flows connected to the single controller.
- Preserve both German and English content, language selection, admin-managed galleries, CMS overrides and offline pricing/checklist fallbacks.
- Browser configuration contains only public Neon connection data. Auth, RLS and Netlify functions enforce backend permissions; never move service-role credentials into browser files.
- `migrations/` contains SQL history. Hosted Edge Function implementations are not present here: an invocation in browser code is not proof of server behavior. Do not apply migrations, send enquiry emails or mutate live data merely to validate a frontend/tooling edit.

## Verify

From the repository root, run `npm run check` and `npm test`. These require Node.js and no npm dependency installation. For affected UI behavior, serve `public/` locally and check the relevant page, DE/EN language switch, mobile layout and console; exercise calculator print/checklists when touched. Local pages can still connect to the configured Neon backend, so use authorized test data for write flows.

For navigation across modules, follow `../graphify/SKILL.md`, then confirm the cited source and HTML loading order. A local code graph does not cover hosted Netlify functions, RLS policies or runtime CMS values.
