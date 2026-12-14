<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
</script>

<!-- 라우트 표의 requiredGroups = ADMIN. USER 가 주소로 들어오면 가드가 /forbidden 으로 보낸다. -->
<template>
	<Card>
		<CardHeader><CardTitle>관리자 예시</CardTitle></CardHeader>
		<CardContent class="text-sm text-muted-foreground"
			>ADMIN 그룹만 볼 수 있는 화면입니다.</CardContent
		>
	</Card>
</template>
