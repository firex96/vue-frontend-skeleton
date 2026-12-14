import { expect, test } from 'vitest';
import { routeUrl } from '../../app/core/route-url.ts';

// Vue 레포 전용 — 라우터 경로를 주소 조각으로 나누는 헬퍼(계약 케이스 목록에 넣지 않는다).

const ORIGIN = 'https://app.test';

test('routeUrl 은 경로·쿼리를 나누고 해시는 버린다', () => {
	expect(routeUrl('/products/1?tab=a#x', ORIGIN)).toEqual({
		pathname: '/products/1',
		search: '?tab=a',
		origin: ORIGIN
	});
	expect(routeUrl('/login', ORIGIN)).toEqual({ pathname: '/login', search: '', origin: ORIGIN });
});

test('routeUrl 은 // 로 시작하는 경로를 외부 호스트로 읽지 않고 예외도 내지 않는다', () => {
	expect(routeUrl('//evil.com/login', ORIGIN)).toEqual({
		pathname: '//evil.com/login',
		search: '',
		origin: ORIGIN
	});
	expect(routeUrl('//:', ORIGIN)).toEqual({ pathname: '//:', search: '', origin: ORIGIN });
});
