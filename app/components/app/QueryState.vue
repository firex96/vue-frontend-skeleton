<script setup lang="ts">
import { computed } from 'vue';
import { ApiError, defaultMessage } from '../../api/api-error.ts';
import { Alert, AlertTitle } from '../ui/alert/index.ts';
import { Button } from '../ui/button/index.ts';
import { Skeleton } from '../ui/skeleton/index.ts';

/**
 * 쿼리 상태 표시(디자인 시스템 3-1) — 로딩 · 찾을 수 없음 · 권한 없음 · 오류 · 빈 결과를 한 곳에서 그린다.
 * 403 은 이동하지 않고 이 영역에만 표시한다.
 */
const props = withDefaults(
	defineProps<{ pending: boolean; error: unknown; empty?: boolean; emptyText?: string }>(),
	{ empty: false, emptyText: '결과가 없습니다' }
);
const emit = defineEmits<{ retry: [] }>();

const status = computed(() =>
	props.error instanceof ApiError ? props.error.status : props.error ? -1 : null
);
const errorMessage = computed(() =>
	props.error instanceof ApiError ? props.error.message : defaultMessage(500)
);
</script>

<template>
	<div v-if="pending" class="space-y-3" aria-busy="true" data-testid="query-loading">
		<Skeleton class="h-4 w-full" />
		<Skeleton class="h-4 w-full" />
		<Skeleton class="h-4 w-2/3" />
	</div>
	<Alert v-else-if="status === 404"
		><AlertTitle>{{ defaultMessage(404) }}</AlertTitle></Alert
	>
	<Alert v-else-if="status === 403"
		><AlertTitle>{{ defaultMessage(403) }}</AlertTitle></Alert
	>
	<Alert
		v-else-if="status !== null"
		variant="destructive"
		class="flex items-center justify-between gap-4"
	>
		<AlertTitle>{{ errorMessage }}</AlertTitle>
		<Button variant="outline" @click="emit('retry')">다시 시도</Button>
	</Alert>
	<p
		v-else-if="empty"
		class="rounded-md bg-muted px-4 py-8 text-center text-sm text-muted-foreground"
	>
		{{ emptyText }}
	</p>
	<slot v-else />
</template>
