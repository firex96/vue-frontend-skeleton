<script setup lang="ts">
import { ref } from 'vue';
import ProductScreen from '../../../app/components/screens/ProductScreen.vue';

// 상위 상태(라우트 파라미터 자리)가 바뀌는 상황 — FE-QRY-03
const id = ref(1);
</script>

<template>
	<button type="button" @click="id = 2">다음 상품</button>
	<ProductScreen :id="id" />
</template>
