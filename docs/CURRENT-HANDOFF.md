# Current Handoff

**Last updated:** 2026-12-23

## Current baseline

The repository uses a universal multi-agent workflow. `AGENTS.md` is the canonical instruction source, with thin adapters for Claude Code, Gemini CLI and GitHub Copilot plus documented workflows for ChatGPT/Codex, Cursor, Cline, Roo Code, Windsurf/Devin Desktop and OpenCode.

**Open work: branch `redesign`.** It holds the complete new public website and calculator, generated from `site/` (see `docs/HOW-IT-WORKS.md`, chapter 4). The admin, the functions and the database are unchanged, except for a show/hide button in the admin password fields. It is a branch deploy for review; it is not merged into `develop`.

Setup outside Git for that branch, made on 2026-12-23: Netlify deploys `redesign` as a branch, with its own values for `NEXT_PUBLIC_NEON_DATA_API_URL` and `NEON_AUTH_URL`. Both point to the Neon `develop` branch, so the site shows and changes the same data as the develop site. Neon Auth on `develop` trusts the redesign address. `DATABASE_URL` and `RESEND_API_KEY` are not set for `redesign`: enquiries are saved there, but no emails go out. Remove the branch values and the trusted address when the branch is merged.

Apart from that, there is no unfinished application feature recorded in this handoff at the time this baseline was created. A new agent must still inspect Git history, open PRs/issues and CI because they may be newer than this file.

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
