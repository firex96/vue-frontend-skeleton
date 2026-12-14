import { ApiError } from '../../app/api/api-error.ts';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import LoginScreen from '../../app/components/screens/LoginScreen.vue';
import PasswordScreen from '../../app/components/screens/PasswordScreen.vue';
import ProfileScreen from '../../app/components/screens/ProfileScreen.vue';
import { createFakeApi, createTestContext, renderScreen, USER } from './support/fake-app.ts';

const URL_ROOT = { search: '', origin: 'https://app.test' };

/** 서버 오류를 보인 뒤에도 폼 재검증(라이브러리의 지연 검증 포함)이 오류를 덮어쓰지 않는지 보려고 잠시 기다린다. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

test('FE-FORM-01 로그인 빈 값·공백 제출은 두 필드 오류이고 요청하지 않는다', async () => {
	const fake = createFakeApi({});
	const { context } = createTestContext(fake.api, { user: null });
	await renderScreen(LoginScreen, { context, props: { appName: 'App', url: URL_ROOT } });
	await page.getByRole('button', { name: '로그인' }).click();
	await expect.element(page.getByText('로그인 ID는 필수입니다')).toBeVisible();
	await expect.element(page.getByText('비밀번호는 필수입니다')).toBeVisible();
	await page.getByLabelText('로그인 ID').fill('   ');
	await page.getByLabelText('비밀번호').fill('   ');
	await page.getByRole('button', { name: '로그인' }).click();
	await expect.element(page.getByText('로그인 ID는 필수입니다')).toBeVisible();
	expect(fake.calls).toHaveLength(0);
});

test('FE-FORM-10 비밀번호 입력에서 Enter 로 제출한다', async () => {
	const fake = createFakeApi({
		'POST /auth/login': [
			{ status: 200, body: { accessToken: 'a', refreshToken: 'r', expiresIn: 3600 } }
		],
		'GET /users/me': [{ status: 200, body: USER }]
	});
	const { context, navigations } = createTestContext(fake.api, { user: null });
	await renderScreen(LoginScreen, {
		context,
		props: {
			appName: 'App',
			url: { search: '?redirect=%2Fproducts%2F1', origin: 'https://app.test' }
		}
	});
	await page.getByLabelText('로그인 ID').fill('e2e_test_user');
	await page.getByLabelText('비밀번호').fill('Test@1234!');
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => fake.count('POST /auth/login')).toBe(1);
	await expect.poll(() => navigations).toEqual(['/products/1']);
});

test('FE-FORM-02 로그인 401 은 폼 위 오류이고 비밀번호만 비운다', async () => {
	const fake = createFakeApi({
		'POST /auth/login': [
			{
				status: 401,
				body: { divisionCode: 'G015', reason: '로그인 ID 또는 비밀번호가 올바르지 않습니다' }
			}
		]
	});
	const { context } = createTestContext(fake.api, { user: null });
	await renderScreen(LoginScreen, { context, props: { appName: 'App', url: URL_ROOT } });
	await page.getByLabelText('로그인 ID').fill('e2e_test_user');
	await page.getByLabelText('비밀번호').fill('wrong-password');
	await page.getByRole('button', { name: '로그인' }).click();
	await expect
		.element(page.getByRole('alert'))
		.toHaveTextContent('로그인 ID 또는 비밀번호가 올바르지 않습니다');
	await expect.element(page.getByLabelText('비밀번호')).toHaveValue('');
	await expect.element(page.getByLabelText('로그인 ID')).toHaveValue('e2e_test_user');
	await settle();
	// 비운 비밀번호에 필수 오류가 생기지 않는다(폼 위 오류만).
	expect(page.getByText('비밀번호는 필수입니다').elements()).toHaveLength(0);
	await expect.element(page.getByLabelText('비밀번호')).not.toHaveAttribute('aria-invalid', 'true');
});

test('FE-FORM-03 로그인 423 은 잠금 안내', async () => {
	const fake = createFakeApi({
		'POST /auth/login': [
			{
				status: 423,
				body: { divisionCode: 'AUTH001', reason: '계정이 잠겼습니다. 1793초 후 다시 시도하세요' }
			}
		]
	});
	const { context } = createTestContext(fake.api, { user: null });
	await renderScreen(LoginScreen, { context, props: { appName: 'App', url: URL_ROOT } });
	await page.getByLabelText('로그인 ID').fill('locked_user');
	await page.getByLabelText('비밀번호').fill('anything');
	await page.getByRole('button', { name: '로그인' }).click();
	await expect
		.element(page.getByRole('alert'))
		.toHaveTextContent('계정이 잠겼습니다. 1793초 후 다시 시도하세요');
});

test('FE-FORM-05 제출 중에는 버튼이 비활성이고 연속 클릭해도 요청은 한 번', async () => {
	const fake = createFakeApi({
		'POST /auth/login': [
			{ status: 200, body: { accessToken: 'a', refreshToken: 'r', expiresIn: 3600 }, delayMs: 300 }
		],
		'GET /users/me': [{ status: 200, body: USER }]
	});
	const { context } = createTestContext(fake.api, { user: null });
	await renderScreen(LoginScreen, { context, props: { appName: 'App', url: URL_ROOT } });
	await page.getByLabelText('로그인 ID').fill('e2e_test_user');
	await page.getByLabelText('비밀번호').fill('Test@1234!');
	const button = page.getByRole('button', { name: '로그인' });
	await button.click();
	await expect.element(page.getByRole('button', { name: '로그인 중…' })).toBeDisabled();
	await page.getByRole('button', { name: '로그인 중…' }).click({ force: true });
	await expect.poll(() => fake.count('POST /auth/login')).toBe(1);
	await new Promise((resolve) => setTimeout(resolve, 400));
	expect(fake.count('POST /auth/login')).toBe(1);
});

const PROFILE = {
	id: 1,
	loginId: 'e2e_test_user',
	email: null,
	emailVerified: false,
	phone: '010-1234-5678',
	name: '사용자',
	nickname: '닉',
	profileImage: null,
	createdAt: '2026-09-16T10:20:00'
};

async function openProfileDialog(routes: Parameters<typeof createFakeApi>[0]) {
	const fake = createFakeApi({ 'GET /user/profile': [{ status: 200, body: PROFILE }], ...routes });
	const { context } = createTestContext(fake.api);
	await renderScreen(ProfileScreen, { context });
	await page.getByRole('button', { name: '수정' }).click();
	await expect.element(page.getByRole('dialog')).toBeVisible();
	return fake;
}

test('FE-FORM-04 서버 fieldErrors 는 해당 필드 아래에 보이고 입력값은 유지된다', async () => {
	await openProfileDialog({
		'PUT /user/profile': [
			{
				status: 400,
				body: {
					divisionCode: 'G011',
					reason: '검증 실패',
					errors: [{ field: 'phone', value: 'x', reason: '20자 이하' }]
				}
			}
		]
	});
	await page.getByLabelText('전화번호').fill('010-0000-0000-0000');
	await page.getByRole('button', { name: '저장' }).click();
	await expect.element(page.getByText('20자 이하')).toBeVisible();
	await expect.element(page.getByLabelText('전화번호')).toHaveValue('010-0000-0000-0000');
});

test('FE-FORM-07 필드 없는 서버 오류(400 errors null · 500)는 폼 위에 보이고 입력값은 유지된다', async () => {
	await openProfileDialog({
		'PUT /user/profile': [
			{
				status: 400,
				body: {
					divisionCode: 'G011',
					reason: 'phone: 전화번호는 20자 이하여야 합니다',
					errors: null
				}
			},
			{ status: 500, body: { divisionCode: 'G001' } }
		]
	});
	await page.getByLabelText('이름').fill('새 이름');
	await page.getByRole('button', { name: '저장' }).click();
	await expect
		.element(page.getByRole('alert'))
		.toHaveTextContent('phone: 전화번호는 20자 이하여야 합니다');
	await expect.element(page.getByLabelText('이름')).toHaveValue('새 이름');
	await page.getByRole('button', { name: '저장' }).click();
	await expect.element(page.getByRole('alert')).toHaveTextContent('일시적인 오류가 발생했습니다');
	await expect.element(page.getByLabelText('이름')).toHaveValue('새 이름');
});

test('FE-FORM-09 프로필 길이 제한과 비운 값의 빈 문자열 전송', async () => {
	const fake = await openProfileDialog({ 'PUT /user/profile': [{ status: 200, body: PROFILE }] });
	await page.getByLabelText('이름').fill('가'.repeat(101));
	await page.getByRole('button', { name: '저장' }).click();
	await expect.element(page.getByText('이름은 100자 이하여야 합니다')).toBeVisible();
	expect(fake.count('PUT /user/profile')).toBe(0);
	await page.getByLabelText('이름').fill('사용자');
	await page.getByLabelText('닉네임').fill('');
	await page.getByRole('button', { name: '저장' }).click();
	await expect.poll(() => fake.count('PUT /user/profile')).toBe(1);
	expect(fake.calls.find((c) => c.path === '/user/profile' && c.method === 'PUT')?.body).toEqual({
		name: '사용자',
		nickname: '',
		phone: '010-1234-5678'
	});
});

test('FE-FORM-06 비밀번호 확인 불일치 · 7자 · 공백만 은 필드 오류이고 요청하지 않는다', async () => {
	const fake = createFakeApi({});
	const { context } = createTestContext(fake.api);
	await renderScreen(PasswordScreen, { context });
	await page.getByLabelText('현재 비밀번호').fill('current-pw');
	await page.getByLabelText('새 비밀번호', { exact: true }).fill('NewPass@1234');
	await page.getByLabelText('새 비밀번호 확인').fill('NewPass@9999');
	await page.getByRole('button', { name: '변경' }).click();
	await expect.element(page.getByText('새 비밀번호와 같지 않습니다')).toBeVisible();
	await page.getByLabelText('새 비밀번호', { exact: true }).fill('short77');
	await page.getByLabelText('새 비밀번호 확인').fill('short77');
	await page.getByRole('button', { name: '변경' }).click();
	await expect.element(page.getByText('비밀번호는 8자 이상 100자 이하여야 합니다')).toBeVisible();
	await page.getByLabelText('새 비밀번호', { exact: true }).fill('        ');
	await page.getByLabelText('새 비밀번호 확인').fill('        ');
	await page.getByRole('button', { name: '변경' }).click();
	await expect.element(page.getByText('새 비밀번호는 필수입니다')).toBeVisible();
	expect(fake.calls).toHaveLength(0);
});

test('FE-FORM-08 현재 비밀번호 불일치(401)는 폼 위 오류, 현재 비밀번호만 비우고 이동하지 않는다', async () => {
	const fake = createFakeApi({
		'POST /auth/password/change': [
			{ status: 401, body: { divisionCode: 'G015', reason: '현재 비밀번호가 올바르지 않습니다' } }
		]
	});
	const { context, navigations, endSessions } = createTestContext(fake.api);
	await renderScreen(PasswordScreen, { context });
	await page.getByLabelText('현재 비밀번호').fill('wrong');
	await page.getByLabelText('새 비밀번호', { exact: true }).fill('NewPass@1234');
	await page.getByLabelText('새 비밀번호 확인').fill('NewPass@1234');
	await page.getByRole('button', { name: '변경' }).click();
	await expect
		.element(page.getByRole('alert'))
		.toHaveTextContent('현재 비밀번호가 올바르지 않습니다');
	await expect.element(page.getByLabelText('현재 비밀번호')).toHaveValue('');
	await expect
		.element(page.getByLabelText('새 비밀번호', { exact: true }))
		.toHaveValue('NewPass@1234');
	expect(navigations).toEqual([]);
	expect(endSessions.count).toBe(0);
	await settle();
	// 비운 현재 비밀번호에 필수 오류가 생기지 않는다(폼 위 오류만).
	expect(page.getByText('현재 비밀번호는 필수입니다').elements()).toHaveLength(0);
});

test('FE-FORM-04 로그인·비밀번호 변경 폼도 서버 fieldErrors 를 해당 필드 아래에 보인다', async () => {
	const fieldError = (field: string, reason: string) => ({
		status: 400,
		body: { divisionCode: 'G011', reason: '검증 실패', errors: [{ field, value: 'x', reason }] }
	});
	const login = createFakeApi({
		'POST /auth/login': [fieldError('loginId', '로그인 ID 형식이 아닙니다')]
	});
	const loginView = await renderScreen(LoginScreen, {
		context: createTestContext(login.api, { user: null }).context,
		props: { appName: 'App', url: URL_ROOT }
	});
	await page.getByLabelText('로그인 ID').fill('u');
	await page.getByLabelText('비밀번호').fill('pw');
	await page.getByRole('button', { name: '로그인' }).click();
	await expect.element(page.getByText('로그인 ID 형식이 아닙니다')).toBeVisible();
	await expect.element(page.getByLabelText('로그인 ID')).toHaveAttribute('aria-invalid', 'true');
	expect(page.getByRole('alert').elements()).toHaveLength(0);
	await settle();
	// 서버 필드 오류가 남아 있고, 비운 비밀번호에 필수 오류가 생기지 않는다.
	await expect.element(page.getByText('로그인 ID 형식이 아닙니다')).toBeVisible();
	expect(page.getByText('비밀번호는 필수입니다').elements()).toHaveLength(0);
	await loginView.unmount();

	const change = createFakeApi({
		'POST /auth/password/change': [fieldError('newPassword', '이전 비밀번호와 같습니다')]
	});
	await renderScreen(PasswordScreen, { context: createTestContext(change.api).context });
	await page.getByLabelText('현재 비밀번호').fill('current-pw');
	await page.getByLabelText('새 비밀번호', { exact: true }).fill('NewPass@1234');
	await page.getByLabelText('새 비밀번호 확인').fill('NewPass@1234');
	await page.getByRole('button', { name: '변경' }).click();
	await expect.element(page.getByText('이전 비밀번호와 같습니다')).toBeVisible();
	await expect
		.element(page.getByLabelText('새 비밀번호', { exact: true }))
		.toHaveAttribute('aria-invalid', 'true');
	expect(page.getByRole('alert').elements()).toHaveLength(0);
});

test('FE-FORM-11 비밀번호는 앞뒤 공백까지 입력 그대로 보낸다', async () => {
	const login = createFakeApi({
		'POST /auth/login': [{ status: 401, body: { divisionCode: 'G015', reason: '실패' } }]
	});
	const loginView = await renderScreen(LoginScreen, {
		context: createTestContext(login.api, { user: null }).context,
		props: { appName: 'App', url: URL_ROOT }
	});
	await page.getByLabelText('로그인 ID').fill('user');
	await page.getByLabelText('비밀번호').fill('  pass word  ');
	await page.getByRole('button', { name: '로그인' }).click();
	await expect.poll(() => login.calls.length).toBe(1);
	expect(login.calls[0]?.body).toEqual({ loginId: 'user', password: '  pass word  ' });
	await loginView.unmount();

	const change = createFakeApi({ 'POST /auth/password/change': [{ status: 204 }] });
	await renderScreen(PasswordScreen, { context: createTestContext(change.api).context });
	await page.getByLabelText('현재 비밀번호').fill(' current ');
	await page.getByLabelText('새 비밀번호', { exact: true }).fill(' NewPass@1234 ');
	await page.getByLabelText('새 비밀번호 확인').fill(' NewPass@1234 ');
	await page.getByRole('button', { name: '변경' }).click();
	await expect.poll(() => change.calls.length).toBe(1);
	expect(change.calls[0]?.body).toEqual({
		currentPassword: ' current ',
		newPassword: ' NewPass@1234 '
	});
});

test('FE-FORM-12 비밀번호 변경 성공은 세션을 정리하고 안내와 함께 로그인 화면으로 간다', async () => {
	const fake = createFakeApi({ 'POST /auth/password/change': [{ status: 204 }] });
	const { context, navigations, endSessions } = createTestContext(fake.api);
	await renderScreen(PasswordScreen, { context });
	await page.getByLabelText('현재 비밀번호').fill('current-pw');
	await page.getByLabelText('새 비밀번호', { exact: true }).fill('NewPass@1234');
	await page.getByLabelText('새 비밀번호 확인').fill('NewPass@1234');
	await page.getByRole('button', { name: '변경' }).click();
	await expect.poll(() => navigations).toEqual(['/login?reason=password-changed']);
	expect(endSessions.count).toBe(1);
});

test('FE-FORM-13 추가 인증은 로그인 이동을 보류하고 취소 시 비밀번호를 비운다', async () => {
	const { context, navigations } = createTestContext(createFakeApi({}).api, { user: null });
	context.signIn = () =>
		Promise.resolve({
			mfaToken: 'fixture',
			methods: ['recovery'],
			expiresIn: 60,
			generation: 0,
			deadline: Date.now() + 60000
		});
	await renderScreen(LoginScreen, { context, props: { appName: 'App', url: URL_ROOT } });
	await page.getByLabelText('로그인 ID').fill('demo');
	await page.getByLabelText('비밀번호').fill('test-password');
	await page.getByRole('button', { name: '로그인' }).click();
	await expect.element(page.getByLabelText('인증 방법')).toHaveValue('recovery');
	expect(navigations).toHaveLength(0);
	await page.getByRole('button', { name: '다시 로그인' }).click();
	await expect.element(page.getByLabelText('비밀번호')).toHaveValue('');
});

test('FE-FORM-13 잘못된 코드는 재입력하고 잠긴 계정은 처음부터 시작한다', async () => {
	const { context, navigations } = createTestContext(createFakeApi({}).api, { user: null });
	let count = 0;
	context.signIn = (input) => {
		if (!('challenge' in input))
			return Promise.resolve({
				mfaToken: 'fixture',
				methods: ['totp'],
				expiresIn: 60,
				generation: 0,
				deadline: Date.now() + 60000
			});
		count++;
		return Promise.reject(
			new ApiError(
				count === 1
					? { status: 400, code: 'MFA001', message: '코드를 확인하세요' }
					: { status: 423, code: 'AUTH001', message: '잠금' }
			)
		);
	};
	await renderScreen(LoginScreen, { context, props: { appName: 'App', url: URL_ROOT } });
	await page.getByLabelText('로그인 ID').fill('demo');
	await page.getByLabelText('비밀번호').fill('test-password');
	await page.getByRole('button', { name: '로그인' }).click();
	const input = page.getByLabelText('인증 코드');
	await input.fill('   ');
	await page.getByRole('button', { name: '확인' }).click();
	await expect.element(page.getByText('코드는 필수입니다')).toBeVisible();
	expect(count).toBe(0);
	await input.fill('000001');
	await page.getByRole('button', { name: '확인' }).click();
	await expect.element(page.getByRole('alert')).toHaveTextContent('코드를 확인하세요');
	await expect.element(input).toHaveValue('');
	await input.fill('000002');
	await page.getByRole('button', { name: '확인' }).click();
	await expect
		.element(page.getByRole('alert'))
		.toHaveTextContent('계정이 잠겼습니다. 잠시 후 다시 로그인해 주세요.');
	await expect.element(page.getByLabelText('비밀번호')).toHaveValue('');
	expect(count).toBe(2);
	expect(navigations).toHaveLength(0);
});

test('FE-FORM-13 코드 연속 제출을 막고 진행 중 취소 신호를 보낸다', async () => {
	const { context, navigations } = createTestContext(createFakeApi({}).api, { user: null });
	const pending: AbortSignal[] = [];
	context.signIn = (input, signal) => {
		if (!('challenge' in input))
			return Promise.resolve({
				mfaToken: 'fixture',
				methods: ['totp'],
				expiresIn: 60,
				generation: 0,
				deadline: Date.now() + 60000
			});
		if (!signal) throw new Error('signal');
		pending.push(signal);
		return new Promise<void>((_, reject) =>
			signal.addEventListener('abort', () => reject(new Error('cancelled')), { once: true })
		);
	};
	await renderScreen(LoginScreen, { context, props: { appName: 'App', url: URL_ROOT } });
	await page.getByLabelText('로그인 ID').fill('demo');
	await page.getByLabelText('비밀번호').fill('test-password');
	await page.getByRole('button', { name: '로그인' }).click();
	await page.getByLabelText('인증 코드').fill('000001');
	const confirm = page.getByRole('button', { name: '확인' });
	await confirm.click();
	await expect.element(confirm).toBeDisabled();
	await userEvent.keyboard('{Enter}');
	await page.getByRole('button', { name: '다시 로그인' }).click();
	await expect.element(page.getByLabelText('비밀번호')).toHaveValue('');
	expect(pending.map((signal) => signal.aborted)).toEqual([true]);
	expect(navigations).toHaveLength(0);
});
