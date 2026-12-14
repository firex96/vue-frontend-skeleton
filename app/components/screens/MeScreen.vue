<script setup lang="ts">
import { ref } from 'vue';
import { useAppContext } from '../../core/context.ts';
import { orDash } from '../../core/format.ts';
import { positiveId } from '../../core/params.ts';
import { useMe } from '../../query/hooks/index.ts';
import Can from '../app/Can.vue';
import QueryState from '../app/QueryState.vue';
import { Alert, AlertDescription } from '../ui/alert/index.ts';
import { Badge } from '../ui/badge/index.ts';
import { Button } from '../ui/button/index.ts';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card/index.ts';
import { Input } from '../ui/input/index.ts';

/** 내 정보 — GET /users/me. 권한별 표시는 <Can> 으로만 한다. */
const app = useAppContext();
const me = useMe();
const productId = ref('');

function openProduct() {
	const id = positiveId(productId.value);
	if (id !== null) void app.navigate(`/products/${id}`);
}
</script>

<template>
	<Card>
		<CardHeader><CardTitle>내 정보</CardTitle></CardHeader>
		<CardContent>
			<QueryState :pending="me.isPending.value" :error="me.error.value" @retry="me.refetch()">
				<template v-if="me.data.value">
					<dl class="grid grid-cols-[120px_1fr] gap-y-2 text-sm">
						<dt class="text-muted-foreground">로그인 ID</dt>
						<dd>{{ me.data.value.loginId }}</dd>
						<dt class="text-muted-foreground">이름</dt>
						<dd>{{ orDash(me.data.value.name) }}</dd>
						<dt class="text-muted-foreground">닉네임</dt>
						<dd data-testid="me-nickname">{{ orDash(me.data.value.nickname) }}</dd>
						<dt class="text-muted-foreground">이메일</dt>
						<dd>{{ orDash(me.data.value.email) }}</dd>
						<dt class="text-muted-foreground">그룹</dt>
						<dd class="flex gap-1">
							<Badge v-for="group in me.data.value.groups" :key="group" variant="outline">
								{{ group }}
							</Badge>
						</dd>
					</dl>
					<Can group="ADMIN">
						<Alert class="mt-4">
							<AlertDescription>관리자에게만 보이는 영역입니다.</AlertDescription>
						</Alert>
					</Can>
				</template>
			</QueryState>
		</CardContent>
	</Card>

	<Card>
		<CardHeader><CardTitle>상품 조회</CardTitle></CardHeader>
		<CardContent>
			<form class="flex gap-2" @submit.prevent="openProduct">
				<Input
					v-model="productId"
					class="max-w-40"
					placeholder="상품 번호"
					inputmode="numeric"
					aria-label="상품 번호"
				/>
				<Button type="submit">이동</Button>
			</form>
		</CardContent>
	</Card>
</template>
