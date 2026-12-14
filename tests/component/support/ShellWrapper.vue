<script setup lang="ts">
import AppShell from '../../../app/components/app/AppShell.vue';
import Can from '../../../app/components/app/Can.vue';
import type { SessionState } from '../../../app/auth/session.ts';

defineProps<{ session: SessionState }>();
</script>

<template>
	<AppShell app-name="App" :session="session" pathname="/">
		<Can group="ADMIN"><p data-testid="admin-only">관리자에게만 보이는 영역입니다.</p></Can>
	</AppShell>
</template>
