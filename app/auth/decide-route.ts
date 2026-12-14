import type { RouteRule } from './routes.ts';

export type RouteDecision = 'allow' | 'login' | 'forbidden' | 'home';

export type SessionSnapshot = { authenticated: boolean; groups: string[] };

/** 라우트 판정 — 순수 함수. 위에서부터 처음 맞는 조건이 결과다. */
export function decideRoute(session: SessionSnapshot, rule: RouteRule): RouteDecision {
	if (rule.pattern === '*') return 'forbidden';
	if (rule.public) return 'allow';
	if (rule.guestOnly) return session.authenticated ? 'home' : 'allow';
	if (!session.authenticated) return 'login';
	if (rule.requiredGroups.length === 0) return 'allow';
	return rule.requiredGroups.some((group) => session.groups.includes(group))
		? 'allow'
		: 'forbidden';
}

/** 판정 → 실제 이동할 목적지. allow 면 null. 가드와 SessionGate 가 같이 쓴다. */
export function destinationFor(decision: RouteDecision, pathWithSearch: string): string | null {
	switch (decision) {
		case 'allow':
			return null;
		case 'login':
			return `/login?redirect=${encodeURIComponent(pathWithSearch)}`;
		case 'home':
			return '/';
		case 'forbidden':
			return '/forbidden';
	}
}
