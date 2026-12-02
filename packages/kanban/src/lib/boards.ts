import type { BoardItem, BoardKind, BoardStatus } from '@taskset/contracts'
import {
	BookOpen,
	ClipboardList,
	FileSearch,
	Flag,
	GitFork,
	GraduationCap,
	ListChecks,
	ShieldAlert,
	Workflow,
} from 'lucide-react'

export const boards = {
	task: { label: 'Tasks', singular: 'Task', icon: ListChecks },
	story: { label: 'Stories', singular: 'Story', icon: BookOpen },
	flow: { label: 'Flows', singular: 'Flow', icon: Workflow },
	decision: { label: 'Decisions', singular: 'Decision', icon: GitFork },
	research: { label: 'Research', singular: 'Research', icon: FileSearch },
	runbook: { label: 'Runbooks', singular: 'Runbook', icon: ClipboardList },
	lesson: { label: 'Lessons', singular: 'Lesson', icon: GraduationCap },
	concern: { label: 'Concerns', singular: 'Concern', icon: ShieldAlert },
	audit: { label: 'Audits', singular: 'Audit', icon: Flag },
} satisfies Record<BoardKind, { label: string; singular: string; icon: typeof BookOpen }>

export const statuses = {
	todo: { label: 'To do', color: 'bg-muted-foreground' },
	doing: { label: 'In progress', color: 'bg-warning' },
	blocked: { label: 'Blocked', color: 'bg-destructive' },
	done: { label: 'Done', color: 'bg-success' },
	canceled: { label: 'Canceled', color: 'bg-muted-foreground/60' },
	draft: { label: 'Draft', color: 'bg-muted-foreground' },
	ready: { label: 'Ready', color: 'bg-info' },
	active: { label: 'Active', color: 'bg-warning' },
	accepted: { label: 'Accepted', color: 'bg-success' },
	superseded: { label: 'Superseded', color: 'bg-muted-foreground/70' },
	archived: { label: 'Archived', color: 'bg-muted-foreground/60' },
} satisfies Record<BoardStatus, { label: string; color: string }>

export const priorities = { urgent: 0, high: 1, medium: 2, low: 3 }

export const sortLabels = {
	board: 'Board order',
	updated: 'Recently updated',
	due: 'Due date',
	priority: 'Priority',
	title: 'Title',
}
export type BoardSort = keyof typeof sortLabels

const sorters: Record<BoardSort, (a: BoardItem, b: BoardItem) => number> = {
	board: (a, b) =>
		(a.order ?? Infinity) - (b.order ?? Infinity) || b.updatedAt.localeCompare(a.updatedAt),
	updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
	due: (a, b) => (a.dueDate ?? '\uffff').localeCompare(b.dueDate ?? '\uffff'),
	priority: (a, b) =>
		(a.priority ? priorities[a.priority] : 4) - (b.priority ? priorities[b.priority] : 4),
	title: (a, b) => a.title.localeCompare(b.title),
}

export function groupItems(
	items: readonly BoardItem[],
	statusOrder: readonly BoardStatus[],
	search: string,
	person: string | null,
	sort: BoardSort,
) {
	const itemsByStatus: Record<string, BoardItem[]> = Object.fromEntries(
		statusOrder.map((status) => [status, []]),
	)
	const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
	let matched = 0

	for (const item of items) {
		const lane = itemsByStatus[item.status]
		if (
			!lane ||
			(person === null
				? Boolean(item.owner || item.assignees.length)
				: Boolean(person && item.owner !== person && !item.assignees.includes(person)))
		)
			continue
		if (terms.length) {
			const text = [
				item.id,
				item.title,
				item.excerpt,
				item.path,
				item.owner,
				item.priority,
				...item.assignees,
				...item.labels,
			]
				.join(' ')
				.toLowerCase()
			if (!terms.every((term) => text.includes(term))) continue
		}
		lane.push(item)
		matched += 1
	}
	for (const lane of Object.values(itemsByStatus)) {
		lane.sort((a, b) => sorters[sort](a, b) || a.key.localeCompare(b.key))
	}
	return { itemsByStatus, matched }
}

export function peopleFor(items: readonly BoardItem[]) {
	const names = new Set<string>()
	for (const { owner, assignees } of items) {
		if (owner) names.add(owner)
		for (const assignee of assignees) names.add(assignee)
	}
	return Array.from(names).sort((a, b) => a.localeCompare(b))
}

export function label(value: string) {
	return value
		.replace(/([a-z])([A-Z])/g, '$1 $2')
		.replace(/[-_]/g, ' ')
		.replace(/^./, (letter) => letter.toUpperCase())
}

const dateFormat = new Intl.DateTimeFormat(undefined, {
	month: 'short',
	day: 'numeric',
	timeZone: 'UTC',
})

export function shortDate(value: string) {
	const date = new Date(`${value.slice(0, 10)}T00:00:00Z`)
	return Number.isNaN(date.getTime()) ? value : dateFormat.format(date)
}
