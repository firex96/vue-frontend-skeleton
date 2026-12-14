import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { parseProfile } from '../../app/config/profile-schema.ts';
import {
	PROFILE_REQUIRED,
	requireProfile,
	UNSET_PROFILE
} from '../../app/config/profile-required.ts';

const VALID = 'app:\n  name: X\napi:\n  base-url: https://api.example.invalid\n';

test('FE-CFG-01 정상 YAML 은 AppConfig 로 바뀐다', () => {
	expect(parseProfile(VALID)).toEqual({
		app: { name: 'X' },
		api: { baseUrl: 'https://api.example.invalid' }
	});
});

test('FE-CFG-01 필수 키 누락은 키 이름이 든 오류', () => {
	expect(() => parseProfile('app:\n  name: X\n')).toThrow(/api/);
	expect(() => parseProfile('app:\n  name: X\napi: {}\n')).toThrow(/api\.base-url/);
});

test('FE-CFG-01 알 수 없는 키는 키 이름이 든 오류', () => {
	expect(() => parseProfile(`${VALID}extra: 1\n`)).toThrow(/extra/);
	expect(() =>
		parseProfile('app:\n  name: X\n  title: Y\napi:\n  base-url: https://a.example.invalid\n')
	).toThrow(/title/);
});

test('FE-CFG-01 http URL 과 끝 / 는 오류', () => {
	expect(() =>
		parseProfile('app:\n  name: X\napi:\n  base-url: http://a.example.invalid\n')
	).toThrow(/api\.base-url/);
	expect(() =>
		parseProfile('app:\n  name: X\napi:\n  base-url: https://a.example.invalid/\n')
	).toThrow(/api\.base-url/);
});

test('FE-CFG-01 저장소의 프로파일 4개가 모두 통과한다', () => {
	for (const profile of ['local', 'dev', 'staging', 'prod']) {
		const text = readFileSync(
			new URL(`../../config/application-${profile}.yml`, import.meta.url),
			'utf8'
		);
		expect(
			parseProfile(text, profile === 'local').api.baseUrl.startsWith(
				profile === 'local' ? 'http://localhost:8080' : 'https://'
			)
		).toBe(true);
	}
});

test('FE-CFG-01 프로파일을 고르지 않은 빌드는 실패', () => {
	expect(() => requireProfile(UNSET_PROFILE)).toThrow(PROFILE_REQUIRED);
	expect(() =>
		requireProfile({ app: { name: 'X' }, api: { baseUrl: 'https://a.example.invalid' } })
	).not.toThrow();
});

test('FE-CFG-01 로컬 HTTP는 지정 주소에만 허용한다', () => {
	const local = VALID.replace('https://api.example.invalid', 'http://localhost:8080');
	expect(() => parseProfile(local)).toThrow();
	expect(parseProfile(local, true).api.baseUrl).toBe('http://localhost:8080');
	for (const suffix of ['.example.com', '@example.com', '?key', '/', '#hash'])
		expect(() => parseProfile(local.trimEnd() + suffix, true)).toThrow();
});
