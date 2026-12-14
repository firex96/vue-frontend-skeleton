import type { Refresher } from './refresher.ts';
import type { TokenStore } from './token-store.ts';
import type { UserInfo } from './user-info.ts';

export type RestoreResult = { authenticated: boolean; user: UserInfo | null };

/**
 * 세션 복원 — access 토큰이 있으면 그대로, 없고 refresh 토큰만 있으면 갱신한 뒤 /users/me 로 사용자를 채운다.
 * 갱신·조회가 실패하면 토큰을 지우고 미인증이다.
 */
export async function restoreSession(deps: {
	tokens: TokenStore;
	refresher: Refresher;
	fetchMe: () => Promise<UserInfo>;
}): Promise<RestoreResult> {
	const SIGNED_OUT: RestoreResult = { authenticated: false, user: null };
	if (!deps.tokens.getAccess() && !deps.tokens.getRefresh()) return SIGNED_OUT;
	const generation = deps.tokens.generation();
	try {
		if (!deps.tokens.getAccess()) await deps.refresher.refresh();
		const user = await deps.fetchMe();
		// 복원하는 사이 다른 로그인·로그아웃이 있었으면 이 결과는 쓰지 않는다.
		return deps.tokens.generation() === generation ? { authenticated: true, user } : SIGNED_OUT;
	} catch {
		// 지금 세션의 복원이 실패했을 때만 토큰을 지운다 — 그 사이 새로 로그인했으면 새 토큰을 건드리지 않는다.
		if (deps.tokens.generation() === generation) deps.tokens.clear();
		return SIGNED_OUT;
	}
}
