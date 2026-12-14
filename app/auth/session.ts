import { computed, markRaw, ref, shallowRef } from 'vue';
import type { RestoreResult } from './restore.ts';
import { registerSessionReset } from './session-reset.ts';
import type { UserInfo } from './user-info.ts';

/**
 * 앱의 세션 상태(반응형). 복원이 끝나기 전에는 status 가 'restoring' 이다.
 * 값은 ref 에 두고 getter 로만 읽는다 — 템플릿·computed 에서 읽으면 반응형으로 추적된다.
 */
export class SessionState {
	readonly #status = ref<'restoring' | 'ready'>('restoring');
	readonly #authenticated = ref(false);
	readonly #user = shallowRef<UserInfo | null>(null);
	readonly #groups = computed(() => this.#user.value?.groups ?? []);

	#restoring: Promise<void> | null = null;
	/** 로그인·로그아웃마다 바뀐다. 그 사이에 끝난 복원 결과는 버린다. */
	#epoch = 0;

	constructor() {
		// 반응형 컨테이너(reactive·ref)에 들어가도 프록시로 감싸지 않는다 — 비공개 필드는 프록시에서 깨진다.
		markRaw(this);
	}

	get status(): 'restoring' | 'ready' {
		return this.#status.value;
	}

	get authenticated(): boolean {
		return this.#authenticated.value;
	}

	get user(): UserInfo | null {
		return this.#user.value;
	}

	get groups(): string[] {
		return this.#groups.value;
	}

	/** 복원은 앱 생애 한 번이다. 두 번째 호출부터 같은 Promise 를 돌려준다. 실패하면 미인증으로 끝난다. */
	restoreOnce(run: () => Promise<RestoreResult>): Promise<void> {
		const epoch = this.#epoch;
		this.#restoring ??= run()
			.catch((): RestoreResult => ({ authenticated: false, user: null }))
			.then((result) => {
				if (epoch !== this.#epoch) return;
				this.#set(result.authenticated, result.user);
			});
		return this.#restoring;
	}

	signIn(user: UserInfo): void {
		this.#epoch += 1;
		this.#set(true, user);
	}

	signOut(): void {
		this.#epoch += 1;
		this.#set(false, null);
	}

	snapshot(): { authenticated: boolean; groups: string[] } {
		return { authenticated: this.authenticated, groups: this.groups };
	}

	#set(authenticated: boolean, user: UserInfo | null): void {
		this.#authenticated.value = authenticated;
		this.#user.value = user;
		this.#status.value = 'ready';
	}
}

export const session = new SessionState();

// 사용자에 묶인 상태는 세션 정리 때 함께 비운다(등록은 스토어를 만드는 모듈 안에서 한다).
registerSessionReset(() => session.signOut());
