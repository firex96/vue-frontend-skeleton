<script setup lang="ts">
import { ListboxContent, ListboxFilter, ListboxItem, ListboxRoot } from 'reka-ui';
import { computed, ref, watch } from 'vue';
import { Button } from '../ui/button/index.ts';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover/index.ts';
import { MAX_RESULTS, type SelectItem } from './searchable-select.ts';

/**
 * 검색으로 고르는 목록(디자인 시스템 3-4).
 * 검색어가 없으면 항목을 하나도 렌더하지 않고, 결과는 MAX_RESULTS 개까지만 렌더한다.
 * 목록 필터를 직접 하므로 shadcn Command(자체 필터) 대신 reka-ui Listbox 를 쓴다(클래스는 Command 와 같다).
 */
const props = withDefaults(
	defineProps<{
		items: SelectItem[];
		selectedId: number | null;
		placeholder?: string;
		triggerLabel?: string;
	}>(),
	{ placeholder: '검색', triggerLabel: '찾기' }
);
const emit = defineEmits<{ select: [id: number] }>();
const open = defineModel<boolean>('open', { default: false });

const query = ref('');
// 열 때 검색어를 비운다 — 직전 검색 결과가 남지 않는다.
watch(open, (isOpen, wasOpen) => {
	if (isOpen && !wasOpen) query.value = '';
});

// 소문자 키는 items 가 바뀔 때만 만든다. 검색은 상한보다 하나 더 모으면 멈춘다(더 있는지만 알면 된다).
const indexed = computed(() =>
	props.items.map((item) => ({ item, key: item.label.toLowerCase() }))
);
const term = computed(() => query.value.trim().toLowerCase());
const matches = computed(() => {
	const found: SelectItem[] = [];
	if (!term.value) return found;
	for (const { item, key } of indexed.value) {
		if (key.includes(term.value)) found.push(item);
		if (found.length > MAX_RESULTS) break;
	}
	return found;
});
const shown = computed(() => matches.value.slice(0, MAX_RESULTS));
const selected = computed(() => props.items.find((item) => item.id === props.selectedId) ?? null);

function choose(id: number) {
	emit('select', id);
	open.value = false;
}
</script>

<template>
	<Popover v-model:open="open">
		<PopoverTrigger as-child>
			<Button variant="outline" class="w-72 justify-between" :aria-label="triggerLabel">
				<span class="truncate">{{ selected?.label ?? triggerLabel }}</span>
				<span aria-hidden="true" class="shrink-0 text-muted-foreground">⌄</span>
			</Button>
		</PopoverTrigger>
		<PopoverContent class="w-72 p-0">
			<ListboxRoot
				highlight-on-hover
				class="flex flex-col overflow-hidden rounded-xl bg-popover p-1 text-popover-foreground"
			>
				<ListboxFilter
					v-model="query"
					:placeholder="placeholder"
					auto-focus
					class="mb-1 h-8 w-full rounded-lg bg-input/30 px-2 text-sm outline-hidden"
				/>
				<ListboxContent class="max-h-72 overflow-y-auto">
					<p v-if="!term" class="px-3 py-6 text-center text-sm text-muted-foreground">
						검색어를 입력하세요
					</p>
					<p v-else-if="matches.length === 0" class="py-6 text-center text-sm">결과가 없습니다</p>
					<template v-else>
						<p v-if="matches.length > MAX_RESULTS" class="px-3 py-2 text-xs text-muted-foreground">
							결과가 많습니다. 검색어를 더 입력하세요
						</p>
						<ListboxItem
							v-for="item in shown"
							:key="item.id"
							:value="item.id"
							class="relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-highlighted:bg-muted data-highlighted:text-foreground"
							@select="choose(item.id)"
						>
							{{ item.label }}
						</ListboxItem>
					</template>
				</ListboxContent>
			</ListboxRoot>
		</PopoverContent>
	</Popover>
</template>
