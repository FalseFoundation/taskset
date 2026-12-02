import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
	plugins: [tailwindcss(), tanstackStart({ spa: { enabled: true } }), react()],
	resolve: {
		alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
	},
	server: {
		host: '127.0.0.1',
		proxy: {
			'/api': {
				target: process.env.TASKSET_KANBAN_ORIGIN ?? 'http://127.0.0.1:4173',
				changeOrigin: true,
			},
		},
	},
})
