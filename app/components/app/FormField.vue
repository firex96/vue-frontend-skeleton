<script setup lang="ts">
import { computed } from 'vue';
import { Label } from '../ui/label/index.ts';

/** 라벨 + 입력 + 필드 오류(디자인 시스템 3-2). 오류가 있으면 입력 아래에 보인다. */
const props = defineProps<{
	id: string;
	label: string;
	error?: string | string[];
	hint?: string;
}>();

const message = computed(() => (Array.isArray(props.error) ? props.error[0] : props.error));
</script>

<template>
	<div class="flex flex-col gap-1.5">
		<Label :for="id">{{ label }}</Label>
		<slot />
		<p v-if="message" :id="`${id}-error`" class="text-sm text-destructive">{{ message }}</p>
		<p v-else-if="hint" class="text-xs text-muted-foreground">{{ hint }}</p>
	</div>
</template>
