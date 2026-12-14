<script setup lang="ts">
import { inject } from 'vue';
import { APP_CONTEXT } from '../../core/context.ts';
import { Alert, AlertDescription } from '../ui/alert/index.ts';
import { Button } from '../ui/button/index.ts';
import { Card, CardContent } from '../ui/card/index.ts';

type Kind = 'not-found' | 'forbidden' | 'error';

defineProps<{ kind: Kind }>();

// 앱 안(컨텍스트가 있으면)은 라우터로 이동한다. 오류 화면(error.vue)처럼 컨텍스트가 없으면 링크로 이동한다.
const app = inject(APP_CONTEXT, null);
function goHome(event: MouseEvent) {
	if (
		!app ||
		event.button !== 0 ||
		event.metaKey ||
		event.ctrlKey ||
		event.shiftKey ||
		event.altKey
	)
		return;
	event.preventDefault();
	void app.navigate('/');
}

const MESSAGES: Record<Kind, string> = {
	'not-found': '페이지를 찾을 수 없습니다',
	forbidden: '권한이 없습니다',
	error: '오류가 발생했습니다'
};
</script>

<template>
	<Card class="mx-auto mt-16 w-full max-w-md">
		<CardContent class="flex flex-col items-start gap-4">
			<Alert role="alert">
				<AlertDescription>{{ MESSAGES[kind] }}</AlertDescription>
			</Alert>
			<Button as="a" href="/" variant="outline" @click="goHome">홈으로</Button>
		</CardContent>
	</Card>
</template>
