---
title: Contributing
description: Repository setup, Taskset dogfooding, pull requests, and completion rules.
---

# Contributing

Keep the core file format and workflow coherent when you change interfaces, packages, or docs.

## Start Here

Read `AGENTS.md`, `skills/taskset-implement/SKILL.md`, the product vision, the
architecture overview, and the technology preferences before changing the
repository. Discuss persisted formats, package boundaries, public commands,
synchronization, or snapshots before implementation.

## Setup

```bash
corepack enable pnpm
pnpm install --frozen-lockfile
pnpm build
pnpm exec taskset task list
pnpm check
```

Use the Node and pnpm versions declared by `.nvmrc` and `packageManager`.
Check `pnpm --version` if a command stalls before its first output. A full
workspace install links the dependencies needed by `pnpm build`, including
Next.js in `apps/www`.

## Develop Taskset With Taskset

The repository dogfoods Taskset. Use the root `.taskset/` data, optional `taskset.config.ts`, the CLI, and
canonical `.taskset/tasks/` files to plan and inspect work. When the CLI
supports the required operation, update the task through the CLI instead of
editing generated or derived state.

## Engineering Rules

- Keep `.taskset/` Markdown as the persistent source of truth.
- Put shared domain behavior in `@taskset/core`.
- Keep runtime schemas and shared data contracts in `@taskset/contracts`.
- Keep core and future server code as a pragmatic modular monolith.
- Use feature-based architecture in UI and interaction surfaces.
- Add dependencies to the package that imports them.
- Preserve deterministic serialization and human-authored Markdown.
- Prefer test-first work for domain rules, parsers, compatibility changes, transitions,
  and bug fixes.

## Finish The Work

Before declaring a workspace task complete:

1. Run the narrowest relevant test, then the broader checks required by risk.
2. Update the canonical Taskset task through the CLI when supported.
3. Update affected user docs, maintainer docs, tests, and
   `skills/taskset-implement/`.
4. Run `pnpm check` and `git diff --check`.
5. Report compatibility consequences, checks, and remaining limitations.

Add a Changeset only when release configuration is active and a versioned
contract changes.
