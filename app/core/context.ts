import type { LoginInput, LoginResult } from '../auth/sign-in.ts';
import { inject, provide, type InjectionKey } from 'vue';
import type { ApiClient } from '../api/client.ts';
import type { SessionState } from '../auth/session.ts';

/** 화면이 쓰는 의존성. 앱은 runtime 을, 컴포넌트 테스트는 가짜를 넣는다. */
export type AppContext = {
	api: ApiClient;
	session: SessionState;
	/** 로그인(POST /auth/login) — 응답을 검증해 토큰을 보관하고 사용자 정보를 채운다. 그사이 세션이 바뀌면 SESSION_CHANGED. */
	signIn: (credentials: LoginInput, signal?: AbortSignal) => Promise<LoginResult>;
	/** 로그아웃(서버 호출 포함). 중복 호출은 하나로 합쳐진다. 거부하지 않는다. */
	logout: () => Promise<void>;
	/** 세션만 정리한다(비밀번호 변경 성공 등 서버가 세션을 이미 끝낸 경우). 던지지 않는다. */
	endSession: () => void;
	navigate: (to: string, options?: { replace?: boolean }) => Promise<void>;
};

export const APP_CONTEXT: InjectionKey<AppContext> = Symbol('app-context');

export function provideAppContext(context: AppContext): AppContext {
	provide(APP_CONTEXT, context);
	return context;
}

export function useAppContext(): AppContext {
	const context = inject(APP_CONTEXT, null);
	if (!context) throw new Error('AppContext 가 없다 — app.vue 가 provideAppContext 를 불러야 한다');
	return context;
}
