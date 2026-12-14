/** refresh 토큰을 두는 sessionStorage 키. 탭을 닫으면 지워진다. */
export const REFRESH_TOKEN_KEY = 'skeleton.refresh-token';

export type TokenSet = { accessToken: string; refreshToken?: string; expiresIn: number };

/** access 토큰은 메모리에만, refresh 토큰은 sessionStorage 에만 둔다. localStorage·쿠키는 쓰지 않는다. */
export interface TokenStore {
	getAccess(): string | null;
	getAccessExpiresAt(): number | null;
	getRefresh(): string | null;
	/**
	 * 세션 세대 — 로그인(refresh 토큰을 새로 받음)과 정리(clear) 때마다 바뀐다. access 갱신으로는 바뀌지 않는다.
	 * 이전 세션에서 시작한 응답·재시도·상태 기록을 버리는 데 쓴다.
	 */
	generation(): number;
	set(tokens: TokenSet): void;
	clear(): void;
}

type SessionStorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function createTokenStore(deps: {
	storage: SessionStorageLike;
	now: () => number;
}): TokenStore {
	let access: string | null = null;
	let accessExpiresAt: number | null = null;
	let generation = 0;
	let cleared = false;
	return {
		getAccess: () => access,
		getAccessExpiresAt: () => accessExpiresAt,
		getRefresh: () => {
			if (cleared) return null;
			try {
				return deps.storage.getItem(REFRESH_TOKEN_KEY);
			} catch {
				return null;
			}
		},
		generation: () => generation,
		set(tokens) {
			access = tokens.accessToken;
			accessExpiresAt = deps.now() + tokens.expiresIn * 1000;
			if (tokens.refreshToken) {
				deps.storage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
				cleared = false;
				generation += 1;
			}
		},
		clear() {
			cleared = true;
			access = null;
			accessExpiresAt = null;
			generation += 1;
			try {
				deps.storage.removeItem(REFRESH_TOKEN_KEY);
			} catch {
				console.warn('갱신 토큰 저장소를 비울 수 없습니다. 이 탭을 닫아 주세요.');
			}
		}
	};
}
