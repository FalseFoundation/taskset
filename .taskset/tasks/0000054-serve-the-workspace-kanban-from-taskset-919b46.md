---
id: 919b46
title: Serve the workspace Kanban from Taskset
status: done
priority: medium
owner: junkieshuffle
createdAt: 2026-12-02 15:57 UTC
updatedAt: 2026-12-02 16:30 UTC
labels:
  - taskset
files:
  - packages/cli/src/cli.ts
directories:
  - packages/kanban
  - packages/ui
---

## Outcome

Browse tasks and every document type from the local CLI.

## Delivery

- [x] Ship the workspace snapshot and linked record details through the CLI
- [x] Compose the shared registry controls and virtualized boards
- [x] Verify a packaged launch and browser interactions on large boards
- [x] Resolve the browser hydration mismatch found during production verification

## Verification

The production build and 156 tests passed. The CLI tarball opened a workspace after an offline install. Browser checks covered desktop and mobile layouts, linked records, display presets, and scrolling and search across 10,000 tasks.
