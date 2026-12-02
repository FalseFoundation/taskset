import { Link } from '@tanstack/react-router'
import { useVirtualizer } from '@tanstack/react-virtual'
import type { BoardItem, BoardStatus } from '@taskset/contracts'
import { Avatar, AvatarFallback } from '@taskset/ui/components/avatar'
import { Card, CardContent } from '@taskset/ui/components/card'
import { Empty, EmptyHeader, EmptyTitle } from '@taskset/ui/components/empty'
import { Progress } from '@taskset/ui/components/progress'
import { ScrollArea, ScrollBar } from '@taskset/ui/components/scroll-area'
import { Skeleton } from '@taskset/ui/components/skeleton'
import { cn } from '@taskset/ui/lib/utils'
import { Badge } from '@taskset/ui/reui/badge'
import { Frame, FrameHeader, FrameTitle } from '@taskset/ui/reui/frame'
import { Kanban, KanbanBoard, KanbanColumn, KanbanColumnContent } from '@taskset/ui/reui/kanban'
import { CalendarDays, CheckSquare, Link2, UserRound } from 'lucide-react'
import { type CSSProperties, memo, useRef } from 'react'
import { label, shortDate, statuses } from '@/lib/boards'

const itemKey = (item: BoardItem) => item.key
const keepDisplayOrder = () => {}

const priorityVariant = {
	urgent: 'destructive-light',
	high: 'warning-light',
	medium: 'info-light',
	low: 'outline',
} as const

export function Priority({ value }: { value: NonNullable<BoardItem['priority']> }) {
	return (
		<Badge className='h-5 px-1.5' variant={priorityVariant[value]}>
			{label(value)}
		</Badge>
	)
}

export function PersonAvatar({ person }: { person: string }) {
	const initials = person
		.split(/[\s._-]+/)
		.filter(Boolean)
		.map((part) => part[0])
		.slice(0, 2)
		.join('')
		.toUpperCase()
	return (
		<Avatar size='sm' className='size-5'>
			<AvatarFallback className='bg-primary/10 text-[0.625rem] font-semibold text-primary'>
				{initials}
			</AvatarFallback>
		</Avatar>
	)
}

function CardPeople({ owner, assignees }: Pick<BoardItem, 'owner' | 'assignees'>) {
	const person = assignees[0] ?? owner
	if (!person)
		return (
			<span className='flex min-w-0 items-center gap-1.5' title='Unassigned'>
				<UserRound className='size-3.5 shrink-0' aria-hidden />
				<span className='truncate'>Unassigned</span>
			</span>
		)

	const tooltip = [
		owner && `Owner: ${owner}`,
		assignees.length > 0 && `Assignees: ${assignees.join(', ')}`,
	]
		.filter(Boolean)
		.join('\n')
	return (
		<span className='flex min-w-0 items-center gap-1.5' title={tooltip}>
			<PersonAvatar person={person} />
			<span className='truncate'>{person}</span>
			{assignees.length > 1 && <span className='shrink-0'>+{assignees.length - 1}</span>}
		</span>
	)
}

const BoardCard = memo(function BoardCard({
	item,
	compact,
}: {
	item: BoardItem
	compact: boolean
}) {
	const date = item.dueDate ?? item.updatedAt
	return (
		<Link
			to='/'
			search={(previous) => ({ ...previous, record: item.key })}
			className='group/card block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring'
			aria-label={item.title}
			data-record={item.key}
		>
			<Card
				size='sm'
				className='h-full gap-0 border bg-card py-0 ring-0 transition-colors group-hover/card:border-primary/45 group-hover/card:bg-accent/65'
			>
				<CardContent className='flex min-w-0 flex-col gap-2.5 py-3'>
					<div className='flex min-h-5 items-center justify-between gap-2'>
						<span className='font-mono text-xs text-muted-foreground'>{item.id}</span>
						{item.priority && <Priority value={item.priority} />}
					</div>
					<div className='flex min-w-0 flex-col gap-1'>
						<h3
							className='line-clamp-2 text-sm leading-5 font-semibold break-words'
							title={item.title}
						>
							{item.title}
						</h3>
						{!compact && item.excerpt && (
							<p className='line-clamp-2 text-xs leading-[1.45] text-muted-foreground'>
								{item.excerpt}
							</p>
						)}
					</div>
					{!compact && item.labels.length > 0 && (
						<div className='flex min-w-0 items-center gap-1.5'>
							{item.labels.slice(0, 2).map((tag) => (
								<Badge
									key={tag}
									variant='outline'
									className='h-5 min-w-0 px-1.5 text-muted-foreground'
									title={tag}
								>
									<span className='truncate'>{tag}</span>
								</Badge>
							))}
							{item.labels.length > 2 && (
								<span className='shrink-0 text-xs text-muted-foreground'>
									+{item.labels.length - 2}
								</span>
							)}
						</div>
					)}
					{item.total > 0 && (
						<div className='flex items-center gap-2 text-xs text-muted-foreground'>
							<CheckSquare className='size-3.5 shrink-0' aria-hidden />
							<Progress
								value={(item.checked / item.total) * 100}
								aria-label='Checklist completion'
								className='min-w-8 flex-1'
							/>
							<span className='tabular-nums'>
								{item.checked}/{item.total}
							</span>
						</div>
					)}
					<div className='flex items-center justify-between gap-2 border-t pt-2.5 text-xs text-muted-foreground'>
						<CardPeople owner={item.owner} assignees={item.assignees} />
						<span className='flex shrink-0 items-center gap-1.5'>
							{item.referenceCount > 0 && (
								<span
									className='flex items-center gap-1'
									title={`${item.referenceCount} linked records`}
								>
									<Link2 className='size-3.5' aria-hidden />
									{item.referenceCount}
								</span>
							)}
							<time
								className='flex items-center gap-1'
								dateTime={date.slice(0, 10)}
								title={`${item.dueDate ? 'Due' : 'Updated'} ${date}`}
							>
								<CalendarDays className='size-3.5' aria-hidden />
								{shortDate(date)}
							</time>
						</span>
					</div>
				</CardContent>
			</Card>
		</Link>
	)
})

function LaneCards({ items, compact }: { items: readonly BoardItem[]; compact: boolean }) {
	const root = useRef<HTMLDivElement>(null)
	const virtualizer = useVirtualizer({
		count: items.length,
		getScrollElement: () =>
			root.current?.querySelector<HTMLDivElement>('[data-slot=scroll-area-viewport]') ?? null,
		getItemKey: (index) => items[index]?.key ?? index,
		estimateSize: () => (compact ? 128 : 190),
		overscan: 5,
	})
	if (!items.length)
		return (
			<Empty className='min-h-16 flex-none rounded-md border border-dashed border-border/75 p-3'>
				<EmptyHeader>
					<EmptyTitle className='text-xs font-normal text-muted-foreground'>No items</EmptyTitle>
				</EmptyHeader>
			</Empty>
		)
	return (
		<ScrollArea
			ref={root}
			className='min-h-0 flex-1 [&_[data-slot=scroll-area-viewport]]:overscroll-y-contain'
		>
			<div className='relative w-full' style={{ height: virtualizer.getTotalSize() }}>
				{virtualizer.getVirtualItems().map((row) => {
					const item = items[row.index]
					if (!item) return null
					return (
						<div
							key={row.key}
							data-index={row.index}
							ref={virtualizer.measureElement}
							className='absolute inset-x-0 top-0 px-0.5 pb-2.5'
							style={{ transform: `translateY(${row.start}px)` }}
						>
							<BoardCard item={item} compact={compact} />
						</div>
					)
				})}
			</div>
		</ScrollArea>
	)
}

const Lane = memo(function Lane({
	status,
	items,
	compact,
}: {
	status: BoardStatus
	items: readonly BoardItem[]
	compact: boolean
}) {
	const info = statuses[status]
	return (
		<KanbanColumn
			disabled
			value={status}
			role='region'
			aria-label={info.label}
			className='min-h-0 min-w-0 opacity-100'
		>
			<Frame
				spacing='default'
				className='h-full min-h-0 gap-0 rounded-xl border bg-lane p-2 dark:bg-lane'
			>
				<FrameHeader className='flex flex-row items-center gap-2'>
					<span className={cn('size-2 shrink-0 rounded-full', info.color)} aria-hidden />
					<FrameTitle className='truncate'>{info.label}</FrameTitle>
					<Badge
						variant='outline'
						className='ml-auto h-5 min-w-5 justify-center px-1 tabular-nums text-muted-foreground'
					>
						{items.length}
					</Badge>
				</FrameHeader>
				<KanbanColumnContent value={status} className='min-h-0 flex-1'>
					<LaneCards items={items} compact={compact} />
				</KanbanColumnContent>
			</Frame>
		</KanbanColumn>
	)
})

const emptyItems: BoardItem[] = []

export const BoardLanes = memo(function BoardLanes({
	lanes,
	items,
	compact,
}: {
	lanes: readonly BoardStatus[]
	items: Record<string, BoardItem[]>
	compact: boolean
}) {
	return (
		<ScrollArea className='min-h-0 flex-1 [&_[data-slot=scroll-area-viewport]]:overscroll-x-contain'>
			<Kanban
				className='h-full'
				value={items}
				onValueChange={keepDisplayOrder}
				getItemValue={itemKey}
			>
				<KanbanBoard
					style={{ '--lane-count': lanes.length } as CSSProperties}
					className='taskset-lanes h-full min-h-0 gap-3 px-4 pb-4 sm:px-7'
				>
					{lanes.map((status) => (
						<Lane
							key={status}
							status={status}
							items={items[status] ?? emptyItems}
							compact={compact}
						/>
					))}
				</KanbanBoard>
			</Kanban>
			<ScrollBar orientation='horizontal' />
		</ScrollArea>
	)
})

export function BoardSkeleton() {
	return (
		<div
			aria-label='Loading board'
			role='status'
			className='grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden px-4 pb-4 sm:grid-cols-3 sm:px-7 xl:grid-cols-5'
		>
			{['todo', 'doing', 'done', 'blocked', 'canceled'].map((status) => (
				<Frame key={status} spacing='default' className='gap-3 border bg-lane'>
					<Skeleton className='h-5 w-28' />
					<Skeleton className='h-29 w-full' />
					<Skeleton className='h-32 w-full' />
				</Frame>
			))}
		</div>
	)
}
