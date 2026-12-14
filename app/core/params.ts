/** 경로·입력의 식별자 — 양의 10진 정수 문자열이고 안전한 정수 범위 안일 때만 숫자다. 아니면 null. */
export function positiveId(raw: string): number | null {
	const value = raw.trim();
	if (!/^[1-9]\d*$/.test(value)) return null;
	const id = Number(value);
	return Number.isSafeInteger(id) ? id : null;
}
