<script setup lang="ts">
import { useRoute } from '#imports';
import AppShell from '~/components/app/AppShell.vue';
import { useProfileConfig } from '~/config/app-config';
import { useAppContext } from '~/core/context';

// 보호 화면의 레이아웃 — 상단 바와 메뉴.
const app = useAppContext();
const config = useProfileConfig();
const route = useRoute();
</script>

<template>
	<AppShell
		:app-name="config.app.name"
		:session="app.session"
		:pathname="route.path"
		@logout="app.logout()"
	>
		<slot />
	</AppShell>
</template>
