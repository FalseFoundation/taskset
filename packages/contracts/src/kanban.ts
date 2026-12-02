import type { DocumentKind, DocumentMetadata, DocumentStatus } from './document.ts'
import type { TaskMetadata, TaskStatus } from './task.ts'

export type BoardKind = 'task' | DocumentKind
export type BoardStatus = TaskStatus | DocumentStatus

export interface BoardItem {
	readonly key: string
	readonly id: string
	readonly kind: BoardKind
	readonly status: BoardStatus
	readonly title: string
	readonly excerpt: string
	readonly path: string
	readonly owner?: string
	readonly assignees: readonly string[]
	readonly labels: readonly string[]
	readonly priority?: TaskMetadata['priority']
	readonly order?: number
	readonly createdAt: string
	readonly updatedAt: string
	readonly dueDate?: string
	readonly checked: number
	readonly total: number
	readonly referenceCount: number
	readonly revision: string
}

export interface BoardDefinition {
	readonly kind: BoardKind
	readonly statuses: readonly BoardStatus[]
}

export interface BoardSnapshot {
	readonly workspace: string
	readonly boards: readonly BoardDefinition[]
	readonly items: readonly BoardItem[]
}

export interface BoardReference {
	readonly key: string
	readonly id: string
	readonly kind: BoardKind
	readonly title: string
	readonly path: string
	readonly status: BoardStatus
}

export interface BoardDetail {
	readonly item: BoardItem
	readonly metadata: TaskMetadata | DocumentMetadata
	readonly body: string
	readonly references: readonly BoardReference[]
	readonly backlinks: readonly BoardReference[]
	readonly aliases: Readonly<Record<string, string>>
}
