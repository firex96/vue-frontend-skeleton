import type { ApiClient } from '../api/client.ts';

/**
 * 로그아웃 — POST /auth/logout 을 부르고, 성공·실패(401 포함)와 상관없이 세션을 정리한 뒤 /login 으로 간다.
 * /auth/logout 의 401 은 자동 갱신하지 않는다(클라이언트 분류 logout).
 * 응답을 기다리는 사이 세션 세대가 바뀌었으면(만료 정리·재로그인) 아무것도 하지 않는다 — 새 세션을 지우지 않는다.
 */
export async function logout(deps: {
	api: Pick<ApiClient, 'post'>;
	generation: () => number;
	clearSession: () => void;
	navigate: (to: string) => void;
}): Promise<void> {
	const generation = deps.generation();
	try {
		await deps.api.post<void>('/auth/logout');
	} catch {
		// 서버 세션이 이미 끝났어도 클라이언트 세션은 정리한다.
	}
	if (deps.generation() !== generation) return;
	try {
		deps.clearSession();
	} finally {
		// 정리 중 실패가 있어도 로그인 화면으로는 간다.
		deps.navigate('/login');
	}
}
