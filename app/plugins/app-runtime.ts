import { VueQueryPlugin } from '@tanstack/vue-query';
import { defineNuxtPlugin } from '#app';
import { useRouter } from '#imports';
import { useProfileConfig } from '~/config/app-config';
import { createRuntime } from '~/core/runtime';

/**
 * 앱 런타임을 한 번 조립한다 — API 클라이언트·세션·쿼리 클라이언트. 앱 안의 이동은 모두 라우터의 push·replace 를 거친다.
 * 화면은 app.vue 가 provide 하는 AppContext 로만 쓴다.
 */
export default defineNuxtPlugin({
	name: 'app-runtime',
	setup(nuxtApp) {
		const router = useRouter();
		const runtime = createRuntime({
			baseUrl: useProfileConfig().api.baseUrl,
			navigate: async (to, options) => {
				if (options?.replace) await router.replace(to);
				else await router.push(to);
			}
		});
		nuxtApp.vueApp.use(VueQueryPlugin, { queryClient: runtime.queryClient });
		return { provide: { runtime } };
	}
});
