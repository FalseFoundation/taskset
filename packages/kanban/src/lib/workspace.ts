import { createCollection, eq, useLiveQuery } from '@tanstack/react-db'
import type { BoardDetail, BoardItem, BoardKind, BoardSnapshot } from '@taskset/contracts'
import { useState, useSyncExternalStore } from 'react'

type WorkspaceState = {
	workspace?: Pick<BoardSnapshot, 'boards' | 'workspace'>
	counts: Partial<Record<BoardKind, number>>
	revision?: string
	error?: string
	refreshing: boolean
}

export const initialWorkspace: WorkspaceState = { counts: {}, refreshing: true }

async function responseError(response: Response) {
	const payload: { error?: string } | undefined = await response.json().catch(() => undefined)
	return new Error(payload?.error ?? `Workspace request failed (${response.status}).`)
}

export async function fetchDetail(key: string, signal: AbortSignal): Promise<BoardDetail> {
	const response = await fetch(`/api/records/${key}`, { signal })
	if (!response.ok) throw await responseError(response)
	return response.json()
}

function createWorkspace() {
	let state = initialWorkspace
	let refresh: ((force?: boolean) => Promise<void>) | undefined
	const listeners = new Set<() => void>()

	function publish(next: WorkspaceState) {
		state = next
		for (const listener of listeners) listener()
	}

	const collection = createCollection<BoardItem>({
		getKey: (item) => item.key,
		sync: {
			rowUpdateMode: 'full',
			sync: ({ begin, write, commit, markReady }) => {
				const abort = new AbortController()
				let items = new Map<string, BoardItem>()
				let etag: string | null = null
				let pending: Promise<void> | undefined

				async function load(force: boolean) {
					if (force) publish({ ...state, error: undefined, refreshing: true })
					try {
						const response = await fetch(`/api/workspace${force ? '?refresh=1' : ''}`, {
							cache: 'no-store',
							headers: etag ? { 'If-None-Match': etag } : undefined,
							signal: abort.signal,
						})
						if (response.status === 304) {
							if (state.refreshing || state.error)
								publish({ ...state, error: undefined, refreshing: false })
							return
						}
						if (!response.ok) throw await responseError(response)
						const { items: nextItems, ...workspace }: BoardSnapshot = await response.json()
						if (abort.signal.aborted) return

						const counts: WorkspaceState['counts'] = {}
						const next = new Map<string, BoardItem>()
						begin()
						for (const item of nextItems) {
							next.set(item.key, item)
							counts[item.kind] = (counts[item.kind] ?? 0) + 1
							const previous = items.get(item.key)
							if (previous?.revision !== item.revision) {
								write({ type: previous ? 'update' : 'insert', value: item })
							}
						}
						for (const key of items.keys()) {
							if (!next.has(key)) write({ type: 'delete', key })
						}
						commit()
						markReady()
						items = next
						etag = response.headers.get('etag')
						publish({ workspace, counts, revision: etag ?? undefined, refreshing: false })
					} catch (error) {
						if (!abort.signal.aborted) {
							publish({
								...state,
								refreshing: false,
								error: error instanceof Error ? error.message : 'Unable to load the workspace.',
							})
						}
					}
				}

				refresh = (force = false) => {
					pending ??= load(force).finally(() => {
						pending = undefined
					})
					return pending
				}
				void refresh()
				const interval = window.setInterval(() => {
					if (document.visibilityState === 'visible') void refresh?.()
				}, 6000)
				const onFocus = () => {
					void refresh?.()
				}
				window.addEventListener('focus', onFocus)
				return () => {
					abort.abort()
					window.clearInterval(interval)
					window.removeEventListener('focus', onFocus)
					refresh = undefined
					state = initialWorkspace
				}
			},
		},
	})

	return {
		collection,
		subscribe(listener: () => void) {
			listeners.add(listener)
			return () => {
				listeners.delete(listener)
			}
		},
		snapshot: () => state,
		refresh: () => refresh?.(true),
	}
}

export function useWorkspace(kind: BoardKind) {
	const [workspace] = useState(createWorkspace)
	const state = useSyncExternalStore(
		workspace.subscribe,
		workspace.snapshot,
		() => initialWorkspace,
	)
	const { data } = useLiveQuery({
		query: (query) =>
			query.from({ item: workspace.collection }).where(({ item }) => eq(item.kind, kind)),
	})
	return { state, items: data, refresh: workspace.refresh }
}
