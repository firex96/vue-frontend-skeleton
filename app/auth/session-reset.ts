/**
 * 세션 리셋 레지스트리 — 사용자에 묶인 상태를 가진 스토어는 모두 여기에 리셋 함수를 등록한다.
 * 로그아웃·세션 만료 때 한 번에 비워, 다음 사용자에게 이전 사용자의 상태가 남지 않게 한다.
 */
export type SessionResetRegistry = {
	register: (reset: () => void) => () => void;
	/** 등록된 리셋 함수를 모두 실행한다. 하나가 실패해도 나머지를 실행하고, 실패는 모아서 던진다. */
	runAll: () => void;
};

export function createSessionResetRegistry(): SessionResetRegistry {
	const resets = new Set<() => void>();
	return {
		register(reset) {
			resets.add(reset);
			return () => resets.delete(reset);
		},
		runAll() {
			const errors: unknown[] = [];
			for (const reset of [...resets]) {
				try {
					reset();
				} catch (error) {
					errors.push(error);
				}
			}
			if (errors.length > 0) throw new AggregateError(errors, '세션 리셋 중 실패가 있었다');
		}
	};
}

/** 앱 전체가 쓰는 레지스트리. */
export const sessionResets = createSessionResetRegistry();
export const registerSessionReset = sessionResets.register;

/** 세션 정리 — 토큰 삭제 → 리셋 함수 전부 → 쿼리 캐시 전체 삭제. 리셋이 실패해도 캐시는 비운다. */
export function clearSession(deps: {
	tokens: { clear(): void };
	registry: SessionResetRegistry;
	queryClient: { clear(): void };
}): void {
	try {
		deps.tokens.clear();
	} catch {
		console.warn('토큰 초기화에 실패했습니다');
	}
	try {
		deps.registry.runAll();
	} finally {
		deps.queryClient.clear();
	}
}
