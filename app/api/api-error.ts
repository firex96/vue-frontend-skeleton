export type FieldError = { field: string; reason: string };

/** 모든 API 실패의 단일 형태. 클라이언트는 실패를 정상 값으로 resolve 하지 않고 이것을 throw 한다. */
export class ApiError extends Error {
	readonly status: number;
	readonly code: string;
	readonly fieldErrors: FieldError[];

	constructor(init: { status: number; code: string; message: string; fieldErrors?: FieldError[] }) {
		super(init.message);
		this.name = 'ApiError';
		this.status = init.status;
		this.code = init.code;
		this.fieldErrors = init.fieldErrors ?? [];
	}
}

/** 응답 본문이 계약 형식이 아니다(빈 본문·JSON 아님·필수 필드 없음). */
export const INVALID_RESPONSE = (status: number) =>
	new ApiError({ status, code: 'INVALID_RESPONSE', message: '응답을 읽지 못했습니다' });

/** 요청을 시작한 뒤 세션 세대가 바뀌었다 — 이전 세션의 결과를 버린다. */
export const SESSION_CHANGED = () =>
	new ApiError({ status: 401, code: 'SESSION_CHANGED', message: '세션이 바뀌었습니다' });

const DEFAULT_MESSAGES: Record<number, string> = {
	0: '서버에 연결할 수 없습니다',
	400: '요청이 올바르지 않습니다',
	401: '로그인이 필요합니다',
	403: '권한이 없습니다',
	404: '찾을 수 없습니다',
	423: '계정이 잠겼습니다'
};

export function defaultMessage(status: number): string {
	return (
		DEFAULT_MESSAGES[status] ??
		(status >= 500 ? '일시적인 오류가 발생했습니다' : '요청을 처리하지 못했습니다')
	);
}

type ErrorBody = {
	divisionCode?: unknown;
	resultMessage?: unknown;
	reason?: unknown;
	errors?: unknown;
};

function asText(value: unknown): string | null {
	return typeof value === 'string' && value.length > 0 ? value : null;
}

function toFieldErrors(errors: unknown): FieldError[] {
	if (!Array.isArray(errors)) return [];
	return errors
		.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
		.map((item) => ({ field: asText(item.field) ?? '', reason: asText(item.reason) ?? '' }))
		.filter((item) => item.field.length > 0);
}

/**
 * 실패 응답 또는 fetch 예외 → ApiError.
 * public-api 의 400 검증 오류는 errors 가 null 이고 필드 오류를 reason 한 문자열로 준다 — 그 문자열은 쪼개지 않는다.
 */
export async function toApiError(input: unknown): Promise<ApiError> {
	if (!(input instanceof Response)) {
		return new ApiError({ status: 0, code: 'NETWORK', message: defaultMessage(0) });
	}
	let text: string;
	try {
		text = await input.text();
	} catch {
		text = '';
	}
	return apiErrorFrom(input.status, text);
}

/** 실패 응답의 상태와 본문 텍스트 → ApiError. */
export function apiErrorFrom(status: number, text: string): ApiError {
	let body: ErrorBody | null;
	try {
		const parsed: unknown = JSON.parse(text);
		body = typeof parsed === 'object' && parsed !== null ? parsed : null;
	} catch {
		body = null;
	}
	if (!body) {
		return new ApiError({ status, code: 'UNKNOWN', message: defaultMessage(status) });
	}
	return new ApiError({
		status,
		code: asText(body.divisionCode) ?? 'UNKNOWN',
		message: asText(body.reason) ?? asText(body.resultMessage) ?? defaultMessage(status),
		fieldErrors: toFieldErrors(body.errors)
	});
}
