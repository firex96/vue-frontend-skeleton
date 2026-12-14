import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { decideRoute, destinationFor } from '../../app/auth/decide-route.ts';
import { routeTable, matchRoute, type RouteRule } from '../../app/auth/routes.ts';
import { positiveId } from '../../app/core/params.ts';

const rule = (over: Partial<RouteRule>): RouteRule => ({
	pattern: '/x',
	public: false,
	guestOnly: false,
	requiredGroups: [],
	...over
});
const guest = { authenticated: false, groups: [] };
const user = { authenticated: true, groups: ['USER'] };
const admin = { authenticated: true, groups: ['ADMIN'] };

test('FE-GUARD-01 라우트 판정 표', () => {
	expect(decideRoute(guest, rule({ public: true }))).toBe('allow'); // (1)
	expect(decideRoute(user, rule({ guestOnly: true }))).toBe('home'); // (2)
	expect(decideRoute(guest, rule({ guestOnly: true }))).toBe('allow'); // (3)
	expect(decideRoute(guest, rule({}))).toBe('login'); // (4)
	expect(decideRoute(user, rule({}))).toBe('allow'); // (5)
	expect(decideRoute(admin, rule({ requiredGroups: ['ADMIN'] }))).toBe('allow'); // (6)
	expect(decideRoute(user, rule({ requiredGroups: ['ADMIN'] }))).toBe('forbidden'); // (7)
});

test('FE-GUARD-01 라우트 표와 목적지', () => {
	expect(matchRoute('/login').guestOnly).toBe(true);
	expect(matchRoute('/products/12').pattern).toBe('/products/[id]');
	expect(matchRoute('/examples/admin').requiredGroups).toEqual(['ADMIN']);
	// 대소문자만 다른 경로도 같은 규칙이다(라우터가 대소문자를 구분하지 않을 때 보호가 빠지지 않는다).
	expect(matchRoute('/PROFILE').pattern).toBe('/profile');
	expect(matchRoute('/Examples/ADMIN').requiredGroups).toEqual(['ADMIN']);
	expect(decideRoute(user, matchRoute('/no/such/page'))).toBe('forbidden');
	expect(matchRoute('/').pattern).toBe('/');
	expect(matchRoute('//').public).toBe(false);
	expect(destinationFor('allow', '/a')).toBeNull();
	expect(destinationFor('login', '/products/1?tab=a')).toBe(
		'/login?redirect=%2Fproducts%2F1%3Ftab%3Da'
	);
	expect(destinationFor('home', '/login')).toBe('/');
	expect(destinationFor('forbidden', '/examples/admin')).toBe('/forbidden');
});

test('FE-NAV-02 경로 식별자는 양의 10진 정수이고 안전한 정수 범위 안일 때만 쓴다', () => {
	expect(positiveId('12')).toBe(12);
	expect(positiveId(' 7 ')).toBe(7);
	for (const bad of ['0', '-1', '1.5', '1e2', '0x10', '012', '', 'abc', '99999999999999999999']) {
		expect(positiveId(bad)).toBeNull();
	}
});

test('FE-GUARD-10 모든 페이지에 접근 규칙이 있다', () => {
	const paths = readdirSync('app/pages', { recursive: true, encoding: 'utf8' })
		.filter((path) => path.endsWith('.vue'))
		.map(
			(path) =>
				'/' +
				path
					.replace(/\([^/]+\)\//g, '')
					.replace(/(index)?\.vue$|\+page\.svelte$/, '')
					.replace(/\/$/, '')
		);
	expect(paths.sort()).toEqual(routeTable.map((r) => r.pattern).sort());
});
