import { createApiClient, type ApiClient } from '../../../app/api/client.ts';
import { createRefresher } from '../../../app/auth/refresher.ts';
import { createTokenStore, type TokenStore } from '../../../app/auth/token-store.ts';

export const BASE_URL = 'https://api.test';

export type Call = { method: string; path: string; headers: Record<string, string>; body: unknown };
/** delayMs: 응답 지연, hang: 응답하지 않고 요청 신호(타임아웃)로만 끝난다. */
type ReplyValue = { status: number; body?: unknown; delayMs?: number; hang?: boolean };
type Reply = ReplyValue | ((call: Call) => ReplyValue);

/** 경로별로 응답 목록을 순서대로 돌려주는 가짜 fetch. 호출 기록을 남긴다. */
export function createFakeFetch(routes: Record<string, Reply[]>) {
	const calls: Call[] = [];
	const queues = new Map(Object.entries(routes).map(([key, replies]) => [key, [...replies]]));
	const fakeFetch = ((input: RequestInfo | URL, init?: RequestInit) => {
		const url = new URL(input instanceof Request ? input.url : input.toString());
		const method = init?.method ?? 'GET';
		const call: Call = {
			method,
			path: url.pathname,
			headers: (init?.headers ?? {}) as Record<string, string>,
			body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
		};
		calls.push(call);
		const queue = queues.get(`${method} ${url.pathname}`);
		const next = queue && queue.length > 1 ? queue.shift() : queue?.[0];
		if (!next)
			return Promise.reject(new TypeError(`응답이 정의되지 않은 요청: ${method} ${url.pathname}`));
		const reply = typeof next === 'function' ? next(call) : next;
		const text =
			reply.body === undefined
				? ''
				: typeof reply.body === 'string'
					? reply.body
					: JSON.stringify(reply.body);
		const respond = () =>
			new Response(reply.status === 204 ? null : text, { status: reply.status });
		const signal = init?.signal;
		return new Promise<Response>((resolve, reject) => {
			signal?.addEventListener('abort', () => reject(signal.reason as Error), { once: true });
			if (reply.hang) return;
			setTimeout(() => resolve(respond()), reply.delayMs ?? 0);
		});
	}) as typeof fetch;
	return {
		fetch: fakeFetch,
		calls,
		count: (key: string) => calls.filter((c) => `${c.method} ${c.path}` === key).length
	};
}

export function memoryStorage(initial: Record<string, string> = {}) {
	const map = new Map(Object.entries(initial));
	return {
		getItem: (key: string) => map.get(key) ?? null,
		setItem: (key: string, value: string) => void map.set(key, value),
		removeItem: (key: string) => void map.delete(key),
		dump: () => Object.fromEntries(map)
	};
}

export type Harness = {
	api: ApiClient;
	tokens: TokenStore;
	expired: string[];
	clock: { now: number };
	fake: ReturnType<typeof createFakeFetch>;
};

/** 실제 클라이언트·갱신기·토큰 저장소를 가짜 fetch 위에 조립한다. */
export function createHarness(
	routes: Record<string, Reply[]>,
	opts: {
		access?: string;
		refresh?: string;
		expiresIn?: number;
		path?: string;
		timeoutMs?: number;
	} = {}
): Harness {
	const fake = createFakeFetch(routes);
	const clock = { now: 1_000_000 };
	const storage = memoryStorage();
	const tokens = createTokenStore({ storage, now: () => clock.now });
	if (opts.access)
		tokens.set({
			accessToken: opts.access,
			refreshToken: opts.refresh,
			expiresIn: opts.expiresIn ?? 3600
		});
	else if (opts.refresh) storage.setItem('skeleton.refresh-token', opts.refresh);
	let trace = 0;
	const newTraceId = () => `trace-${++trace}`;
	const refresher = createRefresher({
		baseUrl: BASE_URL,
		fetch: fake.fetch,
		tokens,
		newTraceId,
		timeoutMs: opts.timeoutMs
	});
	const expired: string[] = [];
	const api = createApiClient({
		baseUrl: BASE_URL,
		fetch: fake.fetch,
		tokens,
		refresher,
		// 런타임과 같이 만료 알림이 세션을 정리한다(토큰 삭제 → 세대가 바뀐다).
		onSessionExpired: (to) => {
			expired.push(to);
			tokens.clear();
		},
		now: () => clock.now,
		currentPath: () => opts.path ?? '/products/1',
		newTraceId,
		timeoutMs: opts.timeoutMs
	});
	return { api, tokens, expired, clock, fake };
}
