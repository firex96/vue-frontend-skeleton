import '../../../app/assets/css/main.css';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import { render } from 'vitest-browser-vue';
import type { Component } from 'vue';
import { ApiError, apiErrorFrom } from '../../../app/api/api-error.ts';
import type { ApiClient } from '../../../app/api/client.ts';
import { APP_CONTEXT, type AppContext } from '../../../app/core/context.ts';
import { SessionState } from '../../../app/auth/session.ts';
import type { UserInfo } from '../../../app/auth/user-info.ts';

type Reply = { status: number; body?: unknown; delayMs?: number };

export const USER: UserInfo = {
	id: 1,
	loginId: 'e2e_test_user',
	email: 'e2e_test_user@test.com',
	name: 'E2E 테스트 사용자',
	nickname: null,
	phone: null,
	profileImage: null,
	groups: ['USER']
};

/** public-api 실제 응답 형식을 따르는 가짜 API 클라이언트. 경로별 응답을 순서대로 쓰고 마지막 응답을 반복한다. */
export function createFakeApi(routes: Record<string, Reply[]>) {
	const calls: { method: string; path: string; body: unknown }[] = [];
	const queues = new Map(Object.entries(routes).map(([key, replies]) => [key, [...replies]]));
	const request = async (method: string, path: string, body?: unknown) => {
		calls.push({ method, path, body });
		const queue = queues.get(`${method} ${path}`);
		const next = queue && queue.length > 1 ? queue.shift() : queue?.[0];
		if (!next) throw new ApiError({ status: 404, code: 'G009', message: '찾을 수 없습니다' });
		if (next.delayMs) await new Promise((resolve) => setTimeout(resolve, next.delayMs));
		if (next.status >= 400) {
			throw apiErrorFrom(next.status, next.body === undefined ? '' : JSON.stringify(next.body));
		}
		return next.body;
	};
	const api: ApiClient = {
		get: (path) => request('GET', path) as never,
		post: (path, body) => request('POST', path, body) as never,
		put: (path, body) => request('PUT', path, body) as never,
		del: (path) => request('DELETE', path) as never
	};
	return {
		api,
		calls,
		count: (key: string) => calls.filter((c) => `${c.method} ${c.path}` === key).length
	};
}

export function createTestContext(
	api: ApiClient,
	options: { user?: UserInfo | null } = {}
): {
	context: AppContext;
	session: SessionState;
	navigations: string[];
	endSessions: { count: number };
} {
	const session = new SessionState();
	if (options.user !== null) session.signIn(options.user ?? USER);
	const navigations: string[] = [];
	const endSessions = { count: 0 };
	const context: AppContext = {
		api,
		session,
		signIn: async (credentials) => {
			await api.post('/auth/login', credentials);
			session.signIn(await api.get<UserInfo>('/users/me'));
		},
		logout: () => Promise.resolve(),
		endSession: () => {
			endSessions.count += 1;
			session.signOut();
		},
		navigate: (to) => {
			navigations.push(to);
			return Promise.resolve();
		}
	};
	return { context, session, navigations, endSessions };
}

export function newQueryClient(): QueryClient {
	return new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
}

/** 화면 하나를 가짜 앱 컨텍스트와 테스트마다 새 QueryClient 안에서 렌더한다. */
export async function renderScreen(
	screen: Component,
	options: { context: AppContext; props?: Record<string, unknown>; queryClient?: QueryClient }
) {
	const queryClient = options.queryClient ?? newQueryClient();
	const result = await render(screen, {
		props: options.props ?? {},
		global: {
			plugins: [[VueQueryPlugin, { queryClient }]],
			provide: { [APP_CONTEXT as symbol]: options.context }
		}
	});
	return { ...result, queryClient };
}
