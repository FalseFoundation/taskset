import type { BoardKind, BoardStatus } from '@taskset/contracts'
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from '@taskset/ui/components/alert-dialog'
import { Button } from '@taskset/ui/components/button'
import { Item, ItemContent, ItemDescription, ItemTitle } from '@taskset/ui/components/item'
import {
	Questionnaire,
	QuestionnaireActions,
	QuestionnaireChoice,
	QuestionnaireChoiceDescription,
	QuestionnaireChoices,
	QuestionnaireDescription,
	QuestionnaireItem,
	QuestionnaireSubmit,
	QuestionnaireTitle,
} from '@taskset/ui/components/questionnaire'
import { ScrollArea } from '@taskset/ui/components/scroll-area'
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from '@taskset/ui/components/sheet'
import { cn } from '@taskset/ui/lib/utils'
import { Sortable, SortableItem, SortableItemHandle } from '@taskset/ui/reui/sortable'
import { ArrowDown, ArrowUp, GripVertical, RotateCcw } from 'lucide-react'
import { type Dispatch, type FormEvent, type SetStateAction, useEffect, useState } from 'react'
import { boards, statuses } from '@/lib/boards'
import { type BoardDisplay, defaultDisplay } from '@/lib/display'

const presets = [
	{
		value: 'full',
		label: 'Full board',
		hint: 'Show card excerpts, tags, and every status.',
		compact: false,
		hideEmpty: false,
	},
	{
		value: 'compact',
		label: 'Compact board',
		hint: 'Fit more cards in every lane.',
		compact: true,
		hideEmpty: false,
	},
	{
		value: 'focused',
		label: 'Populated lanes',
		hint: 'Use compact cards and hide empty statuses.',
		compact: true,
		hideEmpty: true,
	},
]

const questions = [
	{ name: 'preset', required: true, choices: presets.map(({ value }) => ({ value })) },
]
const identity = (value: BoardStatus) => value

export default function BoardSettings({
	board,
	display,
	lanes,
	onChange,
	close,
}: {
	board: BoardKind
	display: BoardDisplay
	lanes: BoardStatus[]
	onChange: Dispatch<SetStateAction<BoardDisplay>>
	close: () => void
}) {
	const [confirmation, setConfirmation] = useState(false)
	const [notice, setNotice] = useState('')
	const selected = presets.find(
		(preset) => preset.compact === display.compact && preset.hideEmpty === display.hideEmpty,
	)?.value

	useEffect(() => {
		if (!notice) return
		const timer = window.setTimeout(() => setNotice(''), 3500)
		return () => window.clearTimeout(timer)
	}, [notice])

	function saveOrder(value: BoardStatus[]) {
		onChange((previous) => ({ ...previous, laneOrder: { ...previous.laneOrder, [board]: value } }))
	}

	function move(index: number, direction: number) {
		const next = [...lanes]
		const item = next[index]
		if (!item) return
		next.splice(index, 1)
		next.splice(index + direction, 0, item)
		saveOrder(next)
	}

	function applyPreset(event: FormEvent<HTMLFormElement>) {
		event.preventDefault()
		const value = new FormData(event.currentTarget).get('preset')
		const preset = presets.find((candidate) => candidate.value === value)
		if (!preset) return
		onChange((previous) => ({ ...previous, compact: preset.compact, hideEmpty: preset.hideEmpty }))
		setNotice(`${preset.label} applied`)
	}

	return (
		<Sheet
			open
			onOpenChange={(open) => {
				if (!open) close()
			}}
		>
			<SheetContent className='gap-0 bg-background data-[side=right]:w-full'>
				<SheetHeader className='border-b'>
					<SheetTitle>Customize board</SheetTitle>
					<SheetDescription>Choose how this browser displays your workspace.</SheetDescription>
				</SheetHeader>
				<ScrollArea className='min-h-0 flex-1'>
					<div className='flex flex-col gap-6 p-4'>
						<Questionnaire key={selected} items={questions} onSubmit={applyPreset}>
							<QuestionnaireItem name='preset' required className='flex flex-col gap-2'>
								<QuestionnaireTitle className='text-sm font-medium'>
									Display preset
								</QuestionnaireTitle>
								<QuestionnaireDescription className='text-xs'>
									Applies across your boards.
								</QuestionnaireDescription>
								<QuestionnaireChoices>
									{presets.map(({ value, label, hint }) => (
										<QuestionnaireChoice
											key={value}
											value={value}
											defaultChecked={selected === value}
										>
											{label}
											<QuestionnaireChoiceDescription>{hint}</QuestionnaireChoiceDescription>
										</QuestionnaireChoice>
									))}
								</QuestionnaireChoices>
							</QuestionnaireItem>
							<QuestionnaireActions className='justify-start gap-2 pt-2'>
								<QuestionnaireSubmit size='sm'>Apply preset</QuestionnaireSubmit>
								<span role='status' className='text-xs text-muted-foreground'>
									{notice}
								</span>
							</QuestionnaireActions>
						</Questionnaire>
						<div className='flex flex-col gap-2.5'>
							<div className='flex flex-col gap-1'>
								<h3 className='text-sm font-medium'>{boards[board].singular} lane order</h3>
								<p className='text-xs text-muted-foreground'>
									Drag lanes or use the arrow buttons.
								</p>
							</div>
							<Sortable
								value={lanes}
								onValueChange={saveOrder}
								getItemValue={identity}
								role='list'
								aria-label='Status lane order'
								className='flex flex-col gap-1.5'
							>
								{lanes.map((status, index) => (
									<SortableItem
										key={status}
										value={status}
										role='listitem'
										tabIndex={-1}
										className='flex items-center gap-1.5 rounded-lg border bg-card p-1.5'
									>
										<SortableItemHandle
											render={
												<Button
													type='button'
													variant='ghost'
													size='icon-sm'
													aria-label={`Drag ${statuses[status].label}`}
													className='touch-none'
												/>
											}
										>
											<GripVertical aria-hidden />
										</SortableItemHandle>
										<span
											aria-hidden
											className={cn('size-2 shrink-0 rounded-full', statuses[status].color)}
										/>
										<span className='min-w-0 flex-1 truncate text-sm'>
											{statuses[status].label}
										</span>
										<Button
											type='button'
											variant='ghost'
											size='icon-xs'
											aria-label={`Move ${statuses[status].label} up`}
											disabled={index === 0}
											onClick={() => move(index, -1)}
										>
											<ArrowUp aria-hidden />
										</Button>
										<Button
											type='button'
											variant='ghost'
											size='icon-xs'
											aria-label={`Move ${statuses[status].label} down`}
											disabled={index === lanes.length - 1}
											onClick={() => move(index, 1)}
										>
											<ArrowDown aria-hidden />
										</Button>
									</SortableItem>
								))}
							</Sortable>
						</div>
						<AlertDialog open={confirmation} onOpenChange={setConfirmation}>
							<AlertDialogTrigger
								render={<Button type='button' size='sm' variant='outline' className='self-start' />}
							>
								<RotateCcw data-icon='inline-start' /> Reset display
							</AlertDialogTrigger>
							<AlertDialogContent>
								<AlertDialogHeader>
									<AlertDialogTitle>Reset display preferences?</AlertDialogTitle>
									<AlertDialogDescription>
										Restore the default card layout and lane order in this browser.
									</AlertDialogDescription>
								</AlertDialogHeader>
								<Item size='sm' variant='muted'>
									<ItemContent>
										<ItemTitle>All boards</ItemTitle>
										<ItemDescription>Full cards and the workspace status order</ItemDescription>
									</ItemContent>
								</Item>
								<AlertDialogFooter>
									<AlertDialogCancel type='button' size='sm'>
										Cancel
									</AlertDialogCancel>
									<AlertDialogAction
										type='button'
										size='sm'
										onClick={() => {
											onChange((previous) => ({ ...defaultDisplay, dark: previous.dark }))
											setConfirmation(false)
											setNotice('Display preferences reset')
										}}
									>
										Reset display
									</AlertDialogAction>
								</AlertDialogFooter>
							</AlertDialogContent>
						</AlertDialog>
					</div>
				</ScrollArea>
			</SheetContent>
		</Sheet>
	)
}
