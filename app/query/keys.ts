/**
 * 쿼리 키의 단일 출처. 다른 파일에 리터럴 queryKey 를 두지 않는다(lint 로 막는다).
 * 계층 키 — `user.all` 은 user 아래 키 전부의 접두라 무효화를 한 번에 건다.
 */
export const queryKeys = {
	user: {
		all: ['user'] as const,
		me: () => ['user', 'me'] as const,
		profile: () => ['user', 'profile'] as const,
		sessions: () => ['user', 'sessions'] as const
	},
	product: {
		all: ['product'] as const,
		detail: (id: number) => ['product', 'detail', id] as const
	}
};
