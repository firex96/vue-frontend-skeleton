<script setup lang="ts">
import { ref } from 'vue';
import { usePermission } from '../../../app/auth/permission.ts';

const group = ref('USER');
const can = usePermission(group);
</script>

<template>
	<button type="button" @click="group = 'ADMIN'">ADMIN 으로</button>
	<p data-testid="permission">{{ group }}:{{ can }}</p>
</template>
