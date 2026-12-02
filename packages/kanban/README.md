# @taskset/kanban

Taskset’s browser workspace viewer. It uses TanStack Start for the application,
TanStack DB for live board queries, Pacer for search, and Virtual for lane
rendering. The shared shadcn and ReUI components live in `@taskset/ui`.

From the repository root, build and run the CLI:

```bash
pnpm exec turbo run build --filter=@taskset/cli
node packages/cli/dist/bin.js kanban --open
```

For app development, keep the built CLI running on port `4173` and run
`pnpm --filter @taskset/kanban dev` in another terminal. Vite proxies the
workspace API to the CLI. Set `TASKSET_KANBAN_ORIGIN` to use another local
port.

The CLI ships the static client in its npm tarball. The CLI serves record
summaries and loads full Markdown on demand through `@taskset/core`.
