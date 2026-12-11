# Current Handoff

**Last updated:** 2026-09-20

## Current baseline

The repository uses a universal multi-agent workflow. `AGENTS.md` is the canonical instruction source, with thin adapters for Claude Code, Gemini CLI and GitHub Copilot plus documented workflows for ChatGPT/Codex, Cursor, Cline, Roo Code, Windsurf/Devin Desktop and OpenCode.

There is no unfinished application feature recorded in this handoff at the time this baseline was created. A new agent must still inspect Git history, open PRs/issues and CI because they may be newer than this file.

## Last completed engineering-system change

- Added durable project memory and handoff documents.
- Added host-neutral MCP/connector policy.
- Added agent-specific startup workflows without duplicating product rules.
- Kept the production rule unchanged: feature/fix/chore -> `develop`; only approved `develop -> main` releases may touch production.

## Next-agent startup

1. Read `AGENTS.md` and `docs/PROJECT-MEMORY.md`.
2. Inspect open PRs/issues and recent commits after 2026-09-20.
3. Confirm the requested task and required external connections.
4. Create a focused branch from current `develop` for implementation work.
5. Update this file only when there is meaningful unfinished state, a changed decision, or an external side effect the next agent must know.


## Agent Project Starter alignment — 2026-09-22

Agent infrastructure was aligned with `dn-lx/agent-project-starter` without changing FrankiFlow product/runtime behavior. The repository gained model-routing and memory/context policy, MCP and memory-context skills, bootstrap guidance, agent-stack validation, stronger PR evidence, reusable templates and an agent-independent engineering ADR. Existing FrankiFlow-specific skills and stronger CI/security/release checks were preserved. `main` is not part of this change.

## Active work — motion-rich homepage

- **Date:** 2026-12-11
- **Branch / PR:** `feature/homepage-motion-redesign` → [PR #75](https://github.com/dn-lx/frankiflow/pull/75), targeting `develop`.
- **Scope:** Adds a presentation-only motion layer to the German and English public homepages. Existing calculator, enquiry form, CMS, brand assets and Supabase boundaries are preserved.
- **Files:** `public/index.html`, `public/en/index.html`, `public/assets/homepage-motion.css`, `public/assets/homepage-interactions.js`, and `package.json` (syntax check coverage).
- **Local checks:** `npm run check` passed; `npm test` passed (80 tests).
- **Browser check:** Local screenshot capture was unavailable because `/usr/bin/chromium` points to a missing executable. GitHub Playwright and Lighthouse checks were still running when this handoff was recorded.
- **Deployment:** No production deployment. The PR is not merged; the Netlify site still serves the current `develop` version.
- **Next step:** Review PR checks and the rendered desktop/mobile page, fix any issues, then merge into `develop` only after review and required checks pass. Production remains a separate `develop` → `main` release.
