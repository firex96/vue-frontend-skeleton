import { createHmac } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { parse } from 'yaml';
import { readFileSync } from 'node:fs';

// 계약 e2e — public-api 스켈레톤을 local 로 기동한 상태에서 실행한다(tests/contract-cases.md).
// 계정은 실행마다 POST /auth/signup 으로 만든 일회용 계정(fe-e2e- 접두)을 쓴다. 실제 백엔드로 로그인 실패를 일으키지 않는다.

const LOCAL_PROFILE = parse(
	readFileSync(new URL('../../config/application-local.yml', import.meta.url), 'utf8')
) as {
	api: { 'base-url': string };
};
const API = LOCAL_PROFILE.api['base-url'];
const PASSWORD = 'Fe-e2e@1234!';
const ADMIN = { loginId: 'e2e_test_admin', password: 'Test@1234!' };

type Account = { loginId: string; password: string };

/** 브라우저 안에서 가입한다 — 교차 출처 요청을 함께 확인한다. */
async function signup(page: Page): Promise<Account> {
	const loginId = `fe-e2e-vue-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
	if (page.url() === 'about:blank') await page.goto('/login');
	const status = await page.evaluate(
		async ({ api, loginId, password }) => {
			const response = await fetch(`${api}/auth/signup`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
				body: JSON.stringify({
					loginId,
					password,
					email: `${loginId}@example.test`,
					name: 'FE e2e'
				})
			});
			return response.status;
		},
		{ api: API, loginId, password: PASSWORD }
	);
	expect(status).toBe(201);
	return { loginId, password: PASSWORD };
}

async function login(page: Page, account: Account) {
	await page.getByLabel('로그인 ID').fill(account.loginId);
	await page.getByLabel('비밀번호').fill(account.password);
	await page.getByRole('button', { name: '로그인' }).click();
}

/** 로그인 화면으로 가고 복귀 경로가 담겼다 — 쿼리 인코딩은 라우터마다 달라(`%2F`·`/`) 값으로 비교한다. */
async function expectLoginRedirect(page: Page, path: string) {
	const origin = new URL(test.info().project.use.baseURL ?? '').origin;
	await expect(page).toHaveURL(
		(url) =>
			url.origin === origin &&
			url.pathname === '/login' &&
			url.searchParams.get('redirect') === path
	);
}

async function loginFromStart(page: Page, account: Account) {
	await page.goto('/login');
	await login(page, account);
	await expect(page).toHaveURL('/');
	await expect(page.getByText(account.loginId, { exact: true })).toBeVisible();
}

test('FE-E2E-01 로그인하면 내 정보에 로그인 ID 가 보인다', async ({ page }) => {
	const account = await signup(page);
	await loginFromStart(page, account);
});

test('FE-E2E-02 미인증으로 보호 경로에 들어가면 로그인 뒤 그 경로로 돌아온다', async ({ page }) => {
	const account = await signup(page);
	await page.goto('/profile');
	await expectLoginRedirect(page, '/profile');
	await login(page, account);
	await expect(page).toHaveURL('/profile');
});

test('FE-E2E-03 보호 API 401 한 번은 실제 갱신 후 재시도로 이어진다', async ({ page }) => {
	const account = await signup(page);
	let intercepted = 0;
	await page.route(`${API}/users/me`, async (route) => {
		if (intercepted === 0) {
			intercepted += 1;
			await route.fulfill({ status: 401, json: { divisionCode: 'G007A' } });
		} else {
			await route.continue();
		}
	});
	const refreshes: number[] = [];
	page.on('response', (response) => {
		if (response.url() === `${API}/auth/refresh`) refreshes.push(response.status());
	});
	await loginFromStart(page, account);
	expect(intercepted).toBe(1);
	expect(refreshes).toEqual([200]);
});

test('FE-E2E-04 새로고침하면 갱신을 기다리는 동안 로딩만 보이고 로그인 화면 없이 복원된다', async ({
	page
}) => {
	const account = await signup(page);
	await loginFromStart(page, account);
	await page.route(`${API}/auth/refresh`, async (route) => {
		await new Promise((resolve) => setTimeout(resolve, 1000));
		await route.continue();
	});
	const visited: string[] = [];
	page.on('framenavigated', (frame) => {
		if (frame === page.mainFrame()) visited.push(new URL(frame.url()).pathname);
	});
	await page.reload();
	await expect(page.getByTestId('session-loading')).toBeVisible();
	await expect(page.getByText('내 정보')).toHaveCount(0);
	await expect(page.getByText(account.loginId, { exact: true })).toBeVisible();
	await expect(page).toHaveURL('/');
	expect(visited).not.toContain('/login');
});

test('FE-E2E-05 프로필 닉네임을 바꾸면 프로필과 내 정보에 새 값이 보인다', async ({ page }) => {
	const account = await signup(page);
	await loginFromStart(page, account);
	await page.getByRole('link', { name: '프로필' }).click();
	await page.getByRole('button', { name: '수정' }).click();
	await page.getByLabel('닉네임').fill('새 닉네임');
	await page.getByRole('button', { name: '저장' }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page.getByTestId('profile-nickname')).toHaveText('새 닉네임');
	await page.getByRole('link', { name: '내 정보' }).click();
	await expect(page.getByTestId('me-nickname')).toHaveText('새 닉네임');
});

test('FE-E2E-06 비밀번호를 바꾸면 안내와 함께 로그인 화면으로 가고 새 비밀번호로 로그인된다', async ({
	page
}) => {
	const account = await signup(page);
	await loginFromStart(page, account);
	await page.getByRole('link', { name: '비밀번호 변경' }).click();
	const next = 'Fe-e2e@5678!';
	await page.getByLabel('현재 비밀번호').fill(account.password);
	await page.getByLabel('새 비밀번호', { exact: true }).fill(next);
	await page.getByLabel('새 비밀번호 확인').fill(next);
	await page.getByRole('button', { name: '변경' }).click();
	await expect(page).toHaveURL('/login?reason=password-changed');
	await expect(
		page.getByText('비밀번호가 변경되어 모든 기기에서 로그아웃되었습니다')
	).toBeVisible();
	await login(page, { loginId: account.loginId, password: next });
	await expect(page).toHaveURL('/');
});

test('FE-E2E-07 로그아웃하면 refresh 토큰이 지워지고 뒤로 가도 보호 화면이 보이지 않는다', async ({
	page
}) => {
	const account = await signup(page);
	await loginFromStart(page, account);
	// 기록 한 칸을 만든다(로그인·로그아웃 이동은 기록을 교체한다).
	await page.getByRole('link', { name: '프로필' }).click();
	await expect(page).toHaveURL('/profile');
	await page.getByRole('button', { name: '로그아웃' }).click();
	await expect(page).toHaveURL('/login');
	expect(await page.evaluate(() => sessionStorage.getItem('skeleton.refresh-token'))).toBeNull();
	await page.goBack();
	await expect(page).toHaveURL(/\/login/);
	await expect(page.getByText(account.loginId, { exact: true })).toHaveCount(0);
});

test('FE-E2E-08 관리자 메뉴는 ADMIN 에게만 보이고 일반 사용자는 주소로 들어가도 권한 없음', async ({
	page
}) => {
	await page.goto('/login');
	await login(page, ADMIN);
	await expect(page).toHaveURL('/');
	await page.getByRole('link', { name: '관리자 예시' }).click();
	await expect(page.getByText('ADMIN 그룹만 볼 수 있는 화면입니다.')).toBeVisible();
	await page.getByRole('button', { name: '로그아웃' }).click();
	await expect(page).toHaveURL('/login');

	const account = await signup(page);
	await loginFromStart(page, account);
	await expect(page.getByRole('link', { name: '관리자 예시' })).toHaveCount(0);
	await page.goto('/examples/admin');
	await expect(page).toHaveURL('/forbidden');
});

test('FE-E2E-09 보호 API 와 갱신이 모두 401 이면 원래 경로를 담아 로그인으로 간다', async ({
	page
}) => {
	const account = await signup(page);
	await loginFromStart(page, account);
	await page.route(`${API}/user/sessions`, (route) =>
		route.fulfill({ status: 401, json: { divisionCode: 'G007A' } })
	);
	await page.route(`${API}/auth/refresh`, (route) =>
		route.fulfill({ status: 401, json: { divisionCode: 'G007A' } })
	);
	await page.getByRole('link', { name: '내 세션' }).click();
	await expectLoginRedirect(page, '/sessions');
});

test('FE-E2E-10 인증 상태로 로그인 화면에 가면 / 로 간다(주소 입력 · 앱 안 이동)', async ({
	page
}) => {
	const account = await signup(page);
	await loginFromStart(page, account);
	await page.goto('/login');
	await expect(page).toHaveURL('/');
	// '/' 가 아닌 곳에서 이동해야 가드의 리다이렉트를 확인할 수 있다.
	await page.getByRole('link', { name: '프로필' }).click();
	await expect(page).toHaveURL('/profile');
	// Vue Router 는 끼워 넣은 링크를 가로채지 않는다(문서 전체를 다시 불러온다). 주소를 바꾸고 popstate 를 보내
	// 라우터의 앱 안 이동으로 /login 에 들어간다. 같은 문서인지(전체 새로고침이 아닌지)도 확인한다.
	await page.evaluate(() => {
		(window as unknown as { sameDocument: boolean }).sameDocument = true;
		history.pushState(null, '', '/login');
		dispatchEvent(new PopStateEvent('popstate', { state: null }));
	});
	await expect(page).toHaveURL('/');
	expect(
		await page.evaluate(() => (window as unknown as { sameDocument?: boolean }).sameDocument)
	).toBe(true);
});

test('FE-E2E-11 보호 경로에서 지연된 복원이 실패하면 로딩 뒤 원래 경로를 담아 로그인으로 간다', async ({
	page
}) => {
	const account = await signup(page);
	await loginFromStart(page, account);
	await page.goto('/profile');
	await expect(page.getByTestId('profile-detail')).toBeVisible(); // 첫 복원이 끝난 뒤 가로챈다
	await page.route(`${API}/auth/refresh`, async (route) => {
		await new Promise((resolve) => setTimeout(resolve, 1000));
		await route.fulfill({ status: 401, json: { divisionCode: 'G007A' } });
	});
	await page.reload();
	await expect(page.getByTestId('session-loading')).toBeVisible();
	await expect(page.getByTestId('profile-detail')).toHaveCount(0);
	await expectLoginRedirect(page, '/profile');
});

/** 이 실행에서 가입한 테스트 계정의 등록 확인 전용이다. */
function activationCode(secret: string) {
	const bits = Array.from(secret.replace(/\s/g, ''), (ch) => {
		const digit = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(ch);
		if (digit < 0) throw new Error('등록 응답 형식 오류');
		return digit.toString(2).padStart(5, '0');
	}).join('');
	const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
	const count = Buffer.alloc(8);
	count.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
	const digest = createHmac('sha1', key).update(count).digest();
	const offset = digest.readUInt8(digest.length - 1) & 15;
	return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, '0');
}
test('FE-E2E-12 신규 계정의 2차 인증과 복구 코드 로그인', async ({ page, request }) => {
	const account = await signup(page);
	const first = await request.post(API + '/auth/login', { data: account });
	expect(first.status()).toBe(200);
	const { accessToken } = (await first.json()) as { accessToken: string };
	const headers = { Authorization: 'Bearer ' + accessToken };
	const setup = await request.post(API + '/user/mfa/totp/setup', { headers });
	expect(setup.status()).toBe(200);
	const { secret } = (await setup.json()) as { secret: string };
	const result = await request.post(API + '/user/mfa/totp/activate', {
		headers,
		data: { code: activationCode(secret) }
	});
	expect(result.status()).toBe(200);
	const { recoveryCodes } = (await result.json()) as { recoveryCodes: string[] };
	const challenge = page.waitForResponse(
		(r) => r.url() === API + '/auth/login' && r.request().method() === 'POST'
	);
	await login(page, account);
	expect((await challenge).status()).toBe(202);
	await page.getByLabel('인증 방법').selectOption('recovery');
	const recovery = recoveryCodes.at(0);
	if (!recovery) throw new Error('발급된 복구 코드가 없습니다');
	await page.getByLabel('인증 코드').fill(recovery);
	const second = page.waitForResponse(
		(r) => r.url() === API + '/auth/login/mfa' && r.request().method() === 'POST'
	);
	await page.getByRole('button', { name: '확인' }).click();
	expect((await second).status()).toBe(200);
	await expect(page.getByText(account.loginId, { exact: true })).toBeVisible();
});

test('FE-E2E-13 빈 DB의 실제 상품 404와 고정 상품 표시', async ({ page }) => {
	await loginFromStart(page, await signup(page));
	const missing = page.waitForResponse(
		(r) => r.url() === API + '/products/1' && r.request().method() === 'GET'
	);
	await page.goto('/products/1');
	expect((await missing).status()).toBe(404);
	await expect(page.getByText('찾을 수 없습니다')).toBeVisible();
	await page.route(API + '/products/42', (route) =>
		route.fulfill({
			json: {
				id: 42,
				name: '샘플 상품',
				status: 'OnSale',
				price: 1000,
				description: null,
				categoryId: null
			}
		})
	);
	await page.goto('/products/42');
	await expect(page.getByTestId('product-detail')).toContainText('샘플 상품');
	await expect(page.getByText('OnSale')).toBeVisible();
});
