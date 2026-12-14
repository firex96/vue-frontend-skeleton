<script setup lang="ts">
import { computed } from 'vue';
import { NuxtLayout, NuxtPage } from '#components';
import { useNuxtApp, useRouter } from '#imports';
import { session } from '~/auth/session';
import SessionGate from '~/components/app/SessionGate.vue';
import { provideAppContext } from '~/core/context';
import { routeUrl } from '~/core/route-url';

const { $runtime } = useNuxtApp();

// 화면은 이 컨텍스트로만 런타임을 쓴다(컴포넌트 테스트는 가짜를 넣는다).
provideAppContext({
	api: $runtime.api,
	session,
	signIn: $runtime.signIn,
	logout: $runtime.logout,
	endSession: $runtime.endSession,
	navigate: $runtime.navigate
});

// 라우터의 currentRoute 를 쓴다 — Nuxt 의 useRoute() 는 <NuxtPage> 가 페이지를 그린 뒤에 바뀌는데,
// 게이트가 닫혀 있으면 <NuxtPage> 가 없어 주소가 바뀌지 않는다(게이트가 이전 경로로 판정해 멈춘다).
const router = useRouter();
const url = computed(() => routeUrl(router.currentRoute.value.fullPath, window.location.origin));
const replaceTo = (to: string) => void $runtime.navigate(to, { replace: true });
</script>

<template>
	<SessionGate
		v-if="router.currentRoute.value.matched.length"
		:session="session"
		:url="url"
		:navigate="replaceTo"
	>
		<NuxtLayout>
			<NuxtPage />
		</NuxtLayout> </SessionGate
	><NuxtPage v-else />
</template>
