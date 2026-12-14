import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import PermissionProbe from './support/PermissionProbe.vue';
import { createFakeApi, createTestContext, renderScreen, USER } from './support/fake-app.ts';

// Vue 레포 전용 — usePermission 이 Ref 입력의 변화를 따라간다(계약 케이스 목록에 넣지 않는다).

test('usePermission 은 Ref 로 받은 그룹이 바뀌면 판정도 바뀐다', async () => {
	const { context } = createTestContext(createFakeApi({}).api, {
		user: { ...USER, groups: ['USER'] }
	});
	await renderScreen(PermissionProbe, { context });
	await expect.element(page.getByTestId('permission')).toHaveTextContent('USER:true');
	await page.getByRole('button', { name: 'ADMIN 으로' }).click();
	await expect.element(page.getByTestId('permission')).toHaveTextContent('ADMIN:false');
});
