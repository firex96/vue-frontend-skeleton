<script setup lang="ts">
import { computed } from 'vue';
import { definePageMeta, useRoute } from '#imports';
import LoginScreen from '~/components/screens/LoginScreen.vue';
import { useProfileConfig } from '~/config/app-config';
import { routeUrl } from '~/core/route-url';

definePageMeta({ layout: 'guest' });

const config = useProfileConfig();
const route = useRoute();
const url = computed(() => routeUrl(route.fullPath, window.location.origin));
</script>

<template>
	<LoginScreen :app-name="config.app.name" :url="url" />
</template>
