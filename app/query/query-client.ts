import { QueryClient } from '@tanstack/vue-query';
import { ApiError } from '../api/api-error.ts';

/** 네트워크 실패(0)와 5xx 만 한 번 재시도한다. 4xx 는 다시 해도 같다. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
	if (failureCount >= 1) return false;
	return error instanceof ApiError && (error.status === 0 || error.status >= 500);
}

export function createAppQueryClient(): QueryClient {
	return new QueryClient({
		defaultOptions: {
			queries: {
				retry: shouldRetry,
				refetchOnWindowFocus: false,
				staleTime: 30_000
			}
		}
	});
}
