<script setup lang="ts">
import SessionGate from '../../../app/components/app/SessionGate.vue';
import type { SessionState } from '../../../app/auth/session.ts';

defineProps<{
	session: SessionState;
	url: { pathname: string; search: string; origin: string };
	navigate: (to: string) => void;
}>();
</script>

<template>
	<SessionGate :session="session" :url="url" :navigate="navigate">
		<p data-testid="protected-content">보호 화면 내용</p>
	</SessionGate>
</template>
