import { defineConfig } from '@playwright/test';

const HOST = 'localhost';
const PORT = 4121;

// e2e 는 public-api 스켈레톤을 local 로 기동한 상태에서 실행한다(tests/contract-cases.md).
export default defineConfig({
	testDir: 'tests/e2e',
	testMatch: '**/*.e2e.ts',
	// 실패 산출물은 하위 폴더에 둔다 — Playwright 는 outputDir 을 비우므로 test-results 의 단위·컴포넌트 JUnit 을 지우지 않게 한다.
	outputDir: 'test-results/e2e-artifacts',
	fullyParallel: false,
	workers: 1,
	reporter: [['list'], ['junit', { outputFile: 'test-results/e2e.xml' }]],
	use: {
		baseURL: `http://${HOST}:${PORT}`,
		ignoreHTTPSErrors: false
	},
	webServer: {
		command: 'pnpm build:local && pnpm preview',
		port: PORT,
		reuseExistingServer: false,
		timeout: 180_000
	}
});
