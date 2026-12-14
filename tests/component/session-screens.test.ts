import { expect, test } from 'vitest';
import { render } from 'vitest-browser-vue';
import { page } from 'vitest/browser';
import StatusMessage from '../../app/components/app/StatusMessage.vue';
import { SessionState } from '../../app/auth/session.ts';
import type { RestoreResult } from '../../app/auth/restore.ts';
import GateWrapper from './support/GateWrapper.vue';
import ShellWrapper from './support/ShellWrapper.vue';
import { createFakeApi, createTestContext, renderScreen, USER } from './support/fake-app.ts';

const ORIGIN = 'https://app.test';

test('FE-NAV-01 찾을 수 없음 화면의 홈으로는 / 로 간다', async () => {
	await render(StatusMessage, { props: { kind: 'not-found' } });
	await expect.element(page.getByRole('alert')).toHaveTextContent('페이지를 찾을 수 없습니다');
	await expect.element(page.getByRole('link', { name: '홈으로' })).toHaveAttribute('href', '/');
});

test('FE-NAV-01 권한 없음 화면의 홈으로는 / 로 간다', async () => {
	await render(StatusMessage, { props: { kind: 'forbidden' } });
	await expect.element(page.getByRole('alert')).toHaveTextContent('권한이 없습니다');
	await expect.element(page.getByRole('link', { name: '홈으로' })).toHaveAttribute('href', '/');
});

test('FE-AUTH-05 복원 중에는 전체 로딩만 보이고, 끝나면 판정 후 화면을 그린다', async () => {
	const session = new SessionState();
	let finish: (value: RestoreResult) => void = () => undefined;
	void session.restoreOnce(() => new Promise<RestoreResult>((resolve) => (finish = resolve)));
	const navigations: string[] = [];
	await render(GateWrapper, {
		props: {
			session,
			url: { pathname: '/', search: '', origin: ORIGIN },
			navigate: (to: string) => navigations.push(to)
		}
	});
	await expect.element(page.getByTestId('session-loading')).toBeVisible();
	expect(page.getByTestId('protected-content').elements()).toHaveLength(0);
	finish({ authenticated: true, user: USER });
	await expect.element(page.getByTestId('protected-content')).toBeVisible();
	expect(navigations).toEqual([]);
});

test('FE-AUTH-05 복원이 미인증으로 끝나면 화면을 그리지 않고 로그인 목적지로 한 번 이동한다', async () => {
	const session = new SessionState();
	let finish: (value: RestoreResult) => void = () => undefined;
	void session.restoreOnce(() => new Promise<RestoreResult>((resolve) => (finish = resolve)));
	const navigations: string[] = [];
	await render(GateWrapper, {
		props: {
			session,
			url: { pathname: '/products/1', search: '', origin: ORIGIN },
			navigate: (to: string) => navigations.push(to)
		}
	});
	finish({ authenticated: false, user: null });
	await expect.poll(() => navigations).toEqual(['/login?redirect=%2Fproducts%2F1']);
	expect(page.getByTestId('protected-content').elements()).toHaveLength(0);
});

test('FE-GUARD-02 관리자 메뉴와 <Can> 내용은 ADMIN 일 때만 보인다', async () => {
	for (const [groups, visible] of [
		[['USER'], false],
		[['ADMIN'], true]
	] as const) {
		const fake = createFakeApi({});
		const { context, session } = createTestContext(fake.api, {
			user: { ...USER, groups: [...groups] }
		});
		const view = await renderScreen(ShellWrapper, { context, props: { session } });
		await expect.element(page.getByRole('link', { name: '내 정보' })).toBeVisible();
		expect(page.getByRole('link', { name: '관리자 예시' }).elements()).toHaveLength(
			visible ? 1 : 0
		);
		expect(page.getByTestId('admin-only').elements()).toHaveLength(visible ? 1 : 0);
		await view.unmount();
	}
});
