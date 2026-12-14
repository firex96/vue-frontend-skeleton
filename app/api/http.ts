import { ApiError, INVALID_RESPONSE, apiErrorFrom, toApiError } from './api-error.ts';

/** 요청 하나의 제한 시간(응답 본문 수신까지). 넘으면 ApiError TIMEOUT. */
export const DEFAULT_TIMEOUT_MS = 15_000;

function isAbort(error: unknown): boolean {
	return (
		error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError')
	);
}

const TIMEOUT_ERROR = () =>
	new ApiError({ status: 0, code: 'TIMEOUT', message: '응답 시간이 초과됐습니다' });

/** fetch 를 제한 시간 안에서 보내고 응답 본문 텍스트까지 받는다. 모든 실패는 ApiError 다. */
export async function fetchText(
	fetchFn: typeof fetch,
	url: string,
	init: RequestInit,
	timeoutMs: number
): Promise<{ response: Response; text: string }> {
	const signal = AbortSignal.timeout(timeoutMs);
	let response: Response;
	try {
		response = await fetchFn(url, { ...init, signal });
	} catch (error) {
		throw isAbort(error) ? TIMEOUT_ERROR() : await toApiError(error);
	}
	try {
		return { response, text: await response.text() };
	} catch (error) {
		throw isAbort(error) ? TIMEOUT_ERROR() : INVALID_RESPONSE(response.status);
	}
}

/** 실패 응답(본문 텍스트 포함) → ApiError. */
export function failure(response: Response, text: string): ApiError {
	return apiErrorFrom(response.status, text);
}

/** 성공 응답 본문 → 값. 204 만 undefined 이고, 그 밖에 본문이 비었거나 JSON 이 아니면 ApiError INVALID_RESPONSE. */
export function parseSuccess<T>(status: number, text: string): T {
	if (status === 204) return undefined as T;
	try {
		return JSON.parse(text) as T;
	} catch {
		throw INVALID_RESPONSE(status);
	}
}
