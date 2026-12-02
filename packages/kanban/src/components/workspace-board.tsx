import { useDebouncedValue } from '@tanstack/react-pacer'
import { Link } from '@tanstack/react-router'
import type { BoardKind, BoardStatus } from '@taskset/contracts'
import { Alert, AlertDescription, AlertTitle } from '@taskset/ui/components/alert'
import { Button } from '@taskset/ui/components/button'
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from '@taskset/ui/components/empty'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@taskset/ui/components/input-group'
import { Kbd } from '@taskset/ui/components/kbd'
import {
	Menubar,
	MenubarCheckboxItem,
	MenubarContent,
	MenubarItem,
	MenubarMenu,
	MenubarSeparator,
	MenubarTrigger,
} from '@taskset/ui/components/menubar'
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@taskset/ui/components/select'
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarInset,
	SidebarMenu,
	SidebarMenuBadge,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarProvider,
	SidebarRail,
	SidebarTrigger,
	useSidebar,
} from '@taskset/ui/components/sidebar'
import { IconStack } from '@taskset/ui/reui/icon-stack'
import { IconTile } from '@taskset/ui/reui/icon-tile'
import {
	AlertCircle,
	ArrowDownWideNarrow,
	ChevronRight,
	CircleCheck,
	Folder,
	LayoutGrid,
	Moon,
	RefreshCw,
	Search,
	Settings2,
	Sun,
	UsersRound,
} from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { BoardLanes, BoardSkeleton } from '@/components/board-lanes'
import { type BoardSort, boards, groupItems, peopleFor, sortLabels } from '@/lib/boards'
import { persistDisplay, readDisplay } from '@/lib/display'
import { useWorkspace } from '@/lib/workspace'

const RecordSheet = lazy(() => import('@/components/record-sheet'))
const BoardSettings = lazy(() => import('@/components/board-settings'))

const boardKinds = Object.keys(boards) as BoardKind[]
const emptyLanes: BoardStatus[] = []
const emptyItems = [] as const
const sortItems = Object.entries(sortLabels).map(([value, label]) => ({ value, label }))
const unassigned = '@unassigned'

function BoardSidebar({
	board,
	name,
	counts,
	dark,
	toggleTheme,
}: {
	board: BoardKind
	name?: string
	counts: Partial<Record<BoardKind, number>>
	dark: boolean
	toggleTheme: () => void
}) {
	const { setOpenMobile } = useSidebar()
	return (
		<Sidebar collapsible='icon' aria-label='Workspace boards'>
			<SidebarHeader className='h-14 justify-center border-b px-3 group-data-[collapsible=icon]:px-2'>
				<div className='flex min-w-0 items-center gap-2.5'>
					<IconTile size='sm' variant='solid' className='shrink-0 rounded-lg'>
						<LayoutGrid aria-hidden />
					</IconTile>
					<div className='flex min-w-0 flex-col group-data-[collapsible=icon]:hidden'>
						<span className='truncate text-sm leading-4 font-semibold'>Taskset</span>
						<span className='truncate text-xs leading-4 text-muted-foreground'>
							Workspace boards
						</span>
					</div>
				</div>
			</SidebarHeader>
			<SidebarContent className='gap-1 px-2 py-2 group-data-[collapsible=icon]:px-0'>
				<SidebarGroup>
					<SidebarGroupLabel className='px-1 text-[0.6875rem] font-semibold tracking-wider text-muted-foreground uppercase'>
						Boards
					</SidebarGroupLabel>
					<SidebarGroupContent>
						<SidebarMenu>
							{boardKinds.map((kind) => {
								const { label, icon: Icon } = boards[kind]
								return (
									<SidebarMenuItem key={kind}>
										<SidebarMenuButton
											isActive={board === kind}
											tooltip={label}
											className='h-8 data-active:bg-primary/10 data-active:text-primary'
											render={
												<Link
													to='/'
													search={kind === 'task' ? {} : { board: kind }}
													aria-current={board === kind ? 'page' : undefined}
													onClick={() => setOpenMobile(false)}
												/>
											}
										>
											<Icon aria-hidden />
											<span>{label}</span>
										</SidebarMenuButton>
										{name && (
											<SidebarMenuBadge className='text-muted-foreground'>
												{counts[kind] ?? 0}
											</SidebarMenuBadge>
										)}
									</SidebarMenuItem>
								)
							})}
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>
			</SidebarContent>
			<SidebarFooter className='gap-2 border-t p-3 group-data-[collapsible=icon]:px-2'>
				<div className='flex min-w-0 items-center gap-2 group-data-[collapsible=icon]:hidden'>
					<IconTile size='sm' variant='elevated' className='shrink-0'>
						<Folder aria-hidden />
					</IconTile>
					<div className='flex min-w-0 flex-col leading-4'>
						<span className='truncate text-xs font-medium' title={name}>
							{name ?? 'Workspace'}
						</span>
						<span className='truncate text-xs text-muted-foreground'>Local workspace</span>
					</div>
				</div>
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton
							type='button'
							onClick={toggleTheme}
							tooltip={dark ? 'Light theme' : 'Dark theme'}
							className='text-muted-foreground'
						>
							{dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
							<span>{dark ? 'Light theme' : 'Dark theme'}</span>
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarFooter>
			<SidebarRail />
		</Sidebar>
	)
}

function BoardEmpty({ filtered, clear }: { filtered: boolean; clear: () => void }) {
	return (
		<Empty className='mx-4 min-h-0 flex-1 border border-dashed bg-lane/55 sm:mx-7'>
			<EmptyHeader>
				<EmptyMedia>
					<IconStack>
						{filtered ? <Search className='size-5' /> : <LayoutGrid className='size-5' />}
					</IconStack>
				</EmptyMedia>
				<EmptyTitle>{filtered ? 'No matching records' : 'This board is empty'}</EmptyTitle>
				<EmptyDescription>
					{filtered
						? 'Try a different search or clear your filters.'
						: 'Records in this workspace will appear here as they are added.'}
				</EmptyDescription>
			</EmptyHeader>
			{filtered && (
				<EmptyContent>
					<Button type='button' variant='outline' size='sm' onClick={clear}>
						Clear filters
					</Button>
				</EmptyContent>
			)}
		</Empty>
	)
}

export function WorkspaceBoard({
	board,
	record,
	closeRecord,
}: {
	board: BoardKind
	record?: string
	closeRecord: () => void
}) {
	const { state, items: result, refresh } = useWorkspace(board)
	const items = result ?? emptyItems
	const [display, setDisplay] = useState(readDisplay)
	const [settingsOpen, setSettingsOpen] = useState(false)
	const [search, setSearch] = useState('')
	const [person, setPerson] = useState('')
	const [sort, setSort] = useState<BoardSort>('board')
	const [searchTerm] = useDebouncedValue(search, { wait: 110 })
	const searchInput = useRef<HTMLInputElement>(null)
	const people = useMemo(() => peopleFor(items), [items])
	const peopleOptions = useMemo(
		() => [
			{ value: '', label: 'Everyone' },
			{ value: unassigned, label: 'Unassigned' },
			...people.map((name) => ({ value: name, label: name })),
		],
		[people],
	)
	const currentPerson = person === unassigned || people.includes(person) ? person : ''
	const boardDefinition = state.workspace?.boards.find(({ kind }) => kind === board)
	const configured = boardDefinition?.statuses ?? emptyLanes
	const ordered = useMemo(() => {
		const saved = display.laneOrder[board]?.filter((lane) => configured.includes(lane)) ?? []
		return [...new Set([...saved, ...configured])]
	}, [board, configured, display.laneOrder])
	const { itemsByStatus, matched } = useMemo(
		() =>
			groupItems(
				items,
				ordered,
				searchTerm,
				currentPerson === unassigned ? null : currentPerson,
				sort,
			),
		[items, ordered, searchTerm, currentPerson, sort],
	)
	const lanes = useMemo(
		() =>
			display.hideEmpty
				? ordered.filter((status) => (itemsByStatus[status]?.length ?? 0) > 0)
				: ordered,
		[display.hideEmpty, itemsByStatus, ordered],
	)
	const activeFilters = Boolean(search.trim() || currentPerson)
	const workspace = state.workspace?.workspace
	const BoardIcon = boards[board].icon
	const total = state.counts[board] ?? 0

	useEffect(() => {
		persistDisplay(display)
	}, [display])

	useEffect(() => {
		const focusSearch = (event: KeyboardEvent) => {
			const target = event.target
			if (
				event.key !== '/' ||
				event.metaKey ||
				event.ctrlKey ||
				event.altKey ||
				record ||
				settingsOpen ||
				(target instanceof HTMLElement &&
					(target.isContentEditable || target.matches('input, textarea, select')))
			)
				return
			event.preventDefault()
			searchInput.current?.focus()
		}
		window.addEventListener('keydown', focusSearch)
		return () => window.removeEventListener('keydown', focusSearch)
	}, [record, settingsOpen])

	function clearFilters() {
		setSearch('')
		setPerson('')
	}

	return (
		<SidebarProvider
			className='h-dvh min-h-0 overflow-hidden'
			style={{ '--sidebar-width': '13.5rem' } as React.CSSProperties}
		>
			<BoardSidebar
				board={board}
				name={workspace}
				counts={state.counts}
				dark={display.dark}
				toggleTheme={() => setDisplay((value) => ({ ...value, dark: !value.dark }))}
			/>
			<SidebarInset className='min-h-0 min-w-0 overflow-hidden'>
				<header className='flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 sm:px-7'>
					<div className='flex min-w-0 items-center gap-2.5 text-sm'>
						<SidebarTrigger type='button' />
						<span className='truncate text-muted-foreground'>{workspace ?? 'Workspace'}</span>
						<ChevronRight className='size-3.5 shrink-0 text-muted-foreground' aria-hidden />
						<span className='truncate font-medium'>{boards[board].label}</span>
					</div>
					<Button
						type='button'
						size='sm'
						variant='ghost'
						className='shrink-0 text-muted-foreground'
						onClick={() => void refresh()}
						disabled={state.refreshing}
					>
						<RefreshCw
							data-icon='inline-start'
							className={state.refreshing ? 'motion-safe:animate-spin' : undefined}
						/>
						<span className='hidden sm:inline'>Refresh</span>
						<span className='sr-only sm:hidden'>Refresh board</span>
					</Button>
				</header>

				<section
					aria-label={`${boards[board].label} board`}
					className='flex min-h-0 flex-1 flex-col gap-5 pt-5'
				>
					<div className='flex min-w-0 flex-col gap-4 px-4 sm:px-7'>
						<div className='flex min-w-0 items-center gap-3'>
							<IconTile variant='outline' className='bg-card text-primary'>
								<BoardIcon aria-hidden />
							</IconTile>
							<div className='flex min-w-0 flex-col gap-0.5'>
								<h1 className='truncate text-2xl font-semibold tracking-tight sm:text-[1.75rem]'>
									{boards[board].label}
								</h1>
								<p role='status' className='text-xs text-muted-foreground'>
									{state.workspace
										? activeFilters
											? `${matched} of ${total} records`
											: `${total} ${total === 1 ? 'record' : 'records'} across ${configured.length} statuses`
										: 'Loading workspace…'}
								</p>
							</div>
						</div>

						<div className='flex min-w-0 flex-wrap items-center gap-2'>
							<InputGroup className='min-w-40 flex-1 sm:max-w-72'>
								<InputGroupAddon>
									<Search aria-hidden />
								</InputGroupAddon>
								<InputGroupInput
									ref={searchInput}
									value={search}
									onChange={(event) => setSearch(event.target.value)}
									aria-label='Search board'
									placeholder={`Search ${boards[board].label.toLowerCase()}…`}
								/>
								<InputGroupAddon align='inline-end' className='hidden sm:flex'>
									<Kbd>/</Kbd>
								</InputGroupAddon>
							</InputGroup>
							<Select
								items={peopleOptions}
								value={currentPerson}
								onValueChange={(value) => setPerson(value ?? '')}
							>
								<SelectTrigger size='sm' aria-label='Filter by person' className='max-w-40'>
									<UsersRound aria-hidden />
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectGroup>
										{peopleOptions.map(({ value, label }) => (
											<SelectItem key={value} value={value}>
												{label}
											</SelectItem>
										))}
									</SelectGroup>
								</SelectContent>
							</Select>
							<Select
								items={sortItems}
								value={sort}
								onValueChange={(value) => {
									if (value) setSort(value as BoardSort)
								}}
							>
								<SelectTrigger size='sm' aria-label='Sort cards' className='max-w-44'>
									<ArrowDownWideNarrow aria-hidden />
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectGroup>
										{sortItems.map(({ value, label }) => (
											<SelectItem key={value} value={value}>
												{label}
											</SelectItem>
										))}
									</SelectGroup>
								</SelectContent>
							</Select>
							<Menubar className='ml-auto h-auto border-0 bg-transparent p-0'>
								<MenubarMenu>
									<MenubarTrigger className='gap-1.5 border border-border bg-background px-2 text-sm'>
										<Settings2 aria-hidden className='size-3.5' /> View
									</MenubarTrigger>
									<MenubarContent align='end'>
										<MenubarCheckboxItem
											checked={display.compact}
											onCheckedChange={(compact) => setDisplay((value) => ({ ...value, compact }))}
										>
											Compact cards
										</MenubarCheckboxItem>
										<MenubarCheckboxItem
											checked={display.hideEmpty}
											onCheckedChange={(hideEmpty) =>
												setDisplay((value) => ({ ...value, hideEmpty }))
											}
										>
											Hide empty lanes
										</MenubarCheckboxItem>
										<MenubarSeparator />
										<MenubarItem disabled={!boardDefinition} onClick={() => setSettingsOpen(true)}>
											Customize board
										</MenubarItem>
									</MenubarContent>
								</MenubarMenu>
							</Menubar>
						</div>
						{state.error && (
							<Alert variant='destructive' role='alert'>
								<AlertCircle aria-hidden />
								<AlertTitle>
									{state.workspace ? 'Workspace refresh failed' : 'Could not load workspace'}
								</AlertTitle>
								<AlertDescription className='break-words'>
									{state.error}
									<Button type='button' variant='outline' size='sm' onClick={() => void refresh()}>
										Retry
									</Button>
								</AlertDescription>
							</Alert>
						)}
					</div>
					{!state.workspace ? (
						!state.error && <BoardSkeleton />
					) : total === 0 || (activeFilters && matched === 0) ? (
						<BoardEmpty filtered={activeFilters && total > 0} clear={clearFilters} />
					) : (
						<BoardLanes key={board} lanes={lanes} items={itemsByStatus} compact={display.compact} />
					)}
				</section>
				<footer className='flex shrink-0 items-center justify-between gap-3 border-t px-4 py-2 text-xs text-muted-foreground sm:px-7'>
					<span className='flex min-w-0 items-center gap-1.5'>
						<CircleCheck className='size-3.5 shrink-0 text-success' aria-hidden />
						<span className='truncate'>Read-only workspace</span>
					</span>
					<span className='hidden shrink-0 sm:inline'>Updates from Markdown</span>
				</footer>
			</SidebarInset>
			{record && (
				<Suspense fallback={null}>
					<RecordSheet record={record} revision={state.revision} close={closeRecord} />
				</Suspense>
			)}
			{settingsOpen && (
				<Suspense fallback={null}>
					<BoardSettings
						board={board}
						display={display}
						lanes={ordered}
						onChange={setDisplay}
						close={() => setSettingsOpen(false)}
					/>
				</Suspense>
			)}
		</SidebarProvider>
	)
}
