/** 라우트 접근 규칙의 단일 출처. 가드와 왼쪽 메뉴가 이 표를 읽는다. */
export type RouteRule = {
	pattern: string;
	public: boolean;
	guestOnly: boolean;
	requiredGroups: string[];
	menu?: { label: string; order: number };
};

const ROUTE = (rule: Partial<RouteRule> & { pattern: string }): RouteRule => ({
	public: false,
	guestOnly: false,
	requiredGroups: [],
	...rule
});

export const routeTable: RouteRule[] = [
	ROUTE({ pattern: '/login', guestOnly: true }),
	ROUTE({ pattern: '/', menu: { label: '내 정보', order: 1 } }),
	ROUTE({ pattern: '/products/[id]' }),
	ROUTE({ pattern: '/profile', menu: { label: '프로필', order: 2 } }),
	ROUTE({ pattern: '/password', menu: { label: '비밀번호 변경', order: 3 } }),
	ROUTE({ pattern: '/sessions', menu: { label: '내 세션', order: 4 } }),
	ROUTE({ pattern: '/examples/nested-modal', menu: { label: '중첩 모달 예시', order: 5 } }),
	ROUTE({
		pattern: '/examples/admin',
		requiredGroups: ['ADMIN'],
		menu: { label: '관리자 예시', order: 6 }
	}),
	ROUTE({ pattern: '/forbidden' })
];

/** 등록 누락은 기본 거부한다. 실제 404는 프레임워크가 처리한다. */
export const NOT_FOUND_RULE: RouteRule = ROUTE({ pattern: '*' });

function toRegExp(pattern: string): RegExp {
	const body = pattern
		.split('/')
		.map((segment) =>
			/^\[[^\]]+\]$/.test(segment) ? '[^/]+' : segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
		)
		.join('/');
	// 대소문자를 구분하지 않는다 — 라우터(Vue Router 기본값)가 구분하지 않아도 보호 경로가 표 밖으로 빠지지 않는다.
	return pattern === '/' ? /^\/$/ : new RegExp(`^${body}/?$`, 'i');
}

const COMPILED = routeTable.map((rule) => ({ rule, regexp: toRegExp(rule.pattern) }));

export function matchRoute(pathname: string): RouteRule {
	return COMPILED.find(({ regexp }) => regexp.test(pathname))?.rule ?? NOT_FOUND_RULE;
}
