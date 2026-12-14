<script setup lang="ts">
import type { Challenge } from '../../auth/sign-in.ts';
import { mfaSchema, type MfaFields } from '../../forms/schemas.ts';
import { applyServerError } from '../../forms/server-errors.ts';
import { Button } from '../ui/button/index.ts';
import { Input } from '../ui/input/index.ts';
import FormField from '../app/FormField.vue';

import { ref } from 'vue';
import { useForm } from 'vee-validate';
import { zodTypedSchema } from '../../forms/zodTypedSchema.ts';
const props = defineProps<{
	methods: Challenge['methods'];
	confirm: (fields: MfaFields) => Promise<void>;
}>();
const emit = defineEmits<{ cancel: [] }>();
const message = ref<string | null>(null);
const { defineField, errors, handleSubmit, isSubmitting, setFieldError, setFieldValue } = useForm({
	validationSchema: zodTypedSchema(mfaSchema),
	initialValues: { method: props.methods[0]!, code: '' }
});
const [method] = defineField('method');
const [code] = defineField('code');
const submit = handleSubmit(async (fields) => {
	message.value = null;
	try {
		await props.confirm(fields);
	} catch (error) {
		setFieldValue('code', '', false);
		message.value = applyServerError(
			setFieldError,
			error,
			['method', 'code'],
			'인증하지 못했습니다'
		);
	}
});
function onSubmit(event: Event) {
	if (!isSubmitting.value) void submit(event);
}
</script>
<template>
	<form class="flex flex-col gap-4" novalidate @submit.prevent="onSubmit">
		<p v-if="message" role="alert">{{ message }}</p>
		<FormField id="method" label="인증 방법" :error="errors.method">
			<select id="method" v-model="method" :disabled="isSubmitting" class="rounded-md border p-2">
				<option v-for="item in methods" :key="item" :value="item">
					{{ item === 'totp' ? '인증 앱' : '복구 코드' }}
				</option>
			</select>
		</FormField>
		<FormField id="code" label="인증 코드" :error="errors.code">
			<Input
				id="code"
				v-model="code"
				name="code"
				:disabled="isSubmitting"
				:aria-invalid="errors.code ? 'true' : undefined"
				autocomplete="one-time-code"
			/>
		</FormField>
		<Button type="submit" :disabled="isSubmitting">확인</Button>
		<Button type="button" variant="outline" @click="emit('cancel')">다시 로그인</Button>
	</form>
</template>
