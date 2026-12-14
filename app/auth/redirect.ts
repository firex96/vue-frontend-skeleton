// eslint-disable-next-line no-control-regex -- 제어 문자를 찾는 것이 이 정규식의 목적이다
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function isUnsafe(value: string): boolean {
	return (
		!value.startsWith('/') ||
		value.startsWith('//') ||
		value.includes('\\') ||
		CONTROL_CHARS.test(value)
	);
}

function safeDecode(value: string): string | null {
	try {
		return decodeURIComponent(value);
	} catch {
		return null;
	}
}

/**
 * 로그인 후 복귀 경로. 다음을 모두 만족할 때만 쓰고 아니면 '/' 다.
 * - '/' 로 시작하는 루트 상대 경로다
 * - 입력·퍼센트 디코딩 결과·URL 정규화 결과 모두 역슬래시·제어 문자가 없고 '//' 로 시작하지 않는다
 *   (정규화 결과까지 보는 이유: '/..//evil.com' 은 정규화하면 '//evil.com' 이 된다)
 * - 정규화한 경로를 다시 해석해도 출처가 같다
 */
export function sanitizeRedirect(raw: string | null | undefined, origin: string): string {
	if (!raw) return '/';
	const decoded = safeDecode(raw);
	if (decoded === null || isUnsafe(raw) || isUnsafe(decoded)) return '/';
	let normalized: string;
	try {
		const url = new URL(raw, origin);
		if (url.origin !== new URL(origin).origin) return '/';
		normalized = url.pathname + url.search + url.hash;
	} catch {
		return '/';
	}
	const normalizedDecoded = safeDecode(normalized);
	if (normalizedDecoded === null || isUnsafe(normalized) || isUnsafe(normalizedDecoded)) return '/';
	if (new URL(normalized, origin).origin !== new URL(origin).origin) return '/';
	return normalized;
}
