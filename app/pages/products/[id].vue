<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from '#imports';
import StatusMessage from '~/components/app/StatusMessage.vue';
import ProductScreen from '~/components/screens/ProductScreen.vue';
import { positiveId } from '~/core/params';

const route = useRoute();
const id = computed(() => positiveId(String(route.params.id ?? '')));
</script>

<template>
	<ProductScreen v-if="id !== null" :id="id" />
	<StatusMessage v-else kind="not-found" />
</template>
