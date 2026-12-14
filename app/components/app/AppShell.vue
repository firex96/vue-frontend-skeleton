<script setup lang="ts">
import { computed } from 'vue';
import { decideRoute } from '../../auth/decide-route.ts';
import { routeTable } from '../../auth/routes.ts';
import type { SessionState } from '../../auth/session.ts';
import { useAppContext } from '../../core/context.ts';
import { useMe } from '../../query/hooks/index.ts';
import { Button } from '../ui/button/index.ts';
import { Separator } from '../ui/separator/index.ts';

/** 보호 레이아웃 — 상단 바(앱 이름·사용자·로그아웃)와 왼쪽 메뉴. 메뉴는 라우트 표에서 접근 가능한 것만 보인다. */
const props = defineProps<{ appName: string; session: SessionState; pathname: string }>();
const emit = defineEmits<{ logout: [] }>();
// 메뉴 링크는 앱 안 이동(라우터)으로 연다. 보조키·가운데 버튼 클릭은 브라우저에 맡긴다(새 탭 열기).
const { navigate } = useAppContext();
function openMenu(event: MouseEvent, path: string) {
	if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
		return;
	event.preventDefault();
	void navigate(path);
}

// 상단 바 사용자는 me 쿼리를 구독한다 — 프로필 저장의 user.all 무효화로 바로 다시 조회된다.
const me = useMe();
const displayName = computed(() => {
	const user = me.data.value ?? props.session.user;
	return user?.name || user?.loginId || '';
});

const menu = computed(() =>
	routeTable
		.filter((rule) => rule.menu && decideRoute(props.session.snapshot(), rule) === 'allow')
		.sort((a, b) => (a.menu?.order ?? 0) - (b.menu?.order ?? 0))
);
</script>

<template>
	<div class="flex min-h-screen bg-background">
		<aside class="w-56 shrink-0 bg-muted p-4">
			<p class="mb-4 text-sm font-semibold">{{ appName }}</p>
			<nav class="flex flex-col gap-1 text-sm" aria-label="메뉴">
				<a
					v-for="item in menu"
					:key="item.pattern"
					:href="item.pattern"
					class="rounded-md px-3 py-2"
					:class="{ 'bg-background font-medium': pathname === item.pattern }"
					:aria-current="pathname === item.pattern ? 'page' : undefined"
					@click="openMenu($event, item.pattern)"
				>
					{{ item.menu?.label }}
				</a>
			</nav>
		</aside>
		<div class="flex flex-1 flex-col">
			<header class="flex h-14 items-center justify-end gap-3 px-6">
				<span class="text-sm" data-testid="shell-user">{{ displayName }}</span>
				<Button variant="outline" @click="emit('logout')">로그아웃</Button>
			</header>
			<Separator />
			<main class="flex flex-col gap-6 p-6"><slot /></main>
		</div>
	</div>
</template>
