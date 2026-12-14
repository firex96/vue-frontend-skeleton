import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import MeScreen from '../../app/components/screens/MeScreen.vue';
import ProfileScreen from '../../app/components/screens/ProfileScreen.vue';
import SessionsScreen from '../../app/components/screens/SessionsScreen.vue';
import ProductScreen from '../../app/components/screens/ProductScreen.vue';
import { queryKeys } from '../../app/query/keys.ts';
import ProfileInShell from './support/ProfileInShell.vue';
import ProductIdSwitcher from './support/ProductIdSwitcher.vue';
import {
	createFakeApi,
	createTestContext,
	newQueryClient,
	renderScreen,
	USER
} from './support/fake-app.ts';

const product = (id: number, name: string) => ({
	id,
	name,
	status: 'OnSale',
	description: null,
	price: 3000,
	categoryId: null
});
const PROFILE = {
	id: 1,
	loginId: 'u',
	email: null,
	emailVerified: false,
	phone: null,
	name: '사용자',
	nickname: '옛 닉',
	profileImage: null,
	createdAt: '2026-09-16T10:20:00'
};

test('FE-QRY-03 상품 번호가 바뀌면 다시 조회하고 화면이 바뀐다', async () => {
	const fake = createFakeApi({
		'GET /products/1': [{ status: 200, body: product(1, '홍') }],
		'GET /products/2': [{ status: 200, body: product(2, '김') }]
	});
	const { context } = createTestContext(fake.api);
	await renderScreen(ProductIdSwitcher, { context });
	await expect.element(page.getByTestId('product-detail')).toMatchTextContent(/홍/);
	await page.getByRole('button', { name: '다음 상품' }).click();
	await expect.element(page.getByTestId('product-detail')).toMatchTextContent(/김/);
	expect(fake.count('GET /products/2')).toBe(1);
});

test('FE-QRY-04 프로필 저장 후 활성 쿼리(profile·me)만 다시 조회하고 sessions 는 stale 로만 둔다', async () => {
	const fake = createFakeApi({
		'GET /user/profile': [
			{ status: 200, body: PROFILE },
			{ status: 200, body: { ...PROFILE, name: '새 이름' } }
		],
		'GET /users/me': [
			{ status: 200, body: USER },
			{ status: 200, body: { ...USER, name: '새 이름' } }
		],
		'PUT /user/profile': [{ status: 200, body: { ...PROFILE, name: '새 이름' } }]
	});
	const { context, session } = createTestContext(fake.api);
	const queryClient = newQueryClient();
	queryClient.setQueryData(queryKeys.user.sessions(), []);
	await renderScreen(ProfileInShell, { context, queryClient, props: { session } });
	await expect.element(page.getByTestId('profile-nickname')).toHaveTextContent('옛 닉');
	await expect.element(page.getByTestId('shell-user')).toHaveTextContent(USER.name ?? '');
	expect(fake.count('GET /user/profile')).toBe(1);
	expect(fake.count('GET /users/me')).toBe(1);
	await page.getByRole('button', { name: '수정' }).click();
	await page.getByLabelText('이름').fill('새 이름');
	await page.getByRole('button', { name: '저장' }).click();
	await expect.poll(() => fake.count('GET /user/profile')).toBe(2);
	await expect.poll(() => fake.count('GET /users/me')).toBe(2);
	// 실제 상단 바가 새 이름을 그린다.
	await expect.element(page.getByTestId('shell-user')).toHaveTextContent('새 이름');
	expect(fake.count('GET /user/sessions')).toBe(0);
	expect(queryClient.getQueryState(queryKeys.user.sessions())?.isInvalidated).toBe(true);
});

test('FE-QS-01 상품 상세 404·403·500 과 다시 시도', async () => {
	for (const [status, text] of [
		[404, '찾을 수 없습니다'],
		[403, '권한이 없습니다']
	] as const) {
		const fake = createFakeApi({ 'GET /products/9': [{ status, body: { divisionCode: 'X' } }] });
		const { context, navigations } = createTestContext(fake.api);
		const view = await renderScreen(ProductScreen, { context, props: { id: 9 } });
		await expect.element(page.getByText(text)).toBeVisible();
		expect(navigations).toEqual([]);
		await view.unmount();
	}
	const fake = createFakeApi({
		'GET /products/9': [
			{ status: 500, body: { divisionCode: 'G001' } },
			{ status: 200, body: product(9, '박') }
		]
	});
	const { context } = createTestContext(fake.api);
	await renderScreen(ProductScreen, { context, props: { id: 9 } });
	await expect.element(page.getByText('일시적인 오류가 발생했습니다')).toBeVisible();
	await page.getByRole('button', { name: '다시 시도' }).click();
	await expect.element(page.getByTestId('product-detail')).toMatchTextContent(/박/);
	expect(fake.count('GET /products/9')).toBe(2);
});

test('FE-QS-01 내 정보·프로필·세션 목록의 500 은 오류와 다시 시도', async () => {
	for (const [screen, key] of [
		[MeScreen, 'GET /users/me'],
		[ProfileScreen, 'GET /user/profile'],
		[SessionsScreen, 'GET /user/sessions']
	] as const) {
		const fake = createFakeApi({ [key]: [{ status: 500, body: { divisionCode: 'G001' } }] });
		const view = await renderScreen(screen, { context: createTestContext(fake.api).context });
		await expect.element(page.getByRole('button', { name: '다시 시도' })).toBeVisible();
		await page.getByRole('button', { name: '다시 시도' }).click();
		await expect.poll(() => fake.count(key)).toBe(2);
		await view.unmount();
	}
});

test('FE-QS-02 응답 전에는 Skeleton 3줄, 응답 후 내용', async () => {
	for (const [screen, key, body, props, content] of [
		[MeScreen, 'GET /users/me', USER, {}, page.getByText(USER.loginId, { exact: true })],
		[
			ProductScreen,
			'GET /products/1',
			product(1, '홍'),
			{ id: 1 },
			page.getByTestId('product-detail')
		],
		[ProfileScreen, 'GET /user/profile', PROFILE, {}, page.getByTestId('profile-detail')],
		[SessionsScreen, 'GET /user/sessions', [], {}, page.getByText('활성 세션이 없습니다')]
	] as const) {
		const fake = createFakeApi({ [key]: [{ status: 200, body, delayMs: 200 }] });
		const view = await renderScreen(screen, {
			context: createTestContext(fake.api).context,
			props
		});
		const loading = page.getByTestId('query-loading');
		await expect.element(loading).toBeVisible();
		expect(loading.element().children).toHaveLength(3);
		await expect.element(loading).not.toBeInTheDocument();
		await expect.element(content).toBeVisible();
		await view.unmount();
	}
});

test('FE-QS-03 세션이 없으면 빈 결과 안내', async () => {
	const fake = createFakeApi({ 'GET /user/sessions': [{ status: 200, body: [] }] });
	await renderScreen(SessionsScreen, { context: createTestContext(fake.api).context });
	await expect.element(page.getByText('활성 세션이 없습니다')).toBeVisible();
});

test('FE-QRY-03 화면 전환 뒤 이전 상품의 지연 재시도는 원래 번호만 갱신한다', async () => {
	const fake = createFakeApi({
		'GET /products/1': [
			{ status: 200, body: product(1, '이전') },
			{ status: 503 },
			{ status: 200, body: product(1, '재시도') }
		],
		'GET /products/2': [{ status: 200, body: product(2, '현재') }]
	});
	const queryClient = newQueryClient();
	const queryKey = queryKeys.product.detail(1);
	queryClient.setQueryDefaults(queryKey, { retry: 1, retryDelay: 20 });
	await renderScreen(ProductIdSwitcher, {
		context: createTestContext(fake.api).context,
		queryClient
	});
	await expect.element(page.getByTestId('product-detail')).toMatchTextContent(/이전/);
	await page.getByRole('button', { name: '다음 상품' }).click();
	await expect.element(page.getByTestId('product-detail')).toMatchTextContent(/현재/);
	await queryClient.refetchQueries({ queryKey, exact: true, type: 'inactive' });
	expect(fake.count('GET /products/1')).toBe(3);
	expect(fake.count('GET /products/2')).toBe(1);
	expect(queryClient.getQueryData(queryKey)).toEqual(product(1, '재시도'));
	await expect.element(page.getByTestId('product-detail')).toMatchTextContent(/현재/);
});
