<script setup lang="ts">
import { usePermission } from '../../auth/permission.ts';

/** 그 그룹을 가진 사용자에게만 내용을 보인다. 권한 값을 상수로 고정하지 않는다. */
const props = defineProps<{ group: string }>();

const can = usePermission(() => props.group);
</script>

<template>
	<slot v-if="can" />
</template>
