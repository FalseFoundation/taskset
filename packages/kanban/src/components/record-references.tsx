import { hotkeysCoreFeature, syncDataLoaderFeature } from '@headless-tree/core'
import { useTree } from '@headless-tree/react'
import type { BoardDetail, BoardReference } from '@taskset/contracts'
import { Button } from '@taskset/ui/components/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@taskset/ui/components/empty'
import { Item, ItemContent, ItemDescription, ItemTitle } from '@taskset/ui/components/item'
import {
	Trace,
	TraceCollapsible,
	TraceCollapsibleContent,
	TraceCollapsibleTrigger,
	TraceDescription,
	TraceIcon,
	TraceLine,
	TraceTitle,
} from '@taskset/ui/components/trace'
import { Tree, TreeItem, TreeItemLabel } from '@taskset/ui/reui/tree'
import { ArrowDownLeft, ArrowUpRight, FileText, Folder, FolderOpen } from 'lucide-react'
import { useMemo, useState } from 'react'
import { RecordCitation } from '@/components/record-markdown'
import { boards, statuses } from '@/lib/boards'

const perPage = 30

function ReferenceList({ records }: { records: readonly BoardReference[] }) {
	const [limit, setLimit] = useState(perPage)
	if (!records.length) return <p className='text-xs text-muted-foreground'>No records</p>
	return (
		<div className='flex min-w-0 flex-col gap-1.5'>
			{records.slice(0, limit).map((target) => (
				<Item key={target.key} size='sm' variant='outline' className='min-w-0 overflow-hidden'>
					<ItemContent>
						<ItemTitle className='min-w-0 wrap-anywhere'>
							<RecordCitation target={target}>{target.title}</RecordCitation>
						</ItemTitle>
						<ItemDescription className='flex items-center gap-2 text-xs'>
							{boards[target.kind].singular}{' '}
							<span aria-hidden className='size-1 rounded-full bg-muted-foreground/40' />{' '}
							{statuses[target.status].label}
						</ItemDescription>
					</ItemContent>
				</Item>
			))}
			{records.length > limit && (
				<Button
					type='button'
					size='sm'
					variant='outline'
					className='self-start'
					onClick={() => setLimit((value) => value + perPage)}
				>
					Show more ({records.length - limit})
				</Button>
			)}
		</div>
	)
}

type PathNode = { name: string; path: string; children: string[]; directory: boolean }

function SourceTree({
	files,
	directories,
}: {
	files: readonly string[]
	directories: readonly string[]
}) {
	const nodes = useMemo(() => {
		const root: PathNode = { name: 'Repository', path: '', children: [], directory: true }
		const map = new Map<string, PathNode>([['$repo', root]])
		for (const [source, directory] of [
			...directories.map((value) => [value, true] as const),
			...files.map((value) => [value, false] as const),
		]) {
			let parent = root
			const parts = source.split('/').filter(Boolean)
			for (const [index, name] of parts.entries()) {
				const path = parent.path ? `${parent.path}/${name}` : name
				let node = map.get(path)
				if (!node) {
					node = { name, path, children: [], directory: directory || index < parts.length - 1 }
					map.set(path, node)
					parent.children.push(path)
				}
				parent = node
			}
		}
		return map
	}, [directories, files])
	const tree = useTree<PathNode>({
		rootItemId: '$repo',
		getItemName: (item) => item.getItemData().name,
		isItemFolder: (item) => item.getItemData().children.length > 0,
		dataLoader: {
			getItem: (id) => nodes.get(id) ?? { name: id, path: id, children: [], directory: false },
			getChildren: (id) => nodes.get(id)?.children ?? [],
		},
		features: [syncDataLoaderFeature, hotkeysCoreFeature],
	})
	return (
		<Tree
			tree={tree}
			indent={14}
			aria-label='Repository paths'
			className='rounded-md border bg-background p-1.5'
		>
			{tree.getItems().map((item) => {
				const { directory, path } = item.getItemData()
				const Icon = directory ? (item.isExpanded() ? FolderOpen : Folder) : FileText
				return (
					<TreeItem key={item.getId()} item={item} type='button' title={path}>
						<TreeItemLabel>
							<span className='flex min-w-0 items-center gap-2 text-xs'>
								<Icon className='size-3.5 shrink-0 text-muted-foreground' aria-hidden />
								<span className='truncate'>{item.getItemName()}</span>
							</span>
						</TreeItemLabel>
					</TreeItem>
				)
			})}
		</Tree>
	)
}

export function RecordReferences({ detail }: { detail: BoardDetail }) {
	const { references, backlinks, metadata, item } = detail
	return (
		<div className='flex flex-col gap-5 p-4 sm:p-5'>
			{references.length + backlinks.length > 0 ? (
				<Trace className='gap-2'>
					{[
						{ label: 'Links from this record', icon: ArrowUpRight, records: references },
						{ label: 'Links to this record', icon: ArrowDownLeft, records: backlinks },
					].map(({ label, icon: Icon, records }) => (
						<TraceCollapsible key={label} defaultOpen={records.length > 0}>
							<TraceCollapsibleTrigger>
								<TraceLine>
									<TraceIcon>
										<Icon aria-hidden />
									</TraceIcon>
									<TraceTitle>{label}</TraceTitle>
									<TraceDescription>{records.length}</TraceDescription>
								</TraceLine>
							</TraceCollapsibleTrigger>
							<TraceCollapsibleContent>
								<ReferenceList records={records} />
							</TraceCollapsibleContent>
						</TraceCollapsible>
					))}
				</Trace>
			) : (
				<Empty className='border border-dashed py-5'>
					<EmptyHeader>
						<EmptyTitle>No linked records</EmptyTitle>
						<EmptyDescription>Taskset links and mentions will appear here.</EmptyDescription>
					</EmptyHeader>
				</Empty>
			)}
			<div className='flex flex-col gap-2.5'>
				<h3 className='text-sm font-medium'>Repository paths</h3>
				<SourceTree
					key={item.revision}
					files={[item.path, ...(metadata.files ?? [])]}
					directories={metadata.directories ?? []}
				/>
			</div>
		</div>
	)
}
