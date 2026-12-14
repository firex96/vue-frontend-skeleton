import type { Refresher } from '../auth/refresher.ts';
import type { TokenStore } from '../auth/token-store.ts';
import { ApiError, SESSION_CHANGED } from './api-error.ts';
import { classifyPath } from './classify.ts';
import { buildHeaders } from './headers.ts';
import { DEFAULT_TIMEOUT_MS, failure, fetchText, parseSuccess } from './http.ts';

/** access 토큰 남은 시간이 이보다 적으면 요청 전에 먼저 갱신한다. */
export const PREEMPTIVE_REFRESH_MS = 30_000;

export type ApiClientDeps = {
	baseUrl: string;
	fetch: typeof fetch;
	tokens: TokenStore;
	refresher: Refresher;
	/** 세션이 끝났다 — 호출부가 세션을 정리하고 /login?redirect=<redirectTo> 로 보낸다. */
	onSessionExpired: (redirectTo: string) => void;
	now: () => number;
	currentPath: () => string;
	newTraceId: () => string;
	timeoutMs?: number;
};

export type ApiClient = {
	get<T>(path: string): Promise<T>;
	post<T>(path: string, body?: unknown): Promise<T>;
	put<T>(path: string, body: unknown): Promise<T>;
	del<T>(path: string): Promise<T>;
};

const SESSION_EXPIRED = () =>
	new ApiError({ status: 401, code: 'SESSION_EXPIRED', message: '로그인이 필요합니다' });
const INVALID_REQUEST = () =>
	new ApiError({ status: 0, code: 'INVALID_REQUEST', message: '요청을 만들지 못했습니다' });

function serialize(body: unknown): string | undefined {
	if (body === undefined) return undefined;
	try {
		return JSON.stringify(body);
	} catch {
		throw INVALID_REQUEST();
	}
}

export function createApiClient(deps: ApiClientDeps) {
	const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;
	// 세션 만료 알림은 세션 세대마다 한 번이다(동시 요청이 함께 실패해도 한 번).
	let expiredGeneration: number | null = null;

	function expire(generation: number): void {
		if (deps.tokens.generation() !== generation) return; // 이미 다른 세션이다
		if (expiredGeneration === generation) return;
		expiredGeneration = generation;
		deps.onSessionExpired(deps.currentPath());
	}

	/**
	 * 갱신 결과 — ok: 같은 세션으로 갱신됨, changed: 그사이 다른 세션이 됨(로그아웃·재로그인), expired: 갱신 실패로 세션 만료(알림 후).
	 * 만료 알림이 세션을 정리해 세대가 바뀌어도 expired 다(세대 비교보다 먼저 정한다).
	 * 같은 실패한 갱신을 함께 기다린 동시 요청도 모두 expired 다(그 세대의 만료 알림은 이미 나갔다).
	 */
	async function refreshed(generation: number): Promise<'ok' | 'changed' | 'expired'> {
		try {
			await deps.refresher.refresh();
			return deps.tokens.generation() === generation ? 'ok' : 'changed';
		} catch {
			if (expiredGeneration === generation) return 'expired';
			if (deps.tokens.generation() !== generation) return 'changed';
			expire(generation);
			return 'expired';
		}
	}

	async function send(method: string, path: string, body: unknown, accessToken: string | null) {
		const payload = serialize(body);
		const hasBody = payload !== undefined;
		return fetchText(
			deps.fetch,
			`${deps.baseUrl}${path}`,
			{
				method,
				headers: buildHeaders({
					accessToken,
					hasBody,
					kind: classifyPath(path),
					traceId: deps.newTraceId()
				}),
				body: payload
			},
			timeoutMs
		);
	}

	async function request(method: string, path: string, body?: unknown) {
		const kind = classifyPath(path);
		const generation = deps.tokens.generation();

		if (kind === 'protected' || kind === 'password-change') {
			const expiresAt = deps.tokens.getAccessExpiresAt();
			const expiringSoon = expiresAt !== null && expiresAt - deps.now() <= PREEMPTIVE_REFRESH_MS;
			// 선제 갱신이 실패하면 원 요청을 보내지 않는다. 그사이 세션이 바뀌었으면 만료가 아니라 이전 세션의 요청이다.
			if (expiringSoon && deps.tokens.getRefresh()) {
				const result = await refreshed(generation);
				if (result === 'changed') throw SESSION_CHANGED();
				if (result === 'expired') throw SESSION_EXPIRED();
			}
		}

		// 보내기 직전에도 세대를 본다 — 선제 갱신을 기다리는 사이 재로그인했으면 이전 요청을 새 사용자의 토큰으로 보내지 않는다.
		if (kind !== 'public-auth' && deps.tokens.generation() !== generation) throw SESSION_CHANGED();
		const usedToken = deps.tokens.getAccess();
		let { response, text } = await send(method, path, body, usedToken);

		if (response.status === 401 && kind === 'password-change') {
			if (deps.tokens.generation() !== generation) throw SESSION_CHANGED();
			// 두 원인이 같은 401 G015를 돌려준다. 변경 본문은 다시 보내지 않는다.
			const check = await send('GET', '/users/me', undefined, usedToken).catch(() => null);
			if (deps.tokens.generation() !== generation) throw SESSION_CHANGED();
			if (check?.response.status === 401) {
				expire(generation);
				throw SESSION_EXPIRED();
			}
			if (check?.response.status !== 200)
				throw new ApiError({
					status: 0,
					code: 'SESSION_CHECK_FAILED',
					message: '로그인 상태를 확인할 수 없습니다. 다시 시도해 주세요.'
				});
		}
		if (response.status === 401 && kind === 'protected') {
			if (deps.tokens.generation() !== generation) throw SESSION_CHANGED();
			// 다른 요청이 이미 갱신했으면 다시 갱신하지 않고 새 토큰으로 재시도한다.
			const alreadyRefreshed =
				deps.tokens.getAccess() !== null && deps.tokens.getAccess() !== usedToken;
			if (!alreadyRefreshed) {
				const result = await refreshed(generation);
				if (result === 'changed') throw SESSION_CHANGED();
				if (result === 'expired') throw failure(response, text);
			}
			if (deps.tokens.generation() !== generation) throw SESSION_CHANGED();
			({ response, text } = await send(method, path, body, deps.tokens.getAccess()));
			if (response.status === 401) {
				expire(generation);
				throw failure(response, text);
			}
		}

		// 요청 중 세션이 바뀌었으면 이전 세션의 결과는 버린다(성공·실패 모두).
		if (kind !== 'public-auth' && deps.tokens.generation() !== generation) throw SESSION_CHANGED();
		if (!response.ok) throw failure(response, text);
		return { status: response.status, data: parseSuccess<unknown>(response.status, text) };
	}

	const bodyOnly = async <T>(method: string, path: string, body?: unknown): Promise<T> =>
		(await request(method, path, body)).data as T;
	const api: ApiClient & {
		postResponse: (path: string, body: unknown) => Promise<{ status: number; data: unknown }>;
	} = {
		get: (path) => bodyOnly('GET', path),
		post: (path, body) => bodyOnly('POST', path, body),
		postResponse: (path, body) => request('POST', path, body),
		put: (path, body) => bodyOnly('PUT', path, body),
		del: (path) => bodyOnly('DELETE', path)
	};
	return api;
}
