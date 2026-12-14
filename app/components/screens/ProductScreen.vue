<script setup lang="ts">
import { orDash } from '../../core/format.ts';
import { useProduct } from '../../query/hooks/index.ts';
import QueryState from '../app/QueryState.vue';
import { Badge } from '../ui/badge/index.ts';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card/index.ts';

/** 상품 상세 — id 가 바뀌면 다시 조회한다(쿼리 훅은 반응형 입력만 받는다). */
const props = defineProps<{ id: number }>();

const product = useProduct(() => props.id);
</script>

<template>
	<Card>
		<CardHeader class="flex flex-row items-center justify-between">
			<CardTitle>상품 #{{ id }}</CardTitle>
			<Badge v-if="product.data.value" variant="outline">{{
				product.data.value.status || '—'
			}}</Badge>
		</CardHeader>
		<CardContent>
			<QueryState
				:pending="product.isPending.value"
				:error="product.error.value"
				@retry="product.refetch()"
			>
				<dl
					v-if="product.data.value"
					class="grid grid-cols-[120px_1fr] gap-y-2 text-sm"
					data-testid="product-detail"
				>
					<dt class="text-muted-foreground">상품명</dt>
					<dd>{{ product.data.value.name }}</dd>
					<dt class="text-muted-foreground">설명</dt>
					<dd>{{ orDash(product.data.value.description) }}</dd>
					<dt class="text-muted-foreground">가격</dt>
					<dd>{{ product.data.value.price ?? '—' }}</dd>
					<dt class="text-muted-foreground">카테고리 ID</dt>
					<dd>{{ product.data.value.categoryId ?? '—' }}</dd>
				</dl>
			</QueryState>
		</CardContent>
	</Card>
</template>
