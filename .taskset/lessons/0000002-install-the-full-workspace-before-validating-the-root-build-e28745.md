---
id: e28745
type: lesson
title: Install the full workspace before validating the root build
status: active
createdAt: 2026-12-02 16:41 UTC
updatedAt: 2026-12-02 16:41 UTC
related:
  - .taskset/tasks/0000055-make-kanban-launch-and-workspace-builds-reliable-74ffff.md
severity: medium
relatedSkills:
  - skills/taskset-implement/SKILL.md
---

## Trigger / symptom

The Kanban and CLI build passes, while the root build cannot find next in apps/www. A package-manager handoff can also stall before Taskset starts.

## Incorrect pattern

Use a filtered dependency install as evidence that the whole monorepo is ready to build. Debug Kanban startup before checking whether pnpm --version returns.

## Correct pattern

Use the pnpm version pinned in package.json, install the full workspace from the lockfile, and run the root build. Verify the browser-launch command after that build.

## Blast radius / severity

A filtered install can leave the website and other packages without their own runtime dependencies while Turbo replays cached results for the CLI.

## Prevention

Keep the contributor setup and the implementation skill aligned with the package-manager pin. Verify whole-workspace changes with the unfiltered build.

## Evidence

The missing Next.js binary was reproduced locally and the pinned pnpm installed it during a full workspace install. The browser launcher regression test separately verifies that Kanban can stop while the desktop opener is still running.
