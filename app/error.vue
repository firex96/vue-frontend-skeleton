<script setup lang="ts">
import type { NuxtError } from '#app';
import StatusMessage from '~/components/app/StatusMessage.vue';

const props = defineProps<{ error: NuxtError }>();
</script>

<template>
	<StatusMessage :kind="props.error.statusCode === 404 ? 'not-found' : 'error'" />
</template>
