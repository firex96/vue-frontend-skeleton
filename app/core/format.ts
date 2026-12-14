import { formatDisplayDateTime, parseApiDateTime } from '../date/index.ts';

/** 값이 비었으면 '—'. */
export function orDash(value: string | null | undefined): string {
	return value ? value : '—';
}

/** API 날짜 문자열 → 화면 표시. 읽지 못하면 '—'. */
export function displayApiDateTime(text: string): string {
	const parsed = parseApiDateTime(text);
	return parsed ? formatDisplayDateTime(parsed) : '—';
}
