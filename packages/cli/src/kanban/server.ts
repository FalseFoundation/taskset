import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createReadStream, watch } from 'node:fs'
import { access, stat } from 'node:fs/promises'
import { createServer, type ServerResponse } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Repository } from '@taskset/core'
import { readBoardWorkspace } from './workspace.ts'

const hostname = '127.0.0.1'
const defaultPort = 4173
const contentTypes: Readonly<Record<string, string>> = {
	'.css': 'text/css; charset=utf-8',
	'.html': 'text/html; charset=utf-8',
	'.ico': 'image/x-icon',
	'.js': 'text/javascript; charset=utf-8',
	'.svg': 'image/svg+xml',
	'.woff2': 'font/woff2',
}
const contentPolicy = [
	"default-src 'self'",
	"script-src 'self' 'unsafe-inline'",
	"style-src 'self' 'unsafe-inline'",
	"img-src 'self' data:",
	"object-src 'none'",
	"frame-ancestors 'none'",
	"base-uri 'none'",
	"form-action 'none'",
].join('; ')

function json(response: ServerResponse, status: number, body: unknown) {
	response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
	response.end(JSON.stringify(body))
}

function workspaceCache(repository: Repository) {
	let generation = 0
	let lastRead = 0
	let current:
		| { generation: number; data: Awaited<ReturnType<typeof readBoardWorkspace>> }
		| undefined
	let pending: Promise<Awaited<ReturnType<typeof readBoardWorkspace>>> | undefined
	const invalidate = () => {
		generation += 1
	}
	let watcher: ReturnType<typeof watch> | undefined
	try {
		watcher = watch(repository.dataDirectory, { recursive: true, persistent: false }, (_, file) => {
			if (!file || /\.md$/i.test(file) || !path.extname(file)) invalidate()
		})
		watcher.on('error', () => {
			watcher?.close()
			watcher = undefined
			invalidate()
		})
	} catch {
		// Expiring the cache also covers filesystems where recursive watching is unavailable.
	}
	return {
		close: () => watcher?.close(),
		read(force = false) {
			if (pending) return pending
			const maxAge = watcher ? 60_000 : 5_000
			if (!force && current?.generation === generation && Date.now() - lastRead < maxAge) {
				return Promise.resolve(current.data)
			}
			const reading = generation
			pending = readBoardWorkspace(repository)
				.then((data) => {
					current = { generation: reading, data }
					lastRead = Date.now()
					return data
				})
				.finally(() => {
					pending = undefined
				})
			return pending
		},
	}
}

export async function startKanbanServer(
	repository: Repository,
	{ port = 0, assets = fileURLToPath(new URL('../kanban-assets/', import.meta.url)) } = {},
) {
	const shell = path.join(assets, '_shell.html')
	try {
		await access(shell)
	} catch {
		throw new Error(
			'Kanban assets are missing. Build the CLI with `pnpm exec turbo run build --filter=@taskset/cli`.',
		)
	}
	const cache = workspaceCache(repository)
	let origin = ''
	const server = createServer(async (request, response) => {
		response.setHeader('X-Content-Type-Options', 'nosniff')
		response.setHeader('Referrer-Policy', 'no-referrer')
		response.setHeader('Content-Security-Policy', contentPolicy)
		if (`http://${request.headers.host}` !== origin) {
			json(response, 403, { error: 'Invalid workspace host' })
			return
		}
		if (request.method !== 'GET' && request.method !== 'HEAD') {
			response.setHeader('Allow', 'GET, HEAD')
			json(response, 405, { error: 'Method not allowed' })
			return
		}
		try {
			const url = new URL(request.url ?? '/', origin)
			const detail = /^\/api\/records\/([a-z]+:[\da-f]{6})$/.exec(url.pathname)
			if (url.pathname === '/api/workspace' || detail?.[1]) {
				response.setHeader('Cache-Control', 'no-cache')
				const state = await cache.read(url.searchParams.get('refresh') === '1')
				if (detail?.[1]) {
					const item = state.detail(detail[1])
					json(
						response,
						item ? 200 : 404,
						item ?? { error: 'This record is no longer in the workspace.' },
					)
					return
				}
				response.setHeader('ETag', state.etag)
				if (request.headers['if-none-match'] === state.etag) {
					response.writeHead(304).end()
					return
				}
				response
					.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
					.end(state.json)
				return
			}

			const relative = url.pathname === '/' ? '_shell.html' : url.pathname.slice(1)
			if (relative !== '_shell.html' && !/^assets\/[\w./-]+$/.test(relative)) {
				json(response, 404, { error: 'Page not found' })
				return
			}
			const file = path.resolve(assets, relative)
			if (!file.startsWith(`${path.resolve(assets)}${path.sep}`)) {
				json(response, 404, { error: 'Page not found' })
				return
			}
			const info = await stat(file).catch(() => undefined)
			if (!info?.isFile()) {
				json(response, 404, { error: 'Asset not found' })
				return
			}
			response.writeHead(200, {
				'Content-Type': contentTypes[path.extname(file)] ?? 'application/octet-stream',
				'Content-Length': info.size,
				'Cache-Control':
					relative === '_shell.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
			})
			if (request.method === 'HEAD') response.end()
			else {
				const stream = createReadStream(file)
				stream.on('error', () => response.destroy())
				response.on('close', () => stream.destroy())
				stream.pipe(response)
			}
		} catch (error) {
			json(response, 500, {
				error: error instanceof Error ? error.message : 'Unable to read the workspace.',
			})
		}
	})
	server.once('close', cache.close)
	server.listen(port, hostname)
	try {
		await once(server, 'listening')
	} catch (error) {
		cache.close()
		throw error
	}
	const address = server.address()
	if (!address || typeof address === 'string') {
		server.close()
		throw new Error('Unable to determine the Kanban port.')
	}
	origin = `http://${hostname}:${address.port}`
	return { server, origin }
}

export async function serveKanban(
	repository: Repository,
	options: { port?: number; open?: boolean; assets?: string },
	write: (message: string) => void,
	writeError: (message: string) => void,
) {
	const { server, origin } = await startKanbanServer(repository, {
		port: options.port ?? defaultPort,
		assets: options.assets,
	}).catch((error: unknown) => {
		if (
			options.port === undefined &&
			error instanceof Error &&
			'code' in error &&
			error.code === 'EADDRINUSE'
		) {
			return startKanbanServer(repository, { assets: options.assets })
		}
		throw error
	})
	const stop = () => server.close()
	process.once('SIGINT', stop)
	process.once('SIGTERM', stop)
	try {
		write(`Taskset Kanban is running at ${origin}\nPress Ctrl+C to stop the server.\n`)
		if (options.open) {
			const command =
				process.platform === 'darwin'
					? 'open'
					: process.platform === 'win32'
						? 'rundll32.exe'
						: 'xdg-open'
			const args = process.platform === 'win32' ? ['url.dll,FileProtocolHandler', origin] : [origin]
			const browser = spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: true })
			const reportOpenFailure = () => writeError(`Could not open the browser. Visit ${origin}\n`)
			browser.once('error', reportOpenFailure)
			browser.once('exit', (code) => {
				if (code !== 0) reportOpenFailure()
			})
			browser.unref()
		}
		await once(server, 'close')
	} finally {
		process.removeListener('SIGINT', stop)
		process.removeListener('SIGTERM', stop)
	}
}
