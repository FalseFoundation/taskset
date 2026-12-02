import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import type { BoardKind } from '@taskset/contracts'
import { WorkspaceBoard } from '@/components/workspace-board'
import { boards } from '@/lib/boards'

export const Route = createFileRoute('/')({
	ssr: false,
	// Match the prerendered SPA shell during the initial browser hydration.
	wrapInSuspense: true,
	validateSearch: (search: Record<string, unknown>) => ({
		...(typeof search.board === 'string' && Object.hasOwn(boards, search.board)
			? { board: search.board as BoardKind }
			: {}),
		...(typeof search.record === 'string' && /^[a-z]+:[\da-f]{6}$/.test(search.record)
			? { record: search.record }
			: {}),
	}),
	component: BoardRoute,
})

function BoardRoute() {
	const { board = 'task', record } = Route.useSearch()
	const navigate = Route.useNavigate()

	return (
		<ClientOnly>
			<WorkspaceBoard
				board={board}
				record={record}
				closeRecord={() =>
					void navigate({
						search: (previous) => ({ ...previous, record: undefined }),
						replace: true,
					})
				}
			/>
		</ClientOnly>
	)
}
