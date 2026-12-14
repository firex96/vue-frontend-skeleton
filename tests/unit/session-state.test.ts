import { expect, test } from 'vitest';
import { computed, reactive, ref } from 'vue';
import { SessionState } from '../../app/auth/session.ts';
import type { UserInfo } from '../../app/auth/user-info.ts';

// Vue 레포 전용 — 세션 상태의 Vue 반응성(계약 케이스 목록에 넣지 않는다).

const ADMIN: UserInfo = {
	id: 1,
	loginId: 'admin',
	email: null,
	name: null,
	nickname: null,
	phone: null,
	profileImage: null,
	groups: ['ADMIN']
};

test('세션 상태의 getter 는 computed 에서 반응형으로 추적된다', () => {
	const state = new SessionState();
	const isAdmin = computed(() => state.groups.includes('ADMIN'));
	const status = computed(() => state.status);
	expect(isAdmin.value).toBe(false);
	expect(status.value).toBe('restoring');
	state.signIn(ADMIN);
	expect(isAdmin.value).toBe(true);
	expect(status.value).toBe('ready');
	state.signOut();
	expect(isAdmin.value).toBe(false);
});

test('세션 상태는 반응형 컨테이너에 들어가도 프록시로 감싸지지 않는다(비공개 필드 안전)', () => {
	const state = new SessionState();
	const box = reactive({ state });
	const holder = ref(state);
	expect(box.state).toBe(state);
	expect(holder.value).toBe(state);
	box.state.signIn(ADMIN);
	expect(holder.value.authenticated).toBe(true);
	expect(box.state.snapshot()).toEqual({ authenticated: true, groups: ['ADMIN'] });
});
