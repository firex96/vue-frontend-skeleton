/**
 * API 분류 — Bearer 와 401 자동 갱신 여부를 정한다.
 * public-auth: Bearer 없음, 갱신 안 함
 * logout · password-change: Bearer 있음, 401 을 그대로 throw(비밀번호 변경의 401은 사용자 조회로 세션을 확인한다)
 * protected: Bearer 있음, 선제 갱신·401 자동 갱신
 */
export type ApiKind = 'public-auth' | 'logout' | 'password-change' | 'protected';

const PUBLIC_AUTH = new Set(['/auth/login', '/auth/login/mfa', '/auth/refresh', '/auth/signup']);

export function classifyPath(path: string): ApiKind {
	const pathname = path.split(/[?#]/)[0] ?? path;
	if (PUBLIC_AUTH.has(pathname)) return 'public-auth';
	if (pathname === '/auth/logout') return 'logout';
	if (pathname === '/auth/password/change') return 'password-change';
	return 'protected';
}
