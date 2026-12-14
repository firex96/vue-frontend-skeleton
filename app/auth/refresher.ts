import { z } from 'zod';
import { ApiError, INVALID_RESPONSE, SESSION_CHANGED } from '../api/api-error.ts';
import { DEFAULT_TIMEOUT_MS, failure, fetchText, parseSuccess } from '../api/http.ts';
import { sharePerGeneration } from './per-generation.ts';
import type { TokenStore } from './token-store.ts';

export interface Refresher {
	/** access 토큰을 갱신한다. 진행 중이면 같은 Promise 를 돌려준다(동시 401 은 갱신 하나를 공유). 실패하면 reject. */
	refresh(): Promise<void>;
}

type RefreshDeps = {
	baseUrl: string;
	fetch: typeof fetch;
	tokens: TokenStore;
	newTraceId: () => string;
	timeoutMs?: number;
};

/** POST /auth/refresh 응답(AccessTokenResponseModel) — 필수 필드를 런타임에 확인한다. */
export const accessTokenResponse = z.object({
	accessToken: z.string().min(1),
	expiresIn: z.number().positive()
});

export function createRefresher(deps: RefreshDeps): Refresher {
	async function run(): Promise<void> {
		const generation = deps.tokens.generation();
		const refreshToken = deps.tokens.getRefresh();
		if (!refreshToken) {
			throw new ApiError({ status: 401, code: 'NO_REFRESH_TOKEN', message: '로그인이 필요합니다' });
		}
		const { response, text } = await fetchText(
			deps.fetch,
			`${deps.baseUrl}/auth/refresh`,
			{
				method: 'POST',
				headers: {
					Accept: 'application/json',
					'Content-Type': 'application/json',
					'X-Trace-Id': deps.newTraceId()
				},
				body: JSON.stringify({ refreshToken })
			},
			deps.timeoutMs ?? DEFAULT_TIMEOUT_MS
		);
		if (!response.ok) throw failure(response, text);
		const parsed = accessTokenResponse.safeParse(parseSuccess<unknown>(response.status, text));
		if (!parsed.success) throw INVALID_RESPONSE(response.status);
		// 갱신하는 사이 로그아웃·재로그인이 있었으면 이전 세션의 결과를 버린다.
		if (deps.tokens.generation() !== generation) {
			throw SESSION_CHANGED();
		}
		deps.tokens.set({ accessToken: parsed.data.accessToken, expiresIn: parsed.data.expiresIn });
	}

	// 진행 중인 갱신은 세션 세대별로 공유한다 — 동시 401 은 갱신 하나를 기다리고, 이전 세션의 갱신은 새 세션이 넘겨받지 않는다.
	return { refresh: sharePerGeneration(() => deps.tokens.generation(), run) };
}
