<script setup lang="ts">
import { ref } from 'vue';
import { displayApiDateTime, orDash } from '../../core/format.ts';
import { useProfile } from '../../query/hooks/index.ts';
import QueryState from '../app/QueryState.vue';
import { Button } from '../ui/button/index.ts';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card/index.ts';
import ProfileDialog from './ProfileDialog.vue';

/** 프로필 — GET /user/profile. 수정은 모달(열 때 시드). */
const profile = useProfile();
const editing = ref(false);
</script>

<template>
	<Card>
		<CardHeader class="flex flex-row items-center justify-between">
			<CardTitle>프로필</CardTitle>
			<Button v-if="profile.data.value" variant="outline" @click="editing = true">수정</Button>
		</CardHeader>
		<CardContent>
			<QueryState
				:pending="profile.isPending.value"
				:error="profile.error.value"
				@retry="profile.refetch()"
			>
				<template v-if="profile.data.value">
					<dl class="grid grid-cols-[120px_1fr] gap-y-2 text-sm" data-testid="profile-detail">
						<dt class="text-muted-foreground">이름</dt>
						<dd>{{ orDash(profile.data.value.name) }}</dd>
						<dt class="text-muted-foreground">닉네임</dt>
						<dd data-testid="profile-nickname">{{ orDash(profile.data.value.nickname) }}</dd>
						<dt class="text-muted-foreground">전화번호</dt>
						<dd>{{ orDash(profile.data.value.phone) }}</dd>
						<dt class="text-muted-foreground">가입일</dt>
						<dd>{{ displayApiDateTime(profile.data.value.createdAt) }}</dd>
					</dl>
				</template>
			</QueryState>
			<ProfileDialog
				v-if="profile.data.value"
				v-model:open="editing"
				:profile="profile.data.value"
			/>
		</CardContent>
	</Card>
</template>
