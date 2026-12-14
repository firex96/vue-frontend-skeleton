import { decideRoute, destinationFor, type SessionSnapshot } from './decide-route.ts';
import { sanitizeRedirect } from './redirect.ts';
import { matchRoute } from './routes.ts';

/**
 * 현재 URL 에서 이동해야 할 목적지. 허용이면 null.
 * 인증 상태로 로그인 화면에 있으면(home) 복귀 경로(redirect 파라미터, 검증 후) 또는 '/' 로 간다.
 * 라우트 가드(Svelte `+layout.ts` · Vue `middleware/auth.global.ts`)와 SessionGate 가 같이 쓴다.
 */
export function guardDestination(
	session: SessionSnapshot,
	url: { pathname: string; search: string; origin: string }
): string | null {
	const decision = decideRoute(session, matchRoute(url.pathname));
	if (decision === 'home') return returnPathFrom(url);
	return destinationFor(decision, url.pathname + url.search);
}

function isGuestOnly(path: string, origin: string): boolean {
	return matchRoute(new URL(path, origin).pathname).guestOnly;
}

/**
 * 로그인 뒤 돌아갈 경로 — 검증한 redirect 값. 로그인 화면 같은 게스트 전용 경로면 '/' 다(되돌아가면 다시 '/' 로 튕긴다).
 */
export function returnPath(raw: string | null | undefined, origin: string): string {
	const path = sanitizeRedirect(raw, origin);
	return isGuestOnly(path, origin) ? '/' : path;
}

/** 현재 URL 의 redirect 파라미터로 정한 복귀 경로. */
export function returnPathFrom(url: { search: string; origin: string }): string {
	return returnPath(new URLSearchParams(url.search).get('redirect'), url.origin);
}

/** 세션이 끝났을 때 갈 로그인 경로 — 현재 경로를 복귀 경로로 담는다(로그인 화면 같은 게스트 전용 경로는 담지 않는다). */
export function loginPathFor(pathWithSearch: string, origin: string): string {
	if (isGuestOnly(pathWithSearch, origin)) return '/login';
	return destinationFor('login', pathWithSearch) ?? '/login';
}
