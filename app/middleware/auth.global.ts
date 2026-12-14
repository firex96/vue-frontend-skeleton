import { defineNuxtRouteMiddleware, navigateTo, useNuxtApp } from '#imports';
import { guardDestination } from '~/auth/guard';
import { routeUrl } from '~/core/route-url';
import { session } from '~/auth/session';

/**
 * 라우트 가드 — 모든 이동마다 실행된다.
 * 세션 복원 중이면 이동을 허용하고 복원만 시작한다(로딩과 복원 후 판정은 SessionGate 가 맡는다).
 */
export default defineNuxtRouteMiddleware((to) => {
	if (!to.matched.length) return;
	if (session.status !== 'ready') {
		void useNuxtApp().$runtime.restore();
		return;
	}
	const target = routeUrl(to.fullPath, window.location.origin);
	const destination = guardDestination(session.snapshot(), target);
	// 같은 경로로 다시 보내지 않는다(Vue Router 는 같은 경로 이동을 중복으로 버린다).
	if (destination && destination !== target.pathname + target.search) {
		return navigateTo(destination, { replace: true });
	}
});
