import type { BoardDetail, BoardStatus } from '@taskset/contracts'
import { Alert, AlertDescription, AlertTitle } from '@taskset/ui/components/alert'
import { Button } from '@taskset/ui/components/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@taskset/ui/components/empty'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@taskset/ui/components/hover-card'
import { Marker, MarkerContent, MarkerIcon } from '@taskset/ui/components/marker'
import {
	MessageScroller,
	MessageScrollerButton,
	MessageScrollerContent,
	MessageScrollerItem,
	MessageScrollerProvider,
	MessageScrollerViewport,
} from '@taskset/ui/components/message-scroller'
import { Progress } from '@taskset/ui/components/progress'
import { ScrollArea } from '@taskset/ui/components/scroll-area'
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from '@taskset/ui/components/sheet'
import { Skeleton } from '@taskset/ui/components/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@taskset/ui/components/tabs'
import { cn } from '@taskset/ui/lib/utils'
import { Badge } from '@taskset/ui/reui/badge'
import {
	Timeline,
	TimelineDate,
	TimelineHeader,
	TimelineIndicator,
	TimelineItem,
	TimelineSeparator,
	TimelineTitle,
} from '@taskset/ui/reui/timeline'
import { AlertCircle, CalendarDays, CheckSquare, Copy, FileCheck, Link2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { PersonAvatar, Priority } from '@/components/board-lanes'
import { RecordCitation, RecordMarkdown } from '@/components/record-markdown'
import { RecordReferences } from '@/components/record-references'
import { boards, label, statuses } from '@/lib/boards'
import { fetchDetail } from '@/lib/workspace'

function StatusBadge({ status }: { status: BoardStatus }) {
	return (
		<Badge variant='outline'>
			<span className={cn('size-1.5 rounded-full', statuses[status].color)} aria-hidden />
			{statuses[status].label}
		</Badge>
	)
}

const headerFields = new Set([
	'id',
	'type',
	'title',
	'status',
	'priority',
	'createdAt',
	'updatedAt',
	'dueDate',
	'files',
	'directories',
])
const peopleFields = new Set(['owner', 'assignees', 'reviewers'])
const visibleFields = ['owner', 'assignees', 'reviewers', 'team', 'labels']

function Properties({ detail }: { detail: BoardDetail }) {
	const { metadata, aliases, references } = detail
	const targets = useMemo(
		() => new Map(references.map((target) => [target.key, target])),
		[references],
	)
	const fields = Object.entries(metadata)
		.filter(
			([name, value]) =>
				!headerFields.has(name) && value != null && (!Array.isArray(value) || value.length > 0),
		)
		.sort(([a], [b]) => {
			const order = (field: string) =>
				visibleFields.includes(field) ? visibleFields.indexOf(field) : visibleFields.length
			return order(a) - order(b)
		})
	if (!fields.length) return null
	return (
		<dl className='grid grid-cols-[7rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2.5 text-sm'>
			{fields.map(([name, value]) => (
				<div key={name} className='contents'>
					<dt className='pt-0.5 text-xs text-muted-foreground'>{label(name)}</dt>
					<dd className='flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5 text-xs'>
						{(Array.isArray(value) ? value : [value]).map((element: unknown) => {
							const text = String(element)
							const target = Object.hasOwn(aliases, text)
								? targets.get(aliases[text] ?? '')
								: undefined
							if (target)
								return (
									<RecordCitation key={text} target={target}>
										{target.title}
									</RecordCitation>
								)
							if (peopleFields.has(name))
								return (
									<span key={text} className='flex items-center gap-1.5'>
										<PersonAvatar person={text} />
										{text}
									</span>
								)
							if (name === 'labels')
								return (
									<Badge key={text} variant='outline' className='max-w-full break-all'>
										{text}
									</Badge>
								)
							return (
								<span key={text} className='wrap-anywhere'>
									{text}
								</span>
							)
						})}
					</dd>
				</div>
			))}
		</dl>
	)
}

function RecordDates({ detail }: { detail: BoardDetail }) {
	const { createdAt, updatedAt, dueDate } = detail.item
	const dates = [
		{ title: 'Created', date: createdAt },
		{ title: 'Updated', date: updatedAt },
		...(dueDate ? [{ title: 'Due', date: dueDate }] : []),
	].sort((a, b) => a.date.localeCompare(b.date))
	return (
		<Timeline defaultValue={0} className='gap-2'>
			{dates.map(({ title, date }, index) => (
				<TimelineItem
					key={title}
					step={index + 1}
					className='group-data-[orientation=vertical]/timeline:not-last:pb-3'
				>
					<TimelineIndicator className='size-2.5' />
					<TimelineSeparator />
					<TimelineHeader className='flex flex-row items-baseline gap-2'>
						<TimelineTitle className='text-xs font-medium'>{title}</TimelineTitle>
						<TimelineDate className='text-xs text-muted-foreground'>{date}</TimelineDate>
					</TimelineHeader>
				</TimelineItem>
			))}
		</Timeline>
	)
}

function ChecklistContext({ checked, total }: { checked: number; total: number }) {
	const percent = Math.round((100 * checked) / total)
	return (
		<HoverCard>
			<HoverCardTrigger render={<Button type='button' variant='outline' size='sm' />}>
				<CheckSquare data-icon='inline-start' /> {checked}/{total} checked
			</HoverCardTrigger>
			<HoverCardContent align='start' className='flex w-55 flex-col gap-2'>
				<span className='text-sm font-medium'>Checklist progress</span>
				<Progress value={percent} aria-label='Checklist completion' />
				<span className='text-xs text-muted-foreground'>
					{checked} completed, {total - checked} remaining
				</span>
			</HoverCardContent>
		</HoverCard>
	)
}

function Overview({ detail }: { detail: BoardDetail }) {
	return (
		<MessageScrollerProvider autoScroll={false} defaultScrollPosition='start'>
			<MessageScroller className='flex-1'>
				<MessageScrollerViewport role='region' aria-label='Record content'>
					<MessageScrollerContent role='presentation' className='min-h-0 gap-4 p-4 sm:p-5'>
						<MessageScrollerItem>
							<Properties detail={detail} />
						</MessageScrollerItem>
						<MessageScrollerItem>
							{detail.body.trim() ? (
								<RecordMarkdown detail={detail} />
							) : (
								<Empty className='border border-dashed'>
									<EmptyHeader>
										<EmptyTitle>No Markdown body</EmptyTitle>
										<EmptyDescription>This record contains properties only.</EmptyDescription>
									</EmptyHeader>
								</Empty>
							)}
						</MessageScrollerItem>
						<MessageScrollerItem>
							<div className='flex flex-col gap-3 border-t pt-4'>
								<h3 className='flex items-center gap-2 text-sm font-medium'>
									<CalendarDays className='size-4 text-muted-foreground' aria-hidden /> Dates
								</h3>
								<RecordDates detail={detail} />
							</div>
						</MessageScrollerItem>
					</MessageScrollerContent>
				</MessageScrollerViewport>
				<MessageScrollerButton direction='start' behavior='instant' />
			</MessageScroller>
		</MessageScrollerProvider>
	)
}

export default function RecordSheet({
	record,
	revision,
	close,
}: {
	record: string
	revision?: string
	close: () => void
}) {
	const [loaded, setLoaded] = useState<{
		record: string
		request: string
		detail?: BoardDetail
		error?: string
	}>()
	const [attempt, setAttempt] = useState(0)
	const [copyResult, setCopyResult] = useState<{ record: string; message: string }>()
	const current = loaded?.record === record ? loaded : undefined
	const detail = current?.detail
	const request = `${record}:${revision ?? ''}:${attempt}`
	const error = current?.request === request ? current.error : undefined

	useEffect(() => {
		const controller = new AbortController()
		void fetchDetail(record, controller.signal).then(
			(detail) => {
				if (!controller.signal.aborted) setLoaded({ record, request, detail })
			},
			(error: unknown) => {
				if (!controller.signal.aborted)
					setLoaded({
						record,
						request,
						error: error instanceof Error ? error.message : 'Unable to load this record.',
					})
			},
		)
		return () => controller.abort()
	}, [record, request])

	async function copy(value: string, success: string) {
		try {
			await navigator.clipboard.writeText(value)
			setCopyResult({ record, message: success })
		} catch {
			setCopyResult({ record, message: 'Could not copy' })
		}
	}

	return (
		<Sheet
			open
			onOpenChange={(open) => {
				if (!open) close()
			}}
		>
			<SheetContent className='gap-0 bg-background data-[side=right]:w-full data-[side=right]:sm:max-w-xl'>
				<SheetHeader className='gap-2.5 border-b pr-13'>
					{detail && (
						<div className='flex flex-wrap items-center gap-2'>
							<Badge variant='outline'>{boards[detail.item.kind].singular}</Badge>
							<code className='text-xs text-muted-foreground'>{detail.item.id}</code>
							<StatusBadge status={detail.item.status} />
							{detail.item.priority && <Priority value={detail.item.priority} />}
						</div>
					)}
					<SheetTitle className='text-xl leading-snug font-semibold wrap-anywhere'>
						{detail?.item.title ?? 'Record details'}
					</SheetTitle>
					<SheetDescription className='sr-only'>
						Workspace record and connected Markdown files
					</SheetDescription>
					{detail && (
						<div className='flex flex-wrap items-center gap-2'>
							<Button
								type='button'
								variant='outline'
								size='sm'
								onClick={() => void copy(window.location.href, 'Link copied')}
							>
								<Link2 data-icon='inline-start' /> Copy link
							</Button>
							{detail.item.total > 0 && (
								<ChecklistContext checked={detail.item.checked} total={detail.item.total} />
							)}
							{copyResult?.record === record && (
								<span role='status' className='text-xs text-muted-foreground'>
									{copyResult.message}
								</span>
							)}
						</div>
					)}
				</SheetHeader>
				{detail ? (
					<Tabs key={record} defaultValue='overview' className='min-h-0 flex-1 gap-0'>
						<div className='border-b px-4 sm:px-5'>
							<TabsList variant='line'>
								<TabsTrigger value='overview'>Overview</TabsTrigger>
								<TabsTrigger value='links'>
									References{' '}
									<span className='text-xs text-muted-foreground'>
										{detail.references.length + detail.backlinks.length}
									</span>
								</TabsTrigger>
							</TabsList>
						</div>
						<TabsContent value='overview' className='flex min-h-0 flex-1 flex-col'>
							<Overview detail={detail} />
						</TabsContent>
						<TabsContent value='links' className='flex min-h-0 flex-1 flex-col'>
							<ScrollArea className='min-h-0 flex-1'>
								<RecordReferences detail={detail} />
							</ScrollArea>
						</TabsContent>
						<div className='flex items-center gap-2 border-t px-4 py-2 sm:px-5'>
							<Marker className='min-w-0'>
								<MarkerIcon>
									<FileCheck />
								</MarkerIcon>
								<MarkerContent className='truncate text-xs' title={detail.item.path}>
									{detail.item.path}
								</MarkerContent>
							</Marker>
							<Button
								type='button'
								variant='ghost'
								size='icon-sm'
								aria-label='Copy source path'
								onClick={() => void copy(detail.item.path, 'Path copied')}
							>
								<Copy aria-hidden />
							</Button>
						</div>
					</Tabs>
				) : error ? (
					<div className='p-4 sm:p-5'>
						<Alert variant='destructive' role='alert'>
							<AlertCircle aria-hidden />
							<AlertTitle>Record unavailable</AlertTitle>
							<AlertDescription className='flex flex-col items-start gap-2'>
								{error}
								<Button
									type='button'
									size='sm'
									variant='outline'
									onClick={() => {
										setLoaded(undefined)
										setAttempt((value) => value + 1)
									}}
								>
									Retry
								</Button>
							</AlertDescription>
						</Alert>
					</div>
				) : (
					<div role='status' aria-label='Loading record' className='flex flex-col gap-3 p-4 sm:p-5'>
						<Skeleton className='h-6 w-40' />
						<Skeleton className='h-20 w-full' />
						<Skeleton className='h-40 w-full' />
					</div>
				)}
			</SheetContent>
		</Sheet>
	)
}
