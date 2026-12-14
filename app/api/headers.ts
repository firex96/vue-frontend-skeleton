import type { ApiKind } from './classify.ts';

export type HeaderInput = {
	accessToken: string | null;
	hasBody: boolean;
	kind: ApiKind;
	traceId: string;
};

/** 요청 헤더. 순수 함수 — 같은 입력이면 같은 결과다(traceId 는 호출부가 요청마다 만든다). */
export function buildHeaders(input: HeaderInput): Record<string, string> {
	const headers: Record<string, string> = {
		Accept: 'application/json',
		'X-Trace-Id': input.traceId
	};
	if (input.hasBody) headers['Content-Type'] = 'application/json';
	if (input.accessToken && input.kind !== 'public-auth') {
		headers.Authorization = `Bearer ${input.accessToken}`;
	}
	return headers;
}
