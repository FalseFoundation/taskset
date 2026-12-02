import { Link } from '@tanstack/react-router'
import type { BoardDetail, BoardReference } from '@taskset/contracts'
import { buttonVariants } from '@taskset/ui/components/button'
import { Checkbox } from '@taskset/ui/components/checkbox'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@taskset/ui/components/hover-card'
import { cn } from '@taskset/ui/lib/utils'
import { Badge } from '@taskset/ui/reui/badge'
import { CornerDownRight } from 'lucide-react'
import type { PhrasingContent, Root } from 'mdast'
import { type ReactNode, useMemo } from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { SKIP, visit } from 'unist-util-visit'
import { boards, statuses } from '@/lib/boards'

const mention = /(?:[\w.%@~+/-]+\.md\b|\b[\da-f]{6}\b)/gi
const external = /^(?:https?:|mailto:)/i

export function RecordCitation({
	target,
	children,
}: {
	target: BoardReference
	children: ReactNode
}) {
	return (
		<HoverCard>
			<HoverCardTrigger
				render={
					<Link
						to='/'
						search={(previous) => ({ ...previous, record: target.key })}
						className={cn(
							buttonVariants({ variant: 'link', size: 'xs' }),
							'inline h-auto min-w-0 px-0 py-0 text-inherit font-medium whitespace-normal text-primary underline decoration-primary/45 underline-offset-3 hover:decoration-primary',
						)}
					/>
				}
			>
				{children}
			</HoverCardTrigger>
			<HoverCardContent align='start' className='w-65'>
				<div className='flex min-w-0 flex-col gap-2'>
					<span className='flex items-center gap-2'>
						<Badge variant='outline'>{boards[target.kind].singular}</Badge>
						<code className='text-xs text-muted-foreground'>{target.id}</code>
					</span>
					<span className='text-sm font-medium wrap-break-word'>{target.title}</span>
					<span className='text-xs text-muted-foreground'>{statuses[target.status].label}</span>
				</div>
			</HoverCardContent>
		</HoverCard>
	)
}

function aliasesFor(detail: BoardDetail) {
	const records = new Map(detail.references.map((target) => [target.key, target]))
	const aliases = new Map<string, BoardReference>()
	for (const [source, key] of Object.entries(detail.aliases)) {
		const target = records.get(key)
		if (target) {
			aliases.set(source, target)
			aliases.set(encodeURI(source), target)
		}
	}
	return aliases
}

function autoLinkReferences(aliases: ReadonlyMap<string, BoardReference>) {
	return () => (tree: Root) => {
		visit(tree, (node, index, parent) => {
			if (node.type === 'link' || node.type === 'linkReference' || node.type === 'code') return SKIP
			if (node.type !== 'text' || index == null || !parent) return
			const parts: PhrasingContent[] = []
			let offset = 0
			for (const match of node.value.matchAll(mention)) {
				const value = match[0]
				if (!aliases.has(value)) continue
				if (match.index > offset)
					parts.push({ type: 'text', value: node.value.slice(offset, match.index) })
				parts.push({ type: 'link', url: value, children: [{ type: 'text', value }] })
				offset = match.index + value.length
			}
			if (offset === 0) return
			if (offset < node.value.length) parts.push({ type: 'text', value: node.value.slice(offset) })
			parent.children.splice(index, 1, ...parts)
			return index + parts.length
		})
	}
}

function markdownComponents(aliases: ReadonlyMap<string, BoardReference>): Components {
	return {
		a: ({ children, href, node: _node, ...props }) => {
			const target = href && aliases.get(href)
			if (target) return <RecordCitation target={target}>{children}</RecordCitation>
			if (href?.startsWith('#'))
				return (
					<a {...props} href={href}>
						{children}
					</a>
				)
			if (href && external.test(href))
				return (
					<a {...props} href={href} target='_blank' rel='noopener noreferrer'>
						{children}
					</a>
				)
			return (
				<span className='text-muted-foreground' title={href}>
					{children}
				</span>
			)
		},
		code: ({ children, node: _node, ...props }) => {
			const target = typeof children === 'string' && aliases.get(children)
			return target ? (
				<RecordCitation target={target}>{children}</RecordCitation>
			) : (
				<code {...props}>{children}</code>
			)
		},
		input: ({ checked }) => (
			<Checkbox
				className='inline-flex'
				checked={checked ?? false}
				disabled
				aria-label={checked ? 'Completed checklist item' : 'Incomplete checklist item'}
			/>
		),
		img: ({ alt, src }) => (
			<span className='inline-flex items-center gap-1 text-muted-foreground'>
				<CornerDownRight className='size-3.5' aria-hidden />
				{typeof src === 'string' && external.test(src) ? (
					<a href={src} target='_blank' rel='noopener noreferrer'>
						{alt || 'Image'}
					</a>
				) : (
					<span title={typeof src === 'string' ? src : undefined}>{alt || 'Image'}</span>
				)}
			</span>
		),
	}
}

export function RecordMarkdown({ detail }: { detail: BoardDetail }) {
	const aliases = useMemo(() => aliasesFor(detail), [detail])
	const plugins = useMemo(() => [remarkGfm, autoLinkReferences(aliases)], [aliases])
	const components = useMemo(() => markdownComponents(aliases), [aliases])
	return (
		<div className='record-markdown min-w-0 text-sm'>
			<Markdown remarkPlugins={plugins} components={components} skipHtml>
				{detail.body}
			</Markdown>
		</div>
	)
}
