import { DEFAULT_TIMEOUT_MS } from '../../app/api/http.ts';
import { expect, test } from 'vitest';
import { ApiError, toApiError } from '../../app/api/api-error.ts';
import { classifyPath } from '../../app/api/classify.ts';
import { buildHeaders } from '../../app/api/headers.ts';
import { logout } from '../../app/auth/logout.ts';
import { sharePerGeneration } from '../../app/auth/per-generation.ts';
import { createHarness } from './support/fake-api.ts';

const REFRESH_OK = {
	status: 200,
	body: { accessToken: 'new-access', tokenType: 'Bearer', expiresIn: 3600 }
};
const UNAUTHORIZED = {
	status: 401,
	body: { divisionCode: 'G015', resultMessage: 'Unauthorized Exception' }
};

async function caught(promise: Promise<unknown>): Promise<ApiError> {
	try {
		await promise;
	} catch (error) {
		if (error instanceof ApiError) return error;
		throw error;
	}
	throw new Error('ApiError 가 throw 되지 않았다');
}

test('FE-HTTP-01 실패를 ApiError 로 throw 한다(errors 배열)', async () => {
	const { api } = createHarness(
		{
			'GET /users/me': [
				{
					status: 400,
					body: {
						divisionCode: 'G011',
						resultMessage: '...',
						reason: '검증 실패',
						errors: [{ field: 'phone', value: '...', reason: '20자 이하' }]
					}
				}
			]
		},
		{ access: 'a' }
	);
	const error = await caught(api.get('/users/me'));
	expect(error.status).toBe(400);
	expect(error.code).toBe('G011');
	expect(error.message).toBe('검증 실패');
	expect(error.fieldErrors).toEqual([{ field: 'phone', reason: '20자 이하' }]);
});

test('FE-HTTP-02 본문 없는 실패는 UNKNOWN 과 상태별 기본 문구', async () => {
	const { api } = createHarness(
		{ 'GET /users/me': [{ status: 502, body: '<html>bad gateway</html>' }] },
		{ access: 'a' }
	);
	const error = await caught(api.get('/users/me'));
	expect(error.status).toBe(502);
	expect(error.code).toBe('UNKNOWN');
	expect(error.message).toBe('일시적인 오류가 발생했습니다');
});

test('FE-HTTP-03 네트워크 실패는 status 0 · NETWORK', async () => {
	const error = await toApiError(new TypeError('Failed to fetch'));
	expect(error.status).toBe(0);
	expect(error.code).toBe('NETWORK');
	const { api } = createHarness({}, { access: 'a' });
	expect((await caught(api.get('/users/me'))).code).toBe('NETWORK');
});

test('FE-HTTP-04 204 는 undefined', async () => {
	const { api } = createHarness({ 'POST /auth/logout': [{ status: 204 }] }, { access: 'a' });
	await expect(api.post('/auth/logout')).resolves.toBeUndefined();
});

test('FE-HTTP-05 헤더 빌더', () => {
	const base = { traceId: 't1' };
	const withToken = buildHeaders({ ...base, accessToken: 'tok', hasBody: true, kind: 'protected' });
	expect(withToken).toEqual({
		Accept: 'application/json',
		'X-Trace-Id': 't1',
		'Content-Type': 'application/json',
		Authorization: 'Bearer tok'
	});
	expect(
		buildHeaders({ ...base, accessToken: 'tok', hasBody: false, kind: 'public-auth' })
	).toEqual({
		Accept: 'application/json',
		'X-Trace-Id': 't1'
	});
	expect(
		buildHeaders({ ...base, accessToken: 'tok', hasBody: false, kind: 'logout' }).Authorization
	).toBe('Bearer tok');
	expect(
		buildHeaders({ ...base, accessToken: null, hasBody: false, kind: 'protected' }).Authorization
	).toBeUndefined();
});

test('FE-HTTP-05 X-Trace-Id 는 요청마다 다르다 · 공개 인증 API 에는 Bearer 가 없다', async () => {
	const { api, fake } = createHarness(
		{
			'GET /users/me': [{ status: 200, body: {} }],
			'POST /auth/login': [{ status: 200, body: {} }]
		},
		{ access: 'tok' }
	);
	await api.get('/users/me');
	await api.get('/users/me');
	await api.post('/auth/login', { loginId: 'a', password: 'b' });
	expect(fake.calls).toHaveLength(3);
	const [first, , login] = fake.calls;
	// 요청마다 Trace ID 가 있고 서로 다르다.
	const traceIds = fake.calls.map((call) => call.headers['X-Trace-Id']);
	expect(traceIds.every((id) => typeof id === 'string' && id.length > 0)).toBe(true);
	expect(new Set(traceIds).size).toBe(3);
	expect(first?.headers.Authorization).toBe('Bearer tok');
	expect(login?.headers.Authorization).toBeUndefined();
});

test('FE-HTTP-06 동시 401 은 갱신 하나를 공유하고 각 요청을 한 번씩 재시도한다', async () => {
	const { api, fake } = createHarness(
		{
			'GET /users/me': [UNAUTHORIZED, { status: 200, body: { id: 1 } }],
			'GET /user/profile': [UNAUTHORIZED, { status: 200, body: { id: 1 } }],
			'GET /user/sessions': [UNAUTHORIZED, { status: 200, body: [] }],
			'POST /auth/refresh': [REFRESH_OK]
		},
		{ access: 'old', refresh: 'r1' }
	);
	await Promise.all([api.get('/users/me'), api.get('/user/profile'), api.get('/user/sessions')]);
	expect(fake.count('POST /auth/refresh')).toBe(1);
	expect(fake.count('GET /users/me')).toBe(2);
	expect(fake.count('GET /user/profile')).toBe(2);
	expect(fake.count('GET /user/sessions')).toBe(2);
	expect(fake.calls.at(-1)?.headers.Authorization).toBe('Bearer new-access');
});

test('FE-HTTP-07 갱신이 실패하면 세션 만료를 한 번 알리고 401 로 실패한다', async () => {
	const { api, expired } = createHarness(
		{
			'GET /users/me': [UNAUTHORIZED],
			'GET /user/profile': [UNAUTHORIZED],
			'POST /auth/refresh': [UNAUTHORIZED]
		},
		{ access: 'old', refresh: 'r1', path: '/products/1?tab=a' }
	);
	const [a, b] = await Promise.all([
		caught(api.get('/users/me')),
		caught(api.get('/user/profile'))
	]);
	expect(a.status).toBe(401);
	expect(b.status).toBe(401);
	expect(expired).toEqual(['/products/1?tab=a']);
});

test('FE-HTTP-08 공개 인증 API 의 401 은 갱신하지 않는다', async () => {
	const { api, fake } = createHarness({ 'POST /auth/login': [UNAUTHORIZED] }, { refresh: 'r1' });
	expect((await caught(api.post('/auth/login', { loginId: 'a', password: 'b' }))).status).toBe(401);
	expect(fake.count('POST /auth/refresh')).toBe(0);
});

test('FE-HTTP-09 비밀번호 변경 401 은 갱신·재시도·세션 정리를 하지 않는다', async () => {
	const { api, fake, expired } = createHarness(
		{
			'GET /users/me': [{ status: 200, body: { id: 1 } }],
			'POST /auth/password/change': [
				{
					status: 401,
					body: { divisionCode: 'G015', reason: '현재 비밀번호가 올바르지 않습니다' }
				}
			]
		},
		{ access: 'a', refresh: 'r1' }
	);
	const error = await caught(
		api.post('/auth/password/change', { currentPassword: 'x', newPassword: 'yyyyyyyy' })
	);
	expect(error.status).toBe(401);
	expect(error.message).toBe('현재 비밀번호가 올바르지 않습니다');
	expect(fake.count('POST /auth/refresh')).toBe(0);
	expect(fake.count('POST /auth/password/change')).toBe(1);
	expect(expired).toEqual([]);
});

test('FE-HTTP-10 재시도도 401 이면 세션 만료를 알린다', async () => {
	const { api, fake, expired } = createHarness(
		{ 'GET /users/me': [UNAUTHORIZED, UNAUTHORIZED], 'POST /auth/refresh': [REFRESH_OK] },
		{ access: 'old', refresh: 'r1', path: '/profile' }
	);
	expect((await caught(api.get('/users/me'))).status).toBe(401);
	expect(fake.count('GET /users/me')).toBe(2);
	expect(expired).toEqual(['/profile']);
});

test('FE-HTTP-11 남은 시간이 30초 이하면 보호 API 전에 먼저 갱신한다(로그아웃은 제외)', async () => {
	const h = createHarness(
		{ 'GET /users/me': [{ status: 200, body: {} }], 'POST /auth/refresh': [REFRESH_OK] },
		{ access: 'old', refresh: 'r1', expiresIn: 3600 }
	);
	h.clock.now += (3600 - 20) * 1000;
	await h.api.get('/users/me');
	expect(h.fake.calls.map((c) => `${c.method} ${c.path}`)).toEqual([
		'POST /auth/refresh',
		'GET /users/me'
	]);

	const l = createHarness(
		{ 'POST /auth/logout': [{ status: 204 }] },
		{ access: 'old', refresh: 'r1', expiresIn: 3600 }
	);
	l.clock.now += (3600 - 20) * 1000;
	await l.api.post('/auth/logout');
	expect(l.fake.count('POST /auth/refresh')).toBe(0);
});

test('FE-HTTP-12 errors 가 null 이면 fieldErrors 는 비고 message 는 reason 그대로', async () => {
	const { api } = createHarness(
		{
			'PUT /user/profile': [
				{
					status: 400,
					body: {
						divisionCode: 'G011',
						reason: 'phone: 전화번호는 20자 이하여야 합니다',
						errors: null
					}
				}
			]
		},
		{ access: 'a' }
	);
	const error = await caught(api.put('/user/profile', { phone: '0' }));
	expect(error.fieldErrors).toEqual([]);
	expect(error.message).toBe('phone: 전화번호는 20자 이하여야 합니다');
});

test('FE-HTTP-13 로그아웃 401 도 갱신 없이 세션을 정리하고 /login 으로 간다', async () => {
	const { api, fake, tokens } = createHarness(
		{ 'POST /auth/logout': [UNAUTHORIZED] },
		{ access: 'a', refresh: 'r1' }
	);
	let cleared = 0;
	const navigated: string[] = [];
	await logout({
		api,
		generation: () => tokens.generation(),
		clearSession: () => cleared++,
		navigate: (to) => navigated.push(to)
	});
	expect(fake.count('POST /auth/refresh')).toBe(0);
	expect(cleared).toBe(1);
	expect(navigated).toEqual(['/login']);
});

test('FE-HTTP-03 응답이 제한 시간을 넘으면 TIMEOUT(요청·갱신 모두)', async () => {
	const { api } = createHarness(
		{ 'GET /users/me': [{ status: 200, hang: true }] },
		{ access: 'a', timeoutMs: 30 }
	);
	const error = await caught(api.get('/users/me'));
	expect(error.status).toBe(0);
	expect(error.code).toBe('TIMEOUT');

	const r = createHarness(
		{ 'GET /users/me': [UNAUTHORIZED], 'POST /auth/refresh': [{ status: 200, hang: true }] },
		{ access: 'old', refresh: 'r1', timeoutMs: 30 }
	);
	expect((await caught(r.api.get('/users/me'))).status).toBe(401);
	expect(r.expired).toEqual(['/products/1']);
});

test('FE-HTTP-02 성공 응답이 JSON 이 아니면 INVALID_RESPONSE', async () => {
	const { api } = createHarness(
		{ 'GET /users/me': [{ status: 200, body: '<html>proxy</html>' }] },
		{ access: 'a' }
	);
	const error = await caught(api.get('/users/me'));
	expect(error.code).toBe('INVALID_RESPONSE');
	expect(error.status).toBe(200);
});

test('FE-HTTP-07 갱신 응답에 필수 필드가 없으면 실패로 보고 토큰을 바꾸지 않는다', async () => {
	const { api, tokens, expired } = createHarness(
		{ 'GET /users/me': [UNAUTHORIZED], 'POST /auth/refresh': [{ status: 200, body: {} }] },
		{ access: 'old', refresh: 'r1' }
	);
	const saved: unknown[] = [];
	const set = tokens.set.bind(tokens);
	tokens.set = (next) => {
		saved.push(next);
		set(next);
	};
	expect((await caught(api.get('/users/me'))).status).toBe(401);
	expect(saved).toEqual([]); // 잘못된 응답으로 토큰을 저장하지 않는다
	expect(expired).toEqual(['/products/1']);
	expect(tokens.getAccess()).toBeNull(); // 만료 알림이 세션을 정리했다
});

test('FE-HTTP-06 이미 갱신된 뒤 늦게 도착한 401 은 다시 갱신하지 않고 새 토큰으로 재시도한다', async () => {
	const { api, fake } = createHarness(
		{
			'GET /users/me': [UNAUTHORIZED, { status: 200, body: {} }],
			'GET /user/sessions': [
				{ ...UNAUTHORIZED, delayMs: 40 },
				{ status: 200, body: [] }
			],
			'POST /auth/refresh': [REFRESH_OK]
		},
		{ access: 'old', refresh: 'r1' }
	);
	await Promise.all([api.get('/users/me'), api.get('/user/sessions')]);
	expect(fake.count('POST /auth/refresh')).toBe(1);
	expect(
		fake.calls.filter((c) => c.path === '/user/sessions').map((c) => c.headers.Authorization)
	).toEqual(['Bearer old', 'Bearer new-access']);
});

test('FE-HTTP-07 갱신하는 사이 로그아웃했으면 이전 세션의 갱신 결과와 재시도를 버린다', async () => {
	const { api, tokens, fake, expired } = createHarness(
		{ 'GET /users/me': [UNAUTHORIZED], 'POST /auth/refresh': [{ ...REFRESH_OK, delayMs: 40 }] },
		{ access: 'old', refresh: 'r1' }
	);
	const pending = caught(api.get('/users/me'));
	setTimeout(() => tokens.clear(), 10);
	const error = await pending;
	expect(error.status).toBe(401);
	expect(tokens.getAccess()).toBeNull();
	expect(fake.count('GET /users/me')).toBe(1);
	expect(expired).toEqual([]);
});

test('FE-HTTP-10 동시 요청이 재시도에서도 401 이면 세션 만료는 한 번만 알린다', async () => {
	const { api, expired } = createHarness(
		{
			'GET /users/me': [UNAUTHORIZED, UNAUTHORIZED],
			'GET /user/profile': [UNAUTHORIZED, UNAUTHORIZED],
			'POST /auth/refresh': [REFRESH_OK]
		},
		{ access: 'old', refresh: 'r1', path: '/profile' }
	);
	await Promise.all([caught(api.get('/users/me')), caught(api.get('/user/profile'))]);
	expect(expired).toEqual(['/profile']);
});

test('FE-HTTP-11 선제 갱신이 실패하면 원 요청을 보내지 않고 실패한다', async () => {
	const h = createHarness(
		{ 'GET /users/me': [{ status: 200, body: {} }], 'POST /auth/refresh': [UNAUTHORIZED] },
		{ access: 'old', refresh: 'r1', expiresIn: 3600, path: '/' }
	);
	h.clock.now += (3600 - 20) * 1000;
	const error = await caught(h.api.get('/users/me'));
	expect(error.code).toBe('SESSION_EXPIRED');
	expect(h.fake.count('GET /users/me')).toBe(0);
	expect(h.fake.count('POST /auth/refresh')).toBe(1);
	expect(h.expired).toEqual(['/']);
});

test('FE-HTTP-05 /auth/refresh · /auth/signup 에도 Bearer 를 붙이지 않는다', () => {
	for (const path of ['/auth/refresh', '/auth/signup', '/auth/login/mfa', '/auth/login#x']) {
		expect(classifyPath(path)).toBe('public-auth');
	}
	expect(classifyPath('/auth/password/change?x=1')).toBe('password-change');
});

test('FE-HTTP-02 빈 200 응답은 성공이 아니라 INVALID_RESPONSE', async () => {
	const { api } = createHarness({ 'GET /users/me': [{ status: 200 }] }, { access: 'a' });
	expect((await caught(api.get('/users/me'))).code).toBe('INVALID_RESPONSE');
});

test('FE-HTTP-01 JSON 으로 만들 수 없는 요청 본문은 보내지 않고 ApiError', async () => {
	const { api, fake } = createHarness(
		{ 'PUT /user/profile': [{ status: 200, body: {} }] },
		{ access: 'a' }
	);
	const cyclic: Record<string, unknown> = {};
	cyclic.self = cyclic;
	expect((await caught(api.put('/user/profile', cyclic))).code).toBe('INVALID_REQUEST');
	expect(fake.calls).toHaveLength(0);
});

test('FE-HTTP-07 세션이 바뀐 뒤 도착한 이전 세션의 성공 응답은 버린다', async () => {
	const { api, tokens } = createHarness(
		{ 'GET /users/me': [{ status: 200, body: { loginId: 'old-user' }, delayMs: 40 }] },
		{ access: 'old', refresh: 'r1' }
	);
	const pending = caught(api.get('/users/me'));
	setTimeout(() => tokens.set({ accessToken: 'b', refreshToken: 'rb', expiresIn: 3600 }), 10);
	expect((await pending).code).toBe('SESSION_CHANGED');
});

test('FE-HTTP-07 이전 세션의 갱신이 진행 중일 때 재로그인한 새 세션은 그 갱신을 공유하지 않고 만료되지 않는다', async () => {
	let refreshCount = 0;
	const { api, tokens, expired, fake } = createHarness(
		{
			'GET /users/me': [UNAUTHORIZED, { status: 200, body: { loginId: 'b' } }],
			'GET /user/profile': [UNAUTHORIZED, { status: 200, body: { loginId: 'b' } }],
			'POST /auth/refresh': [
				() => (refreshCount++, { ...REFRESH_OK, delayMs: 60 }),
				() => (refreshCount++, REFRESH_OK)
			]
		},
		{ access: 'old', refresh: 'r1' }
	);
	const oldRequest = caught(api.get('/users/me'));
	await new Promise((resolve) => setTimeout(resolve, 10));
	tokens.clear();
	tokens.set({ accessToken: 'b', refreshToken: 'rb', expiresIn: 3600 });
	await expect(api.get('/user/profile')).resolves.toEqual({ loginId: 'b' });
	expect((await oldRequest).status).toBe(401);
	expect(refreshCount).toBe(2);
	expect(expired).toEqual([]);
	expect(tokens.getRefresh()).toBe('rb');
	expect(fake.count('POST /auth/refresh')).toBe(2);
});

test('FE-HTTP-13 세션 정리가 실패해도 로그인 화면으로는 간다', async () => {
	const { api, tokens } = createHarness(
		{ 'POST /auth/logout': [{ status: 204 }] },
		{ access: 'a' }
	);
	const navigated: string[] = [];
	await expect(
		logout({
			api,
			generation: () => tokens.generation(),
			clearSession: () => {
				throw new AggregateError([new Error('boom')]);
			},
			navigate: (to) => navigated.push(to)
		})
	).rejects.toThrow(AggregateError);
	expect(navigated).toEqual(['/login']);
});

test('FE-HTTP-13 로그아웃 응답을 기다리는 사이 세션이 바뀌면 새 세션을 정리하지 않는다', async () => {
	const { api, tokens } = createHarness(
		{ 'POST /auth/logout': [{ status: 204, delayMs: 50 }] },
		{ access: 'a', refresh: 'r1' }
	);
	let cleared = 0;
	const navigated: string[] = [];
	const pending = logout({
		api,
		generation: () => tokens.generation(),
		clearSession: () => cleared++,
		navigate: (to) => navigated.push(to)
	});
	tokens.set({ accessToken: 'new', refreshToken: 'r2', expiresIn: 60 }); // 재로그인
	await pending;
	expect(cleared).toBe(0);
	expect(navigated).toEqual([]);
	expect(tokens.getRefresh()).toBe('r2');
});

test('FE-HTTP-13 로그아웃 연타는 하나로 합치고, 세대가 바뀌면 새로 실행한다', async () => {
	let generation = 1;
	let runs = 0;
	let release: () => void = () => undefined;
	const share = sharePerGeneration(
		() => generation,
		() => {
			runs += 1;
			return new Promise<void>((resolve) => (release = resolve));
		}
	);
	const first = share();
	expect(share()).toBe(first); // 같은 세대의 연타
	expect(runs).toBe(1);
	generation = 2; // 이전 로그아웃이 끝나기 전에 새 세션
	const second = share();
	expect(second).not.toBe(first);
	expect(runs).toBe(2);
	release();
	await second;
});

test('FE-HTTP-07 선제 갱신을 기다리는 사이 재로그인했으면 이전 요청을 새 토큰으로 보내지 않는다', async () => {
	const { api, fake, tokens } = createHarness(
		{
			'POST /auth/refresh': [{ status: 200, body: { accessToken: 'a2', expiresIn: 3600 } }],
			'PUT /user/profile': [{ status: 200, body: {} }]
		},
		{ access: 'a1', refresh: 'r1', expiresIn: 10 }
	);
	// 갱신이 끝났다고 확인한 바로 다음(원 요청이 이어지기 전)에 다른 사용자가 로그인한다.
	const generation = tokens.generation.bind(tokens);
	let armed = true;
	tokens.generation = () => {
		const current = generation();
		if (armed && tokens.getAccess() === 'a2') {
			armed = false;
			queueMicrotask(() =>
				tokens.set({ accessToken: 'other-user', refreshToken: 'r2', expiresIn: 3600 })
			);
		}
		return current;
	};
	await expect(api.put('/user/profile', { name: 'x' })).rejects.toMatchObject({
		code: 'SESSION_CHANGED'
	});
	expect(fake.count('POST /auth/refresh')).toBe(1);
	expect(fake.count('PUT /user/profile')).toBe(0);
});

test('FE-HTTP-07 선제 갱신하는 사이 재로그인했으면 SESSION_CHANGED 이고 원 요청을 보내지 않는다', async () => {
	const { api, fake, tokens } = createHarness(
		{
			'POST /auth/refresh': [{ status: 200, body: { accessToken: 'a2', expiresIn: 3600 } }],
			'PUT /user/profile': [{ status: 200, body: {} }]
		},
		{ access: 'a1', refresh: 'r1', expiresIn: 10 }
	);
	// 갱신 결과를 저장하는 순간 다른 사용자가 로그인한다(갱신 확인보다 먼저).
	const set = tokens.set.bind(tokens);
	tokens.set = (next) => {
		set(next);
		if (!next.refreshToken) {
			queueMicrotask(() => set({ accessToken: 'other-user', refreshToken: 'r2', expiresIn: 3600 }));
		}
	};
	await expect(api.put('/user/profile', { name: 'x' })).rejects.toMatchObject({
		code: 'SESSION_CHANGED'
	});
	expect(fake.count('PUT /user/profile')).toBe(0);
});

test('FE-HTTP-11 동시 요청이 같은 선제 갱신 실패를 기다렸으면 모두 SESSION_EXPIRED 이고 만료 알림은 한 번', async () => {
	const h = createHarness(
		{
			'GET /users/me': [{ status: 200, body: {} }],
			'GET /user/profile': [{ status: 200, body: {} }],
			'POST /auth/refresh': [{ ...UNAUTHORIZED, delayMs: 20 }]
		},
		{ access: 'old', refresh: 'r1', expiresIn: 3600, path: '/' }
	);
	h.clock.now += (3600 - 20) * 1000;
	const [a, b] = await Promise.all([
		caught(h.api.get('/users/me')),
		caught(h.api.get('/user/profile'))
	]);
	expect([a.code, b.code]).toEqual(['SESSION_EXPIRED', 'SESSION_EXPIRED']);
	expect(h.fake.count('POST /auth/refresh')).toBe(1);
	expect(h.expired).toEqual(['/']);
});

test('FE-HTTP-07 동시 요청이 같은 401 갱신 실패를 기다렸으면 모두 원래 401 로 실패한다', async () => {
	const { api, expired } = createHarness(
		{
			'GET /users/me': [UNAUTHORIZED],
			'GET /user/profile': [UNAUTHORIZED],
			'POST /auth/refresh': [{ ...UNAUTHORIZED, delayMs: 20 }]
		},
		{ access: 'old', refresh: 'r1' }
	);
	const [a, b] = await Promise.all([
		caught(api.get('/users/me')),
		caught(api.get('/user/profile'))
	]);
	expect([a.code, b.code]).toEqual(['G015', 'G015']);
	expect(expired).toHaveLength(1);
});

test('FE-HTTP-20 변경 401은 사용자 조회로 확인하고 본문을 재전송하지 않는다', async () => {
	for (const status of [401, 503]) {
		const { api, fake, expired } = createHarness(
			{ 'POST /auth/password/change': [UNAUTHORIZED], 'GET /users/me': [{ status }] },
			{ access: 'a', refresh: 'r' }
		);
		const error = await caught(api.post('/auth/password/change', {}));
		expect(error.code).toBe(status === 401 ? 'SESSION_EXPIRED' : 'SESSION_CHECK_FAILED');
		expect(expired).toHaveLength(status === 401 ? 1 : 0);
		expect(fake.count('POST /auth/password/change')).toBe(1);
		expect(fake.count('POST /auth/refresh')).toBe(0);
	}
});

test('FE-HTTP-20 선제 갱신 실패와 사용자 재확인 도중 세대 변경을 처리한다', async () => {
	expect(DEFAULT_TIMEOUT_MS).toBe(15000);
	const change = 'POST /auth/password/change';
	const stale = createHarness(
		{ 'POST /auth/refresh': [UNAUTHORIZED] },
		{ access: 'a', refresh: 'r', expiresIn: 10 }
	);
	expect((await caught(stale.api.post('/auth/password/change', {}))).code).toBe('SESSION_EXPIRED');
	expect(stale.fake.count(change)).toBe(0);
	const offline = createHarness({ [change]: [UNAUTHORIZED] }, { access: 'a', refresh: 'r' });
	expect((await caught(offline.api.post('/auth/password/change', {}))).code).toBe(
		'SESSION_CHECK_FAILED'
	);
	expect(offline.expired).toHaveLength(0);
	const h = createHarness(
		{ [change]: [UNAUTHORIZED], 'GET /users/me': [{ ...UNAUTHORIZED, delayMs: 40 }] },
		{ access: 'a', refresh: 'r' }
	);
	const pending = caught(h.api.post('/auth/password/change', {}));
	setTimeout(
		() => h.tokens.set({ accessToken: 'new', refreshToken: 'new-refresh', expiresIn: 3600 }),
		10
	);
	expect((await pending).code).toBe('SESSION_CHANGED');
	expect(h.expired).toHaveLength(0);
	expect(h.fake.count(change)).toBe(1);
});
