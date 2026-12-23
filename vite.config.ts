import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), '');
	return {
		plugins: [
			// SvelteKit 3 takes its configuration here; svelte.config.js is no longer read.
			sveltekit({
				preprocess: vitePreprocess(),
				// SPA mode: only /login and /about are prerendered; nginx serves
				// index.html as the fallback for everything else.
				// precompress emits .gz (and .br) next to each asset for gzip_static.
				adapter: adapter({ fallback: 'index.html', precompress: true }),
				paths: {
					// Set when the app is served from a subpath. Use the per-target npm
					// scripts (`npm run build` / `npm run build:tiny`) rather than
					// exporting BASE_PATH in the shell: the build script pins BASE_PATH
					// so a stray exported value can't leak into an unrelated build
					// (e.g. the Playwright webServer build). Note: only the process
					// environment is read here — a BASE_PATH line in .env is ignored.
					base: (process.env.BASE_PATH || '') as '' | `/${string}`
				},
				alias: {
					// SvelteKit 3 no longer provides $lib itself; keep it as an alias.
					$lib: './src/lib',
					$comp: './src/Components'
				}
			})
		],
		server: {
			// Bind all interfaces so the server is reachable from the Windows host under WSL.
			host: true,
			// In production nginx proxies /api/articles to actuproxy (see deploy/nginx.conf).
			// Exact match (query string aside), mirroring nginx's `location =`:
			// /api/articles/anything is NOT proxied there, so don't proxy it here.
			proxy: {
				'^/api/articles($|\\?)': {
					target: env.PROXY_URI ?? 'http://127.0.0.1:8000',
					changeOrigin: true,
					// actuproxy serves at its root: /api/articles?q -> /?q
					rewrite: (path) => path.replace(/^\/api\/articles/, '/')
				}
			}
		},
		test: {
			include: ['src/**/*.{test,spec}.{js,ts}']
		}
	};
});
