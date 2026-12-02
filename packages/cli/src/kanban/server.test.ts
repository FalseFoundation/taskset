import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { discoverRepository } from '@taskset/core'
import { expect, it } from 'vitest'
import { runCli } from '../cli.ts'
import { startKanbanServer } from './server.ts'

it('serves board summaries, full records and backlinks without counting Markdown code examples as work', async () => {
	const cwd = await mkdtemp(path.join(tmpdir(), 'taskset-kanban-'))
	try {
		const assets = path.join(cwd, 'client')
		await mkdir(assets)
		await writeFile(path.join(assets, '_shell.html'), '<main>Taskset Kanban</main>')
		expect(await runCli(['init'], { cwd, stdout: () => {} })).toBe(0)

		async function create(args: string[]) {
			let output = ''
			expect(
				await runCli([...args, '--json'], {
					cwd,
					stdout: (text) => {
						output += text
					},
				}),
			).toBe(0)
			return JSON.parse(output) as { id: string; relativePath: string }
		}

		const decision = await create([
			'document',
			'create',
			'decision',
			'--title',
			'Choose the adapter',
		])
		const taskBody = [
			'## Delivery',
			'',
			`Read [the decision](../../${decision.relativePath}#decision).`,
			'',
			'1. [x] Wire the API',
			'2. [ ] Check the browser',
			'',
			'> > ```md',
			'> > - [x] Example from a quoted transcript',
			'> > ```',
		].join('\n')
		const task = await create([
			'task',
			'create',
			'--title',
			'Show the workspace',
			'--status',
			'doing',
			'--owner',
			'Casey',
			'--assignee',
			'Morgan',
			'--due-date',
			'2026-12-10',
			'--body',
			taskBody,
		])
		const repository = await discoverRepository(cwd)
		const { origin, server } = await startKanbanServer(repository, { assets })
		try {
			const shell = await fetch(origin)
			expect(shell.status).toBe(200)
			expect(await shell.text()).toContain('Taskset Kanban')

			const response = await fetch(`${origin}/api/workspace`)
			expect(response.status).toBe(200)
			const snapshot = await response.json()
			expect(snapshot.boards).toHaveLength(9)
			expect(snapshot.items).toContainEqual(
				expect.objectContaining({
					key: `task:${task.id}`,
					status: 'doing',
					owner: 'Casey',
					assignees: ['Morgan'],
					dueDate: '2026-12-10',
					checked: 1,
					total: 2,
					referenceCount: 1,
				}),
			)
			expect(snapshot.items.every((item: object) => !('body' in item))).toBe(true)

			const detail = await fetch(`${origin}/api/records/task:${task.id}`).then((result) =>
				result.json(),
			)
			expect(detail.body).toContain(taskBody)
			expect(detail.references).toEqual([
				expect.objectContaining({ key: `decision:${decision.id}` }),
			])
			const linked = await fetch(`${origin}/api/records/decision:${decision.id}`).then((result) =>
				result.json(),
			)
			expect(linked.backlinks).toEqual([expect.objectContaining({ key: `task:${task.id}` })])

			const etag = response.headers.get('etag')
			expect(etag).toBeTruthy()
			const unchanged = await fetch(`${origin}/api/workspace`, {
				headers: { 'If-None-Match': etag ?? '' },
			})
			expect(unchanged.status).toBe(304)

			await create(['task', 'update', task.id, '--status', 'done', '--body=- [x] Delivered'])
			await expect
				.poll(async () => {
					const updated = await fetch(`${origin}/api/workspace`, {
						headers: { 'If-None-Match': etag ?? '' },
					})
					if (updated.status !== 200) return undefined
					const payload = await updated.json()
					return payload.items.find((item: { id: string }) => item.id === task.id)
				})
				.toMatchObject({ status: 'done', checked: 1, total: 1 })
		} finally {
			const closed = once(server, 'close')
			server.close()
			await closed
		}
	} finally {
		await rm(cwd, { recursive: true, force: true })
	}
})

it.skipIf(process.platform === 'win32')(
	'stops cleanly while the desktop browser launcher is still running',
	async () => {
		const cwd = await mkdtemp(path.join(tmpdir(), 'taskset-kanban-open-'))
		const launchFile = path.join(cwd, 'launch')
		let child: ReturnType<typeof spawn> | undefined
		let openerPid: number | undefined
		try {
			const assets = path.join(cwd, 'client')
			await mkdir(assets)
			await writeFile(path.join(assets, '_shell.html'), '<main>Taskset Kanban</main>')
			await runCli(['init'], { cwd, stdout: () => {} })
			const opener = process.platform === 'darwin' ? 'open' : 'xdg-open'
			await writeFile(
				path.join(cwd, opener),
				'#!/bin/sh\nprintf "%s\\n%s\\n" "$$" "$1" > "$TASKSET_TEST_LAUNCH"\nexec /bin/sleep 20\n',
				{ mode: 0o700 },
			)

			const script = `
			const { discoverRepository } = await import('@taskset/core')
			const { serveKanban } = await import(${JSON.stringify(new URL('./server.ts', import.meta.url).href)})
			await serveKanban(await discoverRepository(${JSON.stringify(cwd)}),
				{ port: 0, assets: ${JSON.stringify(assets)}, open: true },
				message => process.stdout.write(message), message => process.stderr.write(message))
		`
			child = spawn(
				process.execPath,
				['--conditions=development', '--input-type=module', '--eval', script],
				{
					env: {
						...process.env,
						PATH: `${cwd}${path.delimiter}${process.env.PATH ?? ''}`,
						TASKSET_TEST_LAUNCH: launchFile,
					},
				},
			)
			await expect
				.poll(() => readFile(launchFile, 'utf8').catch(() => ''))
				.toContain('http://127.0.0.1:')
			const [pid, origin] = (await readFile(launchFile, 'utf8')).trim().split('\n')
			openerPid = Number(pid)
			expect(origin).toBeTruthy()
			expect(await fetch(origin ?? '').then((response) => response.text())).toContain(
				'Taskset Kanban',
			)

			const exited = once(child, 'close', { signal: AbortSignal.timeout(1500) })
			child.kill('SIGTERM')
			await expect(exited).resolves.toEqual([0, null])
		} finally {
			child?.kill('SIGKILL')
			if (openerPid) {
				try {
					process.kill(openerPid)
				} catch {
					/* The opener already exited. */
				}
			}
			await rm(cwd, { recursive: true, force: true })
		}
	},
)
