---
id: 74ffff
title: Make Kanban launch and workspace builds reliable
status: done
priority: medium
owner: junkieshuffle
createdAt: 2026-12-02 16:35 UTC
updatedAt: 2026-12-02 16:49 UTC
labels:
  - taskset
related:
  - .taskset/decisions/0000006-bundle-the-kanban-client-with-the-taskset-cli-aea8cc.md
parent: .taskset/tasks/0000054-serve-the-workspace-kanban-from-taskset-919b46.md
---

## Outcome

Run Kanban with browser launch and build all workspace packages before shipping the feature.

## Delivery

- [x] Reproduce the launch problem and cover the browser shutdown fix with a regression test
- [x] Verify the uncached workspace build and repeated browser launches
- [x] Upgrade npm, pnpm, and the workspace dependencies
- [x] Verify the workspace tests, dependency audit, and repository health before committing to main
