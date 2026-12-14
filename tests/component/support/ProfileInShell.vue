<script setup lang="ts">
import AppShell from '../../../app/components/app/AppShell.vue';
import ProfileScreen from '../../../app/components/screens/ProfileScreen.vue';
import type { SessionState } from '../../../app/auth/session.ts';

defineProps<{ session: SessionState }>();
</script>

<!-- 실제 보호 레이아웃(상단 바가 me 를 구독) 안의 프로필 화면 — FE-QRY-04 -->
<template>
	<AppShell app-name="App" :session="session" pathname="/profile">
		<ProfileScreen />
	</AppShell>
</template>
