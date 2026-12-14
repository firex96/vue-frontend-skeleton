import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import NestedModalScreen from '../../app/components/screens/NestedModalScreen.vue';
import ProfileScreen from '../../app/components/screens/ProfileScreen.vue';
import { queryKeys } from '../../app/query/keys.ts';
import {
	createFakeApi,
	createTestContext,
	newQueryClient,
	renderScreen
} from './support/fake-app.ts';

const PROFILE = {
	id: 1,
	loginId: 'u',
	email: null,
	emailVerified: false,
	phone: null,
	name: '서버 이름',
	nickname: null,
	profileImage: null,
	createdAt: '2026-09-16T10:20:00'
};

/** 가장 위(마지막) 오버레이의 모서리를 누른다 — 모달 바깥 클릭. */
async function clickTopOverlay() {
	const overlays = document.querySelectorAll<HTMLElement>('[data-slot="dialog-overlay"]');
	const top = overlays[overlays.length - 1];
	if (!top) throw new Error('오버레이가 없다');
	await userEvent.click(top, { position: { x: 5, y: 5 }, force: true });
}

async function renderProfile() {
	const fake = createFakeApi({ 'GET /user/profile': [{ status: 200, body: PROFILE }] });
	const { context } = createTestContext(fake.api);
	await renderScreen(ProfileScreen, { context });
	return fake;
}

test('FE-MODAL-01 모달은 열 때 서버 값으로 시드한다(수정 → 취소 → 다시 열기)', async () => {
	const fake = createFakeApi({ 'GET /user/profile': [{ status: 200, body: PROFILE }] });
	const queryClient = newQueryClient();
	await renderScreen(ProfileScreen, { context: createTestContext(fake.api).context, queryClient });
	await page.getByRole('button', { name: '수정' }).click();
	await expect.element(page.getByLabelText('이름')).toHaveValue('서버 이름');
	await page.getByLabelText('이름').fill('입력하다 만 값');
	await page.getByRole('button', { name: '취소' }).click();
	await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
	await page.getByRole('button', { name: '수정' }).click();
	await expect.element(page.getByLabelText('이름')).toHaveValue('서버 이름');
	// 닫힌 동안 서버 값이 바뀌면 다시 열 때 새 값이다(닫을 때 시드하면 이전 값이 남는다).
	await page.getByRole('button', { name: '취소' }).click();
	queryClient.setQueryData(queryKeys.user.profile(), { ...PROFILE, name: '바뀐 서버 이름' });
	await page.getByRole('button', { name: '수정' }).click();
	await expect.element(page.getByLabelText('이름')).toHaveValue('바뀐 서버 이름');
});

test('FE-MODAL-02 중첩 모달의 Esc 는 가장 위 모달만 닫는다', async () => {
	await renderScreen(NestedModalScreen, {
		context: createTestContext(createFakeApi({}).api).context
	});
	await page.getByRole('button', { name: '바깥 모달 열기' }).click();
	await page.getByRole('button', { name: '안쪽 모달 열기' }).click();
	await expect.element(page.getByRole('dialog', { name: '안쪽 모달' })).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.element(page.getByRole('dialog', { name: '안쪽 모달' })).not.toBeInTheDocument();
	await expect.element(page.getByRole('dialog', { name: '바깥 모달' })).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.element(page.getByRole('dialog', { name: '바깥 모달' })).not.toBeInTheDocument();
});

test('FE-MODAL-02 중첩 모달의 바깥 클릭도 가장 위 모달만 닫는다', async () => {
	await renderScreen(NestedModalScreen, {
		context: createTestContext(createFakeApi({}).api).context
	});
	await page.getByRole('button', { name: '바깥 모달 열기' }).click();
	await page.getByRole('button', { name: '안쪽 모달 열기' }).click();
	await expect.element(page.getByRole('dialog', { name: '안쪽 모달' })).toBeVisible();
	await clickTopOverlay();
	await expect.element(page.getByRole('dialog', { name: '안쪽 모달' })).not.toBeInTheDocument();
	await expect.element(page.getByRole('dialog', { name: '바깥 모달' })).toBeVisible();
	await clickTopOverlay();
	await expect.element(page.getByRole('dialog', { name: '바깥 모달' })).not.toBeInTheDocument();
});

test('FE-MODAL-03 포커스는 모달 안으로 들어가고 Tab 은 갇히며 닫히면 연 버튼으로 돌아온다', async () => {
	await renderProfile();
	const opener = page.getByRole('button', { name: '수정' });
	await opener.click();
	await expect.element(page.getByLabelText('이름')).toHaveFocus();
	const dialog = page.getByRole('dialog').element();
	for (let i = 0; i < 8; i += 1) {
		await userEvent.keyboard('{Tab}');
		expect(dialog.contains(document.activeElement)).toBe(true);
	}
	await userEvent.keyboard('{Escape}');
	await expect.element(opener).toHaveFocus();
});

test('FE-MODAL-03 중첩 모달 — 안쪽이 열리면 안쪽에 포커스, Esc 후 안쪽을 연 버튼으로 돌아온다', async () => {
	await renderScreen(NestedModalScreen, {
		context: createTestContext(createFakeApi({}).api).context
	});
	await page.getByRole('button', { name: '바깥 모달 열기' }).click();
	const innerOpener = page.getByRole('button', { name: '안쪽 모달 열기' });
	await innerOpener.click();
	const inner = page.getByRole('dialog', { name: '안쪽 모달' }).element();
	expect(inner.contains(document.activeElement)).toBe(true);
	for (let i = 0; i < 4; i += 1) {
		await userEvent.keyboard('{Tab}');
		expect(inner.contains(document.activeElement)).toBe(true);
	}
	await userEvent.keyboard('{Escape}');
	await expect.element(innerOpener).toHaveFocus();
});

test('FE-MODAL-04 모달이 열린 동안 서버 값이 다시 조회돼도 작성 중인 입력은 유지된다', async () => {
	const fake = createFakeApi({ 'GET /user/profile': [{ status: 200, body: PROFILE }] });
	const queryClient = newQueryClient();
	await renderScreen(ProfileScreen, { context: createTestContext(fake.api).context, queryClient });
	await page.getByRole('button', { name: '수정' }).click();
	await page.getByLabelText('이름').fill('작성 중인 값');
	queryClient.setQueryData(queryKeys.user.profile(), { ...PROFILE, name: '다시 조회된 값' });
	await expect.element(page.getByTestId('profile-detail')).toMatchTextContent(/다시 조회된 값/);
	await expect.element(page.getByLabelText('이름')).toHaveValue('작성 중인 값');
});

test('FE-MODAL-01 프로필 재조회 실패와 복구 중 편집 초안을 유지한다', async () => {
	const fake = createFakeApi({
		'GET /user/profile': [
			{ status: 200, body: PROFILE },
			{ status: 400, body: { reason: '재조회 오류' } },
			{ status: 200, body: { ...PROFILE, name: '새 서버 이름' } }
		]
	});
	const queryClient = newQueryClient();
	const queryKey = queryKeys.user.profile();
	await renderScreen(ProfileScreen, { context: createTestContext(fake.api).context, queryClient });
	await page.getByRole('button', { name: '수정' }).click();
	const name = page.getByLabelText('이름');
	await name.fill('보존할 초안');
	await queryClient.refetchQueries({ queryKey });
	expect(queryClient.getQueryState(queryKey)?.status).toBe('error');
	await expect.element(name).toHaveValue('보존할 초안');
	await queryClient.refetchQueries({ queryKey });
	expect(queryClient.getQueryState(queryKey)?.status).toBe('success');
	await expect.element(name).toHaveValue('보존할 초안');
});
