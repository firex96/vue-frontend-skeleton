import { ApiError } from '../api/api-error.ts';

/**
 * 제출 실패를 폼에 반영하고, 폼 위에 보일 문구를 돌려준다(없으면 null).
 * 서버 fieldErrors 중 이 폼의 필드(사유가 빈 항목 제외)는 그 필드에 붙인다. 붙일 필드가 없으면 error.message 다.
 * ApiError 가 아니면 fallback 이다.
 */
export function applyServerError<K extends string>(
	setFieldError: (field: K, message: string) => void,
	error: unknown,
	fields: readonly K[],
	fallback: string
): string | null {
	if (!(error instanceof ApiError)) return fallback;
	const known: readonly string[] = fields;
	const matched = error.fieldErrors.filter(
		(f) => known.includes(f.field) && f.reason.trim().length > 0
	);
	for (const f of matched) setFieldError(f.field as K, f.reason);
	return matched.length > 0 ? null : error.message;
}
