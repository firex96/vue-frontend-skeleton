import { expect, onTestFinished, test, vi } from 'vitest';
import { render } from 'vitest-browser-vue';
import { page } from 'vitest/browser';
import SearchableSelect from '../../app/components/app/SearchableSelect.vue';
import SessionsScreen from '../../app/components/screens/SessionsScreen.vue';
import { createFakeApi, createTestContext, renderScreen } from './support/fake-app.ts';

const session = (id: number, sessionId: string, deviceInfo: string, ip: string) => ({
	id,
	sessionId,
	deviceType: 'WEB',
	deviceInfo,
	ipAddress: ip,
	lastActivityAt: '2026-12-11T18:02:00',
	createdAt: '2026-12-11T09:00:00',
	isCurrentSession: id === 1
});

test('FE-LIST-01 sessionId 가 같아도 id 가 다르면 두 행 모두 렌더된다', async () => {
	const errors = vi.spyOn(console, 'error');
	const warnings = vi.spyOn(console, 'warn'); // Vue 는 중복 key 를 경고로만 알린다
	onTestFinished(() => {
		errors.mockRestore();
		warnings.mockRestore();
	});
	const fake = createFakeApi({
		'GET /user/sessions': [
			{
				status: 200,
				body: [session(1, 'dup', 'Chrome', '10.0.0.12'), session(2, 'dup', 'Safari', '10.0.0.31')]
			}
		]
	});
	await renderScreen(SessionsScreen, { context: createTestContext(fake.api).context });
	await expect.poll(() => page.getByTestId('session-row').elements().length).toBe(2);
	expect(errors).not.toHaveBeenCalled();
	expect(warnings).not.toHaveBeenCalled();
});

const MANY = Array.from({ length: 5000 }, (_, i) => ({ id: i + 1, label: `항목 ${i + 1}` }));

test('FE-LIST-02 검색어가 없으면 항목을 하나도 렌더하지 않는다', async () => {
	await render(SearchableSelect, {
		props: {
			items: MANY,
			selectedId: null,
			onSelect: () => undefined,
			triggerLabel: '찾기',
			open: true
		}
	});
	await expect.element(page.getByText('검색어를 입력하세요')).toBeVisible();
	expect(page.getByRole('option').elements()).toHaveLength(0);
});

test('FE-LIST-03 결과는 50개까지만 렌더하고 많다고 안내한다', async () => {
	await render(SearchableSelect, {
		props: {
			items: MANY,
			selectedId: null,
			onSelect: () => undefined,
			triggerLabel: '찾기',
			open: true
		}
	});
	await page.getByPlaceholder('검색').fill('항목');
	await expect.element(page.getByText('결과가 많습니다. 검색어를 더 입력하세요')).toBeVisible();
	expect(page.getByRole('option').elements()).toHaveLength(50);
});

test('FE-LIST-04 검색 선택으로 고른 세션 행만 강조한다', async () => {
	const fake = createFakeApi({
		'GET /user/sessions': [
			{
				status: 200,
				body: [
					session(1, 'a', 'Chrome', '10.0.0.12'),
					session(2, 'b', 'Safari', '10.0.0.31'),
					session(3, 'c', 'Edge', '10.0.0.40')
				]
			}
		]
	});
	await renderScreen(SessionsScreen, { context: createTestContext(fake.api).context });
	await page.getByRole('button', { name: '세션 찾기' }).click();
	await page.getByPlaceholder('기기 또는 IP 검색').fill('Safari');
	await page.getByRole('option', { name: /Safari/ }).click();
	await expect
		.poll(() =>
			page
				.getByTestId('session-row')
				.elements()
				.map((row) => row.dataset.selected === 'true')
		)
		.toEqual([false, true, false]);
});
