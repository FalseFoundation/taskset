import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import '../styles.css'

export const Route = createRootRoute({
	head: () => ({
		meta: [
			{ charSet: 'utf-8' },
			{ name: 'viewport', content: 'width=device-width, initial-scale=1' },
			{ title: 'Taskset Kanban' },
		],
	}),
	shellComponent: RootDocument,
	component: Outlet,
})

function RootDocument({ children }: { children: React.ReactNode }) {
	return (
		<html lang='en' className='dark' suppressHydrationWarning>
			<head>
				<HeadContent />
			</head>
			<body>
				{children}
				<Scripts />
			</body>
		</html>
	)
}
