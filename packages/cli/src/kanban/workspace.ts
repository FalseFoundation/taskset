import { createHash } from 'node:crypto'
import path from 'node:path'
import {
	type BoardDetail,
	type BoardItem,
	type BoardKind,
	type BoardReference,
	type BoardSnapshot,
	DOCUMENT_KINDS,
	DOCUMENT_STATUSES,
	type DocumentMetadata,
	type TaskMetadata,
} from '@taskset/contracts'
import { listDocuments, listTasks, type Repository } from '@taskset/core'

interface RecordSource {
	readonly kind: BoardKind
	readonly metadata: TaskMetadata | DocumentMetadata
	readonly body: string
	readonly path: string
}

interface IndexedRecord extends RecordSource {
	readonly item: BoardItem
	readonly targets: ReadonlySet<string>
	readonly aliases: ReadonlyMap<string, string>
}

const FILE_OR_ID = /(?:[\w.%@~+/-]+\.md\b|\b[\da-f]{6}\b)/gi
const MARKDOWN_DESTINATION =
	/\]\(<?([^\n<>]+?)>?(?:\s+["'][^\n]*?["'])?\)|^\s*\[[^\]\n]+\]:\s*<?([^\s>]+)>?/gm
const CHECKBOX = /^\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[([ xX])\](?:\s|$)/
const FENCE = /^\s*(?:>\s*)*(`{3,}|~{3,})\s*(.*)$/

function digest(value: string) {
	return createHash('sha256').update(value).digest('base64url')
}

function summarizeBody(body: string) {
	let fence = ''
	let checked = 0
	let total = 0
	let excerpt = ''
	const candidates = new Set<string>()
	const content: string[] = []
	for (const line of body.split(/\r?\n/)) {
		const match = FENCE.exec(line)
		if (match?.[1]) {
			if (!fence) fence = match[1]
			else if (match[1].startsWith(fence) && !match[2]) fence = ''
			continue
		}
		if (fence) continue
		const checkbox = CHECKBOX.exec(line)
		if (checkbox) {
			total += 1
			if (checkbox[1]?.toLowerCase() === 'x') checked += 1
		}
		const text = line.trim()
		content.push(line)
		if (!excerpt && text && !/^(?:#|>|[-*+|]|\d+[.)]\s|<!--)/.test(text)) {
			excerpt = text
				.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
				.replace(/[`*_~]/g, '')
				.slice(0, 260)
		}
	}

	const prose = content.join('\n')
	// Remove external destinations before looking for IDs in prose.
	const withoutLinks = prose.replace(MARKDOWN_DESTINATION, (_, inline, definition) => {
		candidates.add(String(inline ?? definition).trim())
		return ''
	})
	for (const match of withoutLinks.matchAll(FILE_OR_ID)) candidates.add(match[0])
	return { excerpt, checked, total, candidates }
}

function referenceCandidates(value: string, from: string) {
	if (/^[a-z][a-z\d+.-]*:|^\/\/|^#/i.test(value)) return []
	let target = value.split(/[?#]/, 1)[0] ?? ''
	try {
		target = decodeURIComponent(target)
	} catch {
		return []
	}
	if (/^[\da-f]{6}$/i.test(target)) return [target.toLowerCase()]
	target = target.replace(/\\/g, '/')
	if (!target.toLowerCase().endsWith('.md')) return []
	const normalized = path.posix.normalize(target.replace(/^\//, ''))
	if (target.startsWith('/')) return [normalized]
	return [path.posix.normalize(path.posix.join(path.posix.dirname(from), target)), normalized]
}

function itemReference(record: IndexedRecord): BoardReference {
	const { key, id, kind, title, path, status } = record.item
	return { key, id, kind, title, path, status }
}

export async function readBoardWorkspace(repository: Repository) {
	const [tasks, documents] = await Promise.all([listTasks(repository), listDocuments(repository)])
	const sources: RecordSource[] = [
		...tasks.map(({ relativePath, task }) => ({
			kind: 'task' as const,
			path: relativePath,
			...task,
		})),
		...documents.map(({ relativePath, document }) => ({
			kind: document.metadata.type,
			path: relativePath,
			...document,
		})),
	]
	const byPath = new Map<string, string>()
	const byId = new Map<string, string | undefined>()
	const byFile = new Map<string, string | undefined>()
	for (const source of sources) {
		const key = `${source.kind}:${source.metadata.id}`
		const file = path.posix.basename(source.path)
		byPath.set(source.path, key)
		byId.set(source.metadata.id, byId.has(source.metadata.id) ? undefined : key)
		byFile.set(file, byFile.has(file) ? undefined : key)
	}

	const backlinks = new Map<string, Set<string>>()
	const records = new Map<string, IndexedRecord>()
	for (const source of sources) {
		const { metadata, kind, body } = source
		const { id, status, title, owner, priority, order, createdAt, updatedAt, dueDate } = metadata
		const key = `${kind}:${id}`
		const { checked, total, excerpt, candidates } = summarizeBody(body)
		const aliases = new Map<string, string>()
		const targets = new Set<string>()
		const metadataReferences = [
			...(metadata.dependsOn ?? []),
			...(metadata.related ?? []),
			...(metadata.duplicates ?? []),
			...(metadata.parent ? [metadata.parent] : []),
		]
		for (const candidate of [...candidates, ...metadataReferences]) {
			const resolved = referenceCandidates(candidate, source.path)
			const target =
				resolved.map((reference) => byPath.get(reference) ?? byId.get(reference)).find(Boolean) ??
				(!candidate.includes('/') ? byFile.get(candidate) : undefined)
			if (!target || target === key) continue
			aliases.set(candidate, target)
			targets.add(target)
			let incoming = backlinks.get(target)
			if (!incoming) {
				incoming = new Set()
				backlinks.set(target, incoming)
			}
			incoming.add(key)
		}
		const item: BoardItem = {
			key,
			id,
			kind,
			status,
			title,
			excerpt,
			path: source.path,
			owner,
			priority,
			order,
			createdAt,
			updatedAt,
			dueDate,
			checked,
			total,
			assignees: metadata.assignees ?? [],
			labels: metadata.labels ?? [],
			referenceCount: targets.size,
			revision: digest(JSON.stringify(metadata) + body + JSON.stringify([...targets])),
		}
		records.set(key, { ...source, item, aliases, targets })
	}

	const snapshot: BoardSnapshot = {
		workspace: repository.config.project?.name ?? path.basename(repository.rootDirectory),
		boards: [
			{ kind: 'task', statuses: repository.config.tasks.statuses },
			...DOCUMENT_KINDS.map((kind) => ({ kind, statuses: DOCUMENT_STATUSES })),
		],
		items: Array.from(records.values(), ({ item }) => item),
	}
	const json = JSON.stringify(snapshot)
	return {
		json,
		etag: `"${digest(json)}"`,
		detail(key: string): BoardDetail | undefined {
			const record = records.get(key)
			if (!record) return undefined
			function listReferences(keys: ReadonlySet<string> | undefined) {
				return Array.from(keys ?? []).flatMap((key) => {
					const target = records.get(key)
					return target ? [itemReference(target)] : []
				})
			}
			return {
				item: record.item,
				metadata: record.metadata,
				body: record.body,
				references: listReferences(record.targets),
				backlinks: listReferences(backlinks.get(key)),
				aliases: Object.fromEntries(record.aliases),
			}
		},
	}
}
