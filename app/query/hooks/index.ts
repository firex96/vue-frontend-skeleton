import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, toValue, type Ref } from 'vue';
import type { UserInfo } from '../../auth/user-info.ts';
import { useAppContext } from '../../core/context.ts';
import { queryKeys } from '../keys.ts';
import type { ProfileUpdate, ProductInfo, UserProfile, UserSession } from './types.ts';

// 레퍼런스 훅. 입력은 반응형(`Ref<T> | (() => T)`)만 받는다 — 일반 값을 넘기면 타입체크가 실패한다.
// 키는 queryKeys 로만 만든다.

export function useMe() {
	const { api } = useAppContext();
	return useQuery({
		queryKey: queryKeys.user.me(),
		queryFn: () => api.get<UserInfo>('/users/me')
	});
}

export function useProfile() {
	const { api } = useAppContext();
	return useQuery({
		queryKey: queryKeys.user.profile(),
		queryFn: () => api.get<UserProfile>('/user/profile')
	});
}

export function useSessions() {
	const { api } = useAppContext();
	return useQuery({
		queryKey: queryKeys.user.sessions(),
		queryFn: () => api.get<UserSession[]>('/user/sessions')
	});
}

export function useProduct(id: Ref<number> | (() => number)) {
	const { api } = useAppContext();
	return useQuery(
		computed(() => {
			const productId = toValue(id);
			return {
				queryKey: queryKeys.product.detail(productId),
				queryFn: () => api.get<ProductInfo>(`/products/${productId}`)
			};
		})
	);
}

export function useUpdateProfile() {
	const { api } = useAppContext();
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (body: ProfileUpdate) => api.put<UserProfile>('/user/profile', body),
		// user 아래 키 전부를 무효화한다 — 활성 쿼리(profile·me)는 바로 다시 조회되고 비활성은 stale 로만 표시된다.
		onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.user.all })
	});
}

export function useChangePassword() {
	const { api } = useAppContext();
	return useMutation({
		mutationFn: (body: { currentPassword: string; newPassword: string }) =>
			api.post<void>('/auth/password/change', body)
	});
}
