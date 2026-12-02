import type { BoardKind, BoardStatus } from '@taskset/contracts'
import { boards, statuses } from './boards'

const storageKey = 'taskset.kanban.display'

export interface BoardDisplay {
	compact: boolean
	hideEmpty: boolean
	dark: boolean
	laneOrder: Partial<Record<BoardKind, BoardStatus[]>>
}

export const defaultDisplay: BoardDisplay = {
	compact: false,
	hideEmpty: false,
	dark: true,
	laneOrder: {},
}

function validBoard(value: string): value is BoardKind {
	return Object.hasOwn(boards, value)
}

function validStatus(value: unknown): value is BoardStatus {
	return typeof value === 'string' && Object.hasOwn(statuses, value)
}

export function readDisplay(): BoardDisplay {
	try {
		const value = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
		const order = value.laneOrder && typeof value.laneOrder === 'object' ? value.laneOrder : {}
		return {
			compact: value.compact === true,
			hideEmpty: value.hideEmpty === true,
			dark: value.dark !== false,
			laneOrder: Object.fromEntries(
				Object.entries(order).flatMap(([kind, lanes]) =>
					validBoard(kind) && Array.isArray(lanes) ? [[kind, lanes.filter(validStatus)]] : [],
				),
			),
		}
	} catch {
		return defaultDisplay
	}
}

export function persistDisplay(display: BoardDisplay) {
	document.documentElement.classList.toggle('dark', display.dark)
	try {
		localStorage.setItem(storageKey, JSON.stringify(display))
	} catch {
		// Browser storage is optional.
	}
}
