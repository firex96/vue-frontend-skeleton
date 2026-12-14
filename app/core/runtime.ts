import type { QueryClient } from '@tanstack/vue-query';
import { createApiClient } from '../api/client.ts';
import { loginPathFor } from '../auth/guard.ts';
import { logout } from '../auth/logout.ts';
import { sharePerGeneration } from '../auth/per-generation.ts';
import { createRefresher } from '../auth/refresher.ts';
import { restoreSession } from '../auth/restore.ts';
import { clearSession, sessionResets } from '../auth/session-reset.ts';
import { session } from '../auth/session.ts';
import { signIn } from '../auth/sign-in.ts';
import { createTokenStore } from '../auth/token-store.ts';
import type { UserInfo } from '../auth/user-info.ts';
import { queryKeys } from '../query/keys.ts';
import { createAppQueryClient } from '../query/query-client.ts';
import type { AppContext } from './context.ts';

/**
 * 앱이 한 번 조립하는 의존성. 화면이 쓰는 동작(signIn·logout·endSession)의 계약은 AppContext(core/context.ts)에 있다.
 * endSession 은 던지지 않는다 — 리셋 함수의 실패는 콘솔에 남기고, 호출한 쪽의 이동을 막지 않는다.
 */
export type AppRuntime = Pick<
	AppContext,
	'api' | 'signIn' | 'logout' | 'endSession' | 'navigate'
> & {
	queryClient: QueryClient;
	/** 세션 복원(앱 생애 1회). */
	restore: () => Promise<void>;
};

/** 현재 주소의 경로와 쿼리. */
export function currentPathWithSearch(): string {
	return window.location.pathname + window.location.search;
}

/** CSR 전용이라 브라우저에서 한 번 만든다(plugins/app-runtime.ts). 이동은 라우터를 받아 쓴다. */
export function createRuntime(deps: {
	baseUrl: string;
	navigate: AppContext['navigate'];
}): AppRuntime {
	const { baseUrl, navigate } = deps;
	const tokens = createTokenStore({ storage: window.sessionStorage, now: Date.now });
	const newTraceId = () => crypto.randomUUID();
	const refresher = createRefresher({
		baseUrl,
		fetch: (...args) => fetch(...args),
		tokens,
		newTraceId
	});
	const queryClient = createAppQueryClient();

	// 세션 상태(session)는 리셋 레지스트리에 등록돼 있어 clearSession 이 함께 비운다.
	const endSession = () => {
		try {
			clearSession({ tokens, registry: sessionResets, queryClient });
		} catch (error) {
			console.error('세션 정리 중 실패가 있었다', error);
		}
	};

	const api = createApiClient({
		baseUrl,
		fetch: (...args) => fetch(...args),
		tokens,
		refresher,
		onSessionExpired: (redirectTo) => {
			endSession();
			void navigate(loginPathFor(redirectTo, window.location.origin), { replace: true });
		},
		now: Date.now,
		currentPath: currentPathWithSearch,
		newTraceId
	});

	const fetchMe = () => api.get<UserInfo>('/users/me');
	// 복원·로그인에서 받은 사용자를 me 쿼리 캐시에 넣는다 — 상단 바(useMe)가 같은 요청을 다시 보내지 않는다.
	const seedMe = (user: UserInfo) => queryClient.setQueryData(queryKeys.user.me(), user);

	const restore = () =>
		session.restoreOnce(() =>
			restoreSession({ tokens, refresher, fetchMe }).then((result) => {
				if (result.user) seedMe(result.user);
				return result;
			})
		);

	const completeSignIn: AppContext['signIn'] = (credentials, signal) =>
		signIn({
			signal,
			challenge: 'challenge' in credentials ? credentials.challenge : undefined,
			tokens,
			login: () =>
				'challenge' in credentials
					? api.postResponse('/auth/login/mfa', {
							mfaToken: credentials.challenge.mfaToken,
							method: credentials.method,
							code: credentials.code
						})
					: api.postResponse('/auth/login', credentials),
			fetchMe,
			onSignedIn: (user) => {
				session.signIn(user);
				seedMe(user);
			},
			endSession
		});

	// 진행 중인 로그아웃은 세션 세대별로 공유한다 — 연타는 하나로 합치고, 이전 세션의 늦은 로그아웃이 새 세션의 로그아웃을 삼키지 않는다.
	const signOut = sharePerGeneration(
		() => tokens.generation(),
		() =>
			logout({
				api,
				generation: () => tokens.generation(),
				clearSession: endSession,
				navigate: (to) => void navigate(to, { replace: true })
			})
	);

	return {
		api,
		queryClient,
		endSession,
		signIn: completeSignIn,
		logout: signOut,
		navigate,
		restore
	};
}
