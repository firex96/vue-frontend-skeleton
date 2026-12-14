import { expect, test } from 'vitest';
import { ApiError } from '../../app/api/api-error.ts';
import { queryKeys } from '../../app/query/keys.ts';
import { createAppQueryClient, shouldRetry } from '../../app/query/query-client.ts';

test('FE-QRY-01 키 팩토리 값', () => {
	expect(queryKeys.user.all).toEqual(['user']);
	expect(queryKeys.user.me()).toEqual(['user', 'me']);
	expect(queryKeys.user.profile()).toEqual(['user', 'profile']);
	expect(queryKeys.user.sessions()).toEqual(['user', 'sessions']);
	expect(queryKeys.product.all).toEqual(['product']);
	expect(queryKeys.product.detail(7)).toEqual(['product', 'detail', 7]);
});

test('FE-QRY-01 user.all 은 user 키 셋의 접두이고 product 키의 접두가 아니다', () => {
	const client = createAppQueryClient();
	const cache = client.getQueryCache();
	for (const key of [
		queryKeys.user.me(),
		queryKeys.user.profile(),
		queryKeys.user.sessions(),
		queryKeys.product.detail(7)
	]) {
		client.setQueryData(key, {});
	}
	const matched = cache.findAll({ queryKey: queryKeys.user.all }).map((query) => query.queryKey);
	expect(matched).toHaveLength(3);
	expect(matched).not.toContainEqual(queryKeys.product.detail(7));
});

test('FE-QRY-02 재시도는 네트워크 실패와 5xx 만 한 번', () => {
	const error = (status: number) => new ApiError({ status, code: 'X', message: 'x' });
	expect(shouldRetry(0, error(0))).toBe(true);
	expect(shouldRetry(0, error(500))).toBe(true);
	expect(shouldRetry(0, error(401))).toBe(false);
	expect(shouldRetry(0, error(403))).toBe(false);
	expect(shouldRetry(0, error(404))).toBe(false);
	expect(shouldRetry(1, error(500))).toBe(false);
	expect(shouldRetry(0, new Error('x'))).toBe(false);
});

test('FE-QRY-02 QueryClient 기본값', () => {
	const defaults = createAppQueryClient().getDefaultOptions().queries;
	expect(defaults?.refetchOnWindowFocus).toBe(false);
	expect(defaults?.staleTime).toBe(30_000);
	expect(defaults?.retry).toBe(shouldRetry);
});
