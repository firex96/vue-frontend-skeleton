import { expect, test } from 'vitest';
import {
	formatApiDate,
	formatApiDateTime,
	formatDisplayDateTime,
	mergeDateTime,
	parseApiDateTime,
	seoul,
	toExclusiveEnd,
	toInclusiveEnd
} from '../../app/date/index.ts';

test('FE-DATE-01 백엔드 LocalDateTime 해석', () => {
	expect(parseApiDateTime('2026-12-11T18:00:00')?.format('YYYY-MM-DD HH:mm Z')).toBe(
		'2026-12-11 18:00 +09:00'
	);
	expect(parseApiDateTime('2026-12-11T18:00:00.123456')?.format('HH:mm')).toBe('18:00');
	expect(parseApiDateTime('2026-12-11')).toBeNull();
	expect(parseApiDateTime('abc')).toBeNull();
	expect(parseApiDateTime('2026-02-30T12:00:00')).toBeNull();
	expect(parseApiDateTime('2026-12-11T25:99:99')).toBeNull();
});

test('FE-DATE-02 직렬화는 Z·오프셋 없이', () => {
	const value = seoul('2026-12-11T18:00:00');
	expect(formatApiDateTime(value)).toBe('2026-12-11T18:00:00');
	expect(formatApiDate(value)).toBe('2026-12-11');
	expect(formatDisplayDateTime(value)).toBe('2026.12.11 18:00');
});

test('FE-DATE-03 날짜·시간 병합은 시간 값의 날짜 성분을 버린다', () => {
	const merged = mergeDateTime(seoul('2026-12-11', 'YYYY-MM-DD'), seoul('1999-01-01T09:30:00'));
	expect(formatApiDateTime(merged)).toBe('2026-12-11T09:30:00');
});

test('FE-DATE-04 종일 일정의 포함↔배타 종료일', () => {
	expect(formatApiDateTime(toExclusiveEnd(seoul('2026-12-31', 'YYYY-MM-DD')))).toBe(
		'2027-01-01T00:00:00'
	);
	expect(formatApiDate(toInclusiveEnd(seoul('2027-01-01T00:00:00')))).toBe('2026-12-31');
	expect(formatApiDate(toInclusiveEnd(seoul('2027-01-01T09:00:00')))).toBe('2027-01-01');
});

test('FE-DATE-05 월말·윤년', () => {
	expect(formatApiDate(toExclusiveEnd(seoul('2028-02-28', 'YYYY-MM-DD')))).toBe('2028-02-29');
	expect(formatApiDate(toExclusiveEnd(seoul('2028-02-29', 'YYYY-MM-DD')))).toBe('2028-03-01');
});
