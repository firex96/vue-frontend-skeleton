import { expect, test } from 'vitest';
import { guardDestination, loginPathFor, returnPath } from '../../app/auth/guard.ts';
import { sanitizeRedirect } from '../../app/auth/redirect.ts';
import { signIn } from '../../app/auth/sign-in.ts';
import { createRefresher } from '../../app/auth/refresher.ts';
import { restoreSession } from '../../app/auth/restore.ts';
import {
	clearSession,
	createSessionResetRegistry,
	sessionResets
} from '../../app/auth/session-reset.ts';
import { SessionState, session } from '../../app/auth/session.ts';
import type { RestoreResult } from '../../app/auth/restore.ts';
import { createTokenStore, REFRESH_TOKEN_KEY } from '../../app/auth/token-store.ts';
import type { UserInfo } from '../../app/auth/user-info.ts';
import { BASE_URL, createFakeFetch, memoryStorage } from './support/fake-api.ts';

const ORIGIN = 'https://app.test';
const USER: UserInfo = {
	id: 1,
	loginId: 'u',
	email: null,
	name: '사용자',
	nickname: null,
	phone: null,
	profileImage: null,
	groups: ['USER']
};

test('FE-AUTH-01 access 는 메모리, refresh 는 sessionStorage 에만 둔다', () => {
	const storage = memoryStorage();
	const tokens = createTokenStore({ storage, now: () => 0 });
	const localWrites: string[] = [];
	const originalLocal = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
	Object.defineProperty(globalThis, 'localStorage', {
		configurable: true,
		value: {
			setItem: (key: string) => localWrites.push(key),
			getItem: () => null,
			removeItem: () => undefined
		}
	});
	try {
		tokens.set({ accessToken: 'acc', refreshToken: 'ref', expiresIn: 60 });
	} finally {
		if (originalLocal) Object.defineProperty(globalThis, 'localStorage', originalLocal);
		else Reflect.deleteProperty(globalThis, 'localStorage');
	}
	expect(tokens.getAccess()).toBe('acc');
	expect(tokens.getAccessExpiresAt()).toBe(60_000);
	expect(storage.dump()).toEqual({ [REFRESH_TOKEN_KEY]: 'ref' });
	expect(JSON.stringify(storage.dump())).not.toContain('acc');
	expect(localWrites).toEqual([]);
});

test('FE-AUTH-02 세션 정리 — 토큰 삭제 → 리셋 함수 전부 → 캐시 비움', () => {
	const storage = memoryStorage({ [REFRESH_TOKEN_KEY]: 'ref' });
	const tokens = createTokenStore({ storage, now: () => 0 });
	tokens.set({ accessToken: 'acc', expiresIn: 60 });
	const registry = createSessionResetRegistry();
	const order: string[] = [];
	registry.register(() => order.push('a'));
	registry.register(() => order.push('b'));
	const unregister = registry.register(() => order.push('c'));
	unregister();
	registry.register(() => order.push('c2'));
	let cleared = 0;
	clearSession({ tokens, registry, queryClient: { clear: () => void (cleared += 1) } });
	expect(tokens.getAccess()).toBeNull();
	expect(tokens.getRefresh()).toBeNull();
	expect(order).toEqual(['a', 'b', 'c2']);
	expect(cleared).toBe(1);
});

test('FE-AUTH-03 복귀 경로는 같은 출처의 루트 상대 경로만', () => {
	expect(sanitizeRedirect('/products/1?tab=a#x', ORIGIN)).toBe('/products/1?tab=a#x');
	for (const bad of [
		'//evil.com',
		'/\\evil.com',
		'/%5Cevil.com',
		'https://evil.com',
		'/products/1\t',
		'products',
		'',
		null
	]) {
		expect(sanitizeRedirect(bad, ORIGIN)).toBe('/');
	}
	expect(sanitizeRedirect('/%2F%2Fevil.com', ORIGIN)).toBe('/');
	// URL 정규화 뒤 '//' 가 되는 dot-segment 우회
	for (const bypass of ['/..//evil.com', '/a/..//evil.com', '/.//evil.com', '/%2e%2e//evil.com']) {
		expect(sanitizeRedirect(bypass, ORIGIN)).toBe('/');
	}
	expect(sanitizeRedirect('/a/../products/1', ORIGIN)).toBe('/products/1');
});

test('FE-AUTH-04 세션 복원 — refresh 로 갱신 후 /users/me, 실패하면 refresh 삭제', async () => {
	const ok = createFakeFetch({
		'POST /auth/refresh': [
			{ status: 200, body: { accessToken: 'new', tokenType: 'Bearer', expiresIn: 3600 } }
		]
	});
	const storage = memoryStorage({ [REFRESH_TOKEN_KEY]: 'ref' });
	const tokens = createTokenStore({ storage, now: () => 0 });
	const refresher = createRefresher({
		baseUrl: BASE_URL,
		fetch: ok.fetch,
		tokens,
		newTraceId: () => 't'
	});
	let meCalls = 0;
	const restored = await restoreSession({
		tokens,
		refresher,
		fetchMe: () => (meCalls++, Promise.resolve(USER))
	});
	expect(restored).toEqual({ authenticated: true, user: USER });
	expect(tokens.getAccess()).toBe('new');
	expect(meCalls).toBe(1);

	const ng = createFakeFetch({
		'POST /auth/refresh': [{ status: 401, body: { divisionCode: 'G015' } }]
	});
	const storage2 = memoryStorage({ [REFRESH_TOKEN_KEY]: 'ref' });
	const tokens2 = createTokenStore({ storage: storage2, now: () => 0 });
	const refresher2 = createRefresher({
		baseUrl: BASE_URL,
		fetch: ng.fetch,
		tokens: tokens2,
		newTraceId: () => 't'
	});
	const failed = await restoreSession({
		tokens: tokens2,
		refresher: refresher2,
		fetchMe: () => Promise.resolve(USER)
	});
	expect(failed).toEqual({ authenticated: false, user: null });
	expect(storage2.dump()).toEqual({});

	const none = await restoreSession({
		tokens: createTokenStore({ storage: memoryStorage(), now: () => 0 }),
		refresher: refresher2,
		fetchMe: () => Promise.resolve(USER)
	});
	expect(none).toEqual({ authenticated: false, user: null });
});

test('FE-AUTH-02 세션 정리 순서 — 토큰 삭제 → 리셋 함수 → 캐시 비움', () => {
	const order: string[] = [];
	const registry = createSessionResetRegistry();
	registry.register(() => order.push('reset'));
	clearSession({
		tokens: { clear: () => order.push('tokens') },
		registry,
		queryClient: { clear: () => order.push('cache') }
	});
	expect(order).toEqual(['tokens', 'reset', 'cache']);
});

test('FE-AUTH-02 리셋 함수 하나가 실패해도 나머지와 캐시 비움은 실행되고 실패는 모아서 던진다', () => {
	const order: string[] = [];
	const registry = createSessionResetRegistry();
	registry.register(() => order.push('a'));
	registry.register(() => {
		throw new Error('boom');
	});
	registry.register(() => order.push('c'));
	expect(() =>
		clearSession({
			tokens: { clear: () => order.push('tokens') },
			registry,
			queryClient: { clear: () => order.push('cache') }
		})
	).toThrow(AggregateError);
	expect(order).toEqual(['tokens', 'a', 'c', 'cache']);
});

test('FE-AUTH-02 세션 상태는 앱 레지스트리에 등록돼 정리 때 미인증이 된다', () => {
	session.signIn(USER);
	expect(session.snapshot()).toEqual({ authenticated: true, groups: ['USER'] });
	sessionResets.runAll();
	expect(session.snapshot()).toEqual({ authenticated: false, groups: [] });
});

test('FE-AUTH-04 복원 도중 로그인·로그아웃이 있었으면 늦게 끝난 복원 결과를 버린다', async () => {
	const state = new SessionState();
	let finish: (value: RestoreResult) => void = () => undefined;
	const pending = state.restoreOnce(
		() => new Promise<RestoreResult>((resolve) => (finish = resolve))
	);
	state.signOut();
	finish({ authenticated: true, user: USER });
	await pending;
	expect(state.snapshot()).toEqual({ authenticated: false, groups: [] });
});

test('FE-AUTH-04 복원 함수가 실패해도 복원 중에 멈추지 않고 미인증으로 끝난다', async () => {
	const state = new SessionState();
	await state.restoreOnce(() => Promise.reject(new Error('x')));
	expect(state.status).toBe('ready');
	expect(state.authenticated).toBe(false);
});

test('FE-AUTH-04 복원 도중 새로 로그인했으면 복원 실패가 새 세션의 토큰을 지우지 않는다', async () => {
	const fake = createFakeFetch({ 'POST /auth/refresh': [{ status: 401, body: {}, delayMs: 40 }] });
	const storage = memoryStorage({ [REFRESH_TOKEN_KEY]: 'old' });
	const tokens = createTokenStore({ storage, now: () => 0 });
	const refresher = createRefresher({
		baseUrl: BASE_URL,
		fetch: fake.fetch,
		tokens,
		newTraceId: () => 't'
	});
	const pending = restoreSession({ tokens, refresher, fetchMe: () => Promise.resolve(USER) });
	setTimeout(() => tokens.set({ accessToken: 'new', refreshToken: 'new-r', expiresIn: 3600 }), 10);
	expect(await pending).toEqual({ authenticated: false, user: null });
	expect(tokens.getAccess()).toBe('new');
	expect(tokens.getRefresh()).toBe('new-r');
});

test('FE-AUTH-03 로그인 화면 같은 게스트 전용 경로는 복귀 경로로 쓰지 않는다', () => {
	expect(returnPath('/login', ORIGIN)).toBe('/');
	expect(returnPath('/login?redirect=%2Fproducts%2F1', ORIGIN)).toBe('/');
	expect(returnPath('/products/1?tab=a', ORIGIN)).toBe('/products/1?tab=a');
	expect(loginPathFor('/login?redirect=%2Fx', ORIGIN)).toBe('/login');
	expect(loginPathFor('/products/1?tab=a', ORIGIN)).toBe(
		'/login?redirect=%2Fproducts%2F1%3Ftab%3Da'
	);
	// 인증 상태로 로그인 화면에 오면 검증한 복귀 경로로 간다(게스트 전용·외부 출처는 '/').
	const user = { authenticated: true, groups: ['USER'] };
	const at = (search: string) => ({ pathname: '/login', search, origin: ORIGIN });
	expect(guardDestination(user, at('?redirect=%2Fproducts%2F1'))).toBe('/products/1');
	expect(guardDestination(user, at('?redirect=%2Flogin'))).toBe('/');
	expect(guardDestination(user, at('?redirect=https%3A%2F%2Fevil.com'))).toBe('/');
	expect(guardDestination(user, at(''))).toBe('/');
});

const LOGIN_RESPONSE = {
	accessToken: 'acc',
	refreshToken: 'ref',
	tokenType: 'Bearer',
	expiresIn: 60
};
const ME: UserInfo = {
	id: 1,
	loginId: 'u',
	email: null,
	name: null,
	nickname: null,
	phone: null,
	profileImage: null,
	groups: ['USER']
};

const signInDeps = (
	tokens: ReturnType<typeof createTokenStore>,
	over: Partial<Parameters<typeof signIn>[0]> = {}
): Parameters<typeof signIn>[0] => ({
	tokens,
	login: () => Promise.resolve({ status: 200, data: LOGIN_RESPONSE }),
	fetchMe: () => Promise.resolve(ME),
	onSignedIn: () => undefined,
	endSession: () => undefined,
	...over
});

test('FE-AUTH-06 로그인 응답이 형식에 맞지 않으면 INVALID_RESPONSE 이고 토큰을 보관하지 않는다', async () => {
	const tokens = createTokenStore({ storage: memoryStorage(), now: () => 0 });
	await expect(
		signIn(
			signInDeps(tokens, {
				login: () => Promise.resolve({ status: 200, data: { accessToken: 'acc' } })
			})
		)
	).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
	expect(tokens.getAccess()).toBeNull();
	expect(tokens.getRefresh()).toBeNull();
});

test('FE-AUTH-06 사용자 조회 실패는 이 로그인의 세션만 정리한다', async () => {
	const tokens = createTokenStore({ storage: memoryStorage(), now: () => 0 });
	let ended = 0;
	const failure = new Error('me 실패');
	await expect(
		signIn(
			signInDeps(tokens, {
				fetchMe: () => Promise.reject(failure),
				endSession: () => {
					ended += 1;
					tokens.clear();
				}
			})
		)
	).rejects.toBe(failure);
	expect(ended).toBe(1);
});

test('FE-AUTH-06 사용자 조회 중 다른 로그인이 시작되면 결과를 버리고 새 세션을 정리하지 않는다', async () => {
	const tokens = createTokenStore({ storage: memoryStorage(), now: () => 0 });
	let ended = 0;
	const signedIn: UserInfo[] = [];
	await expect(
		signIn(
			signInDeps(tokens, {
				fetchMe: () => {
					tokens.set({ accessToken: 'new', refreshToken: 'ref2', expiresIn: 60 }); // 그사이 새 로그인
					return Promise.resolve(ME);
				},
				onSignedIn: (user) => signedIn.push(user),
				endSession: () => (ended += 1)
			})
		)
	).rejects.toMatchObject({ code: 'SESSION_CHANGED' });
	expect(signedIn).toEqual([]);
	expect(ended).toBe(0);
	expect(tokens.getRefresh()).toBe('ref2');
});

test('FE-AUTH-06 로그인 응답을 기다리는 중 다른 로그인이 끝나면 늦은 응답을 토큰으로 쓰지 않는다', async () => {
	const tokens = createTokenStore({ storage: memoryStorage(), now: () => 0 });
	await expect(
		signIn(
			signInDeps(tokens, {
				login: () => {
					tokens.set({ accessToken: 'new', refreshToken: 'ref2', expiresIn: 60 }); // 그사이 새 로그인
					return Promise.resolve({ status: 200, data: LOGIN_RESPONSE });
				}
			})
		)
	).rejects.toMatchObject({ code: 'SESSION_CHANGED' });
	expect(tokens.getAccess()).toBe('new');
	expect(tokens.getRefresh()).toBe('ref2');
});

test('FE-AUTH-07 추가 인증 전에는 토큰과 사용자 상태가 없다', async () => {
	const tokens = createTokenStore({ storage: memoryStorage(), now: () => 0 });
	const login = () =>
		Promise.resolve({
			status: 202,
			data: { mfaToken: 'test', expiresIn: 300, methods: ['totp', 'recovery'] }
		});
	const result = await signIn(
		signInDeps(tokens, { login, fetchMe: () => Promise.reject(new Error('premature')) })
	);
	expect(result).toMatchObject({ mfaToken: 'test' });
	expect(tokens.getAccess()).toBeNull();
	expect(tokens.getRefresh()).toBeNull();
	if (!result) throw new Error('challenge');
	await expect(signIn(signInDeps(tokens, { challenge: result, login }))).rejects.toMatchObject({
		code: 'INVALID_RESPONSE'
	});
	const controller = new AbortController();
	controller.abort();
	await expect(
		signIn(signInDeps(tokens, { challenge: result, signal: controller.signal }))
	).rejects.toMatchObject({ code: 'SESSION_CHANGED' });
	await signIn(signInDeps(tokens, { challenge: result }));
	expect(tokens.getAccess()).toBe(LOGIN_RESPONSE.accessToken);
});

test('FE-AUTH-07 취소된 인증의 늦은 성공과 저장소 삭제 예외를 격리한다', async () => {
	const tokens = createTokenStore({
		storage: {
			...memoryStorage(),
			getItem: () => 'stale',
			removeItem: () => {
				throw new Error('storage');
			}
		},
		now: () => 0
	});
	const controller = new AbortController();
	const pending = signIn(signInDeps(tokens, { signal: controller.signal }));
	controller.abort();
	await expect(pending).rejects.toMatchObject({ code: 'SESSION_CHANGED' });
	expect(tokens.getAccess()).toBeNull();
	tokens.set(LOGIN_RESPONSE);
	const generation = tokens.generation();
	tokens.clear();
	expect(tokens.generation()).toBeGreaterThan(generation);
	expect(tokens.getAccess()).toBeNull();
	expect(tokens.getRefresh()).toBeNull();
});

test('FE-AUTH-07 추가 인증 만료와 사용자 조회 실패는 다시 로그인해야 한다', async () => {
	const tokens = createTokenStore({ storage: memoryStorage(), now: () => 0 });
	const challenge = await signIn(
		signInDeps(tokens, {
			login: () =>
				Promise.resolve({
					status: 202,
					data: { mfaToken: 'fixture', methods: ['totp'], expiresIn: 60 }
				})
		})
	);
	if (!challenge) throw new Error('challenge');
	await expect(
		signIn(signInDeps(tokens, { challenge: { ...challenge, deadline: 0 } }))
	).rejects.toMatchObject({ code: 'MFA002' });
	expect(tokens.getAccess()).toBeNull();
	await expect(
		signIn(
			signInDeps(tokens, {
				challenge,
				fetchMe: () => Promise.reject(new Error('failed')),
				endSession: () => tokens.clear()
			})
		)
	).rejects.toMatchObject({ code: 'SESSION_CHANGED' });
	expect(tokens.getAccess()).toBeNull();
	expect(tokens.generation()).toBeGreaterThan(challenge.generation);
});
