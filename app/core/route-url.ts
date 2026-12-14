/** 가드·화면이 쓰는 현재 주소 조각. */
export type RouteUrl = { pathname: string; search: string; origin: string };

/**
 * 라우터 경로(fullPath) → 주소 조각. URL 로 파싱하지 않고 `?`·`#` 로만 나눈다.
 * `//host/...` 같은 경로를 외부 호스트로 읽지 않고(출처는 늘 이 앱의 출처), 잘못된 호스트 구문에도 예외가 나지 않는다.
 */
export function routeUrl(fullPath: string, origin: string): RouteUrl {
	const hash = fullPath.indexOf('#');
	const beforeHash = hash >= 0 ? fullPath.slice(0, hash) : fullPath;
	const query = beforeHash.indexOf('?');
	return {
		pathname: query >= 0 ? beforeHash.slice(0, query) : beforeHash,
		search: query >= 0 ? beforeHash.slice(query) : '',
		origin
	};
}
