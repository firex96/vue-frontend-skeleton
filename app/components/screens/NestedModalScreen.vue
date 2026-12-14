<script setup lang="ts">
import { ref } from 'vue';
import { Button } from '../ui/button/index.ts';
import { Card, CardContent } from '../ui/card/index.ts';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger
} from '../ui/dialog/index.ts';

/** 중첩 모달 예시 — Esc·바깥 클릭은 가장 위 모달만 닫고, 닫히면 연 버튼으로 포커스가 돌아간다. */
const outerOpen = ref(false);
const innerOpen = ref(false);
</script>

<template>
	<Card>
		<CardContent>
			<Dialog v-model:open="outerOpen">
				<DialogTrigger as-child><Button>바깥 모달 열기</Button></DialogTrigger>
				<DialogContent class="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>바깥 모달</DialogTitle>
						<DialogDescription>여기서 안쪽 모달을 연다.</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button variant="outline" @click="outerOpen = false">닫기</Button>
						<Dialog v-model:open="innerOpen">
							<DialogTrigger as-child><Button>안쪽 모달 열기</Button></DialogTrigger>
							<DialogContent class="sm:max-w-xs">
								<DialogHeader>
									<DialogTitle>안쪽 모달</DialogTitle>
									<DialogDescription>Esc 를 누르면 이 모달만 닫힌다.</DialogDescription>
								</DialogHeader>
								<DialogFooter>
									<Button variant="outline" @click="innerOpen = false">닫기</Button>
								</DialogFooter>
							</DialogContent>
						</Dialog>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</CardContent>
	</Card>
</template>
