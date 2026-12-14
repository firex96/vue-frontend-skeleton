// 날짜는 이 모듈 하나로만 다룬다. dayjs 와 플러그인 초기화는 여기서만 한다(다른 곳의 dayjs import 는 lint 로 막는다).
import dayjs, { type Dayjs } from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat.js';
import timezone from 'dayjs/plugin/timezone.js';
import utc from 'dayjs/plugin/utc.js';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(customParseFormat);

export const APP_TIMEZONE = 'Asia/Seoul';
dayjs.tz.setDefault(APP_TIMEZONE);

export type { Dayjs };

const API_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?$/;

/** 백엔드 LocalDateTime(오프셋 없음, 소수 초 선택)을 서울 시간으로 해석한다. 형식이 틀리면 null. */
export function parseApiDateTime(text: string): Dayjs | null {
	if (!API_DATETIME.test(text)) return null;
	const normalized = text.replace(/\.\d+$/, '');
	const parsed = dayjs.tz(normalized, 'YYYY-MM-DDTHH:mm:ss', APP_TIMEZONE);
	// 달력에 없는 날짜(2026-02-30)는 다음 달로 넘기지 않고 null 이다 — 원문과 왕복이 같아야 한다.
	return parsed.isValid() && parsed.format('YYYY-MM-DDTHH:mm:ss') === normalized ? parsed : null;
}

/** API 로 보낼 LocalDateTime — `YYYY-MM-DDTHH:mm:ss`, Z·오프셋을 붙이지 않는다. */
export function formatApiDateTime(value: Dayjs): string {
	return value.tz(APP_TIMEZONE).format('YYYY-MM-DDTHH:mm:ss');
}

/** API 로 보낼 LocalDate — `YYYY-MM-DD`. */
export function formatApiDate(value: Dayjs): string {
	return value.tz(APP_TIMEZONE).format('YYYY-MM-DD');
}

/** 화면 표시 — `YYYY.MM.DD HH:mm`. */
export function formatDisplayDateTime(value: Dayjs): string {
	return value.tz(APP_TIMEZONE).format('YYYY.MM.DD HH:mm');
}

/** date 의 연월일 + time 의 시분초. time 의 날짜 성분은 버린다. */
export function mergeDateTime(date: Dayjs, time: Dayjs): Dayjs {
	const d = date.tz(APP_TIMEZONE);
	const t = time.tz(APP_TIMEZONE);
	return dayjs.tz(
		`${d.format('YYYY-MM-DD')}T${t.format('HH:mm:ss')}`,
		'YYYY-MM-DDTHH:mm:ss',
		APP_TIMEZONE
	);
}

/** 종일 일정의 포함 종료일 → 배타적 종료(다음 날 0시). */
export function toExclusiveEnd(inclusiveEndDate: Dayjs): Dayjs {
	return inclusiveEndDate.tz(APP_TIMEZONE).startOf('day').add(1, 'day');
}

/** 배타적 종료 → 포함 종료일. 0시 정각이면 전날, 아니면 그날. */
export function toInclusiveEnd(exclusiveEnd: Dayjs): Dayjs {
	const end = exclusiveEnd.tz(APP_TIMEZONE);
	const startOfDay = end.startOf('day');
	return end.isSame(startOfDay) ? startOfDay.subtract(1, 'day') : startOfDay;
}

/** 서울 시간 기준 날짜·시각을 만든다. 테스트와 화면 입력에서 쓴다. */
export function seoul(text: string, format = 'YYYY-MM-DDTHH:mm:ss'): Dayjs {
	return dayjs.tz(text, format, APP_TIMEZONE);
}
