import { z } from 'zod';
import { ApiError, INVALID_RESPONSE, SESSION_CHANGED } from '../api/api-error.ts';
import { accessTokenResponse } from './refresher.ts';
import type { TokenStore } from './token-store.ts';
import type { UserInfo } from './user-info.ts';

/** POST /auth/login 응답(TokenResponseModel) — 갱신 응답에 refresh 토큰이 더해진 형태다. */
const loginTokenResponse = accessTokenResponse.extend({
	tokenType: z.literal('Bearer'),
	refreshToken: accessTokenResponse.shape.accessToken
});

const challengeSchema = z.object({
	mfaToken: z.string().min(1),
	expiresIn: z.number().int().positive(),
	methods: z.array(z.enum(['totp', 'recovery'])).min(1)
});
export type Challenge = z.infer<typeof challengeSchema> & { deadline: number; generation: number };
export type LoginInput =
	| { loginId: string; password: string }
	| { challenge: Challenge; method: Challenge['methods'][number]; code: string };
export type LoginResult = Challenge | void;
export const expiredChallenge = () =>
	new ApiError({
		status: 401,
		code: 'MFA002',
		message: '인증 시간이 지났습니다. 다시 로그인해 주세요.'
	});

/** 응답 대기 중 세션이 바뀌거나 코드 입력이 취소되면 저장하지 않는다. */
export async function signIn(deps: {
	tokens: Pick<TokenStore, 'set' | 'generation'>;
	login: () => Promise<{ status: number; data: unknown }>;
	challenge?: Challenge;
	signal?: AbortSignal;
	fetchMe: () => Promise<UserInfo>;
	onSignedIn: (user: UserInfo) => void;
	endSession: () => void;
}): Promise<LoginResult> {
	const requested = deps.tokens.generation();
	const valid = () => !deps.signal?.aborted && deps.tokens.generation() === requested;
	if (!valid() || (deps.challenge && deps.challenge.generation !== requested))
		throw SESSION_CHANGED();
	if (deps.challenge && Date.now() >= deps.challenge.deadline) throw expiredChallenge();
	const { status, data } = await deps.login();
	if (!valid()) throw SESSION_CHANGED();
	if (deps.challenge && Date.now() >= deps.challenge.deadline) throw expiredChallenge();
	if (status === 202 && !deps.challenge) {
		const challenge = challengeSchema.safeParse(data);
		if (!challenge.success) throw INVALID_RESPONSE(status);
		return {
			...challenge.data,
			deadline: Date.now() + challenge.data.expiresIn * 1000,
			generation: requested
		};
	}
	const parsed = loginTokenResponse.safeParse(data);
	if (status !== 200 || !parsed.success) throw INVALID_RESPONSE(status);
	try {
		deps.tokens.set(parsed.data);
	} catch {
		deps.endSession();
		throw new ApiError({ status: 0, code: 'STORAGE', message: '세션을 저장할 수 없습니다' });
	}
	const generation = deps.tokens.generation();
	try {
		const user = await deps.fetchMe();
		if (deps.signal?.aborted || deps.tokens.generation() !== generation) throw SESSION_CHANGED();
		deps.onSignedIn(user);
	} catch (error) {
		if (deps.tokens.generation() === generation) deps.endSession();
		if (deps.challenge) throw SESSION_CHANGED();
		throw error;
	}
}
