<script setup lang="ts">
import { computed, ref } from 'vue';
import { displayApiDateTime, orDash } from '../../core/format.ts';
import { useSessions } from '../../query/hooks/index.ts';
import QueryState from '../app/QueryState.vue';
import SearchableSelect from '../app/SearchableSelect.vue';
import { Badge } from '../ui/badge/index.ts';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card/index.ts';
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from '../ui/table/index.ts';

/** 내 세션 목록 — 행 key 는 서버 행 식별자 id 다(sessionId 는 유일성이 문서화되지 않았다). */
const sessions = useSessions();
const selectedId = ref<number | null>(null);

const items = computed(() =>
	(sessions.data.value ?? []).map((row) => ({
		id: row.id,
		label: `${orDash(row.deviceType)} · ${orDash(row.deviceInfo)} — ${orDash(row.ipAddress)}`
	}))
);
</script>

<template>
	<Card>
		<CardHeader class="flex flex-row items-center justify-between">
			<CardTitle>내 세션</CardTitle>
			<SearchableSelect
				:items="items"
				:selected-id="selectedId"
				placeholder="기기 또는 IP 검색"
				trigger-label="세션 찾기"
				@select="(id) => (selectedId = id)"
			/>
		</CardHeader>
		<CardContent>
			<QueryState
				:pending="sessions.isPending.value"
				:error="sessions.error.value"
				:empty="sessions.data.value?.length === 0"
				empty-text="활성 세션이 없습니다"
				@retry="sessions.refetch()"
			>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>기기</TableHead>
							<TableHead>IP</TableHead>
							<TableHead>마지막 활동</TableHead>
							<TableHead>로그인</TableHead>
							<TableHead />
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableRow
							v-for="row in sessions.data.value ?? []"
							:key="row.id"
							data-testid="session-row"
							:data-selected="row.id === selectedId ? 'true' : undefined"
							:class="{ 'bg-muted font-medium': row.id === selectedId }"
						>
							<TableCell>{{ orDash(row.deviceType) }} · {{ orDash(row.deviceInfo) }}</TableCell>
							<TableCell>{{ orDash(row.ipAddress) }}</TableCell>
							<TableCell>{{ displayApiDateTime(row.lastActivityAt) }}</TableCell>
							<TableCell>{{ displayApiDateTime(row.createdAt) }}</TableCell>
							<TableCell>
								<Badge v-if="row.isCurrentSession" variant="outline">현재 세션</Badge>
							</TableCell>
						</TableRow>
					</TableBody>
				</Table>
			</QueryState>
		</CardContent>
	</Card>
</template>
