import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { playwright } from '@vitest/browser-playwright';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// 테스트는 Nuxt 없이 돈다 — 화면과 lib 모듈은 Nuxt 자동 import 를 쓰지 않고, 의존성은 provide 로 주입한다.
export default defineConfig({
	// Tailwind 를 처리해야 컴포넌트 테스트가 실제 레이아웃(오버레이·Skeleton 크기)으로 돈다.
	plugins: [vue(), tailwindcss()],
	// Nuxt 의 srcDir 별칭(`~`·`@` = app/)을 그대로 둔다 — shadcn-vue 컴포넌트가 `@/components/ui/...` 로 서로 import 한다.
	resolve: {
		alias: {
			'~': fileURLToPath(new URL('./app', import.meta.url)),
			'@': fileURLToPath(new URL('./app', import.meta.url))
		}
	},
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: true,
				test: { name: 'unit', environment: 'node', include: ['tests/unit/**/*.test.ts'] }
			},
			{
				extends: true,
				test: {
					name: 'component',
					browser: {
						enabled: true,
						provider: playwright(),
						instances: [{ browser: 'chromium', headless: true }]
					},
					include: ['tests/component/**/*.test.ts']
				}
			}
		]
	}
});
