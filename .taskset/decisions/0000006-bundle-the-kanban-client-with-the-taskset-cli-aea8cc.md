---
id: aea8cc
type: decision
title: Bundle the Kanban client with the Taskset CLI
status: accepted
createdAt: 2026-12-02 15:57 UTC
updatedAt: 2026-12-02 16:30 UTC
related:
  - .taskset/tasks/0000054-serve-the-workspace-kanban-from-taskset-919b46.md
---

## Context

Taskset must open a board for the workspace selected by its CLI, including from an npm install.

## Decision

Bundle the TanStack Start SPA assets into the CLI tarball. The CLI serves assets and a read-only workspace API on loopback. Keep registry primitives and theme tokens in packages/ui and reuse the canonical core repositories for Markdown reads.

## Alternatives

A separately installed web app would need its own release and a way to locate the CLI workspace. A hosted viewer would need repository checkout and workspace authentication.

## Consequences

The board starts offline after installation. Cards load as summaries, and the full Markdown and relationships load when a record opens. Browser display settings stay local.

## Migration

Existing workspaces open directly through the nearest .taskset directory.

## Status

Accepted.
