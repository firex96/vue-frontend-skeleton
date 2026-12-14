<script setup lang="ts">
import { useForm } from 'vee-validate';
import { ref } from 'vue';
import { ApiError, defaultMessage } from '../../api/api-error.ts';
import { useAppContext } from '../../core/context.ts';
import { passwordSchema } from '../../forms/schemas.ts';
import { applyServerError } from '../../forms/server-errors.ts';
import { zodTypedSchema } from '../../forms/zodTypedSchema.ts';
import { useChangePassword } from '../../query/hooks/index.ts';
import FormField from '../app/FormField.vue';
import { Alert, AlertDescription } from '../ui/alert/index.ts';
import { Button } from '../ui/button/index.ts';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card/index.ts';
import { Input } from '../ui/input/index.ts';

/**
 * 비밀번호 변경 — 성공하면 서버가 모든 세션을 폐기하므로 세션을 정리하고 로그인 화면으로 간다.
 * 변경 401 뒤 동일 토큰의 사용자 확인이 성공하면 현재 비밀번호만 비운다.
 */
const app = useAppContext();
const change = useChangePassword();
const serverError = ref<string | null>(null);

const { defineField, errors, handleSubmit, isSubmitting, setFieldError, setFieldValue } = useForm({
	validationSchema: zodTypedSchema(passwordSchema),
	initialValues: { currentPassword: '', newPassword: '', newPasswordConfirm: '' }
});
const [currentPassword] = defineField('currentPassword');
const [newPassword] = defineField('newPassword');
const [newPasswordConfirm] = defineField('newPasswordConfirm');

const submit = handleSubmit(async (values) => {
	serverError.value = null;
	try {
		await change.mutateAsync({
			currentPassword: values.currentPassword,
			newPassword: values.newPassword
		});
	} catch (error) {
		if (error instanceof ApiError && error.status === 401)
			setFieldValue('currentPassword', '', false);
		serverError.value = applyServerError(
			setFieldError,
			error,
			['currentPassword', 'newPassword'],
			defaultMessage(500)
		);
		return;
	}
	// 서버가 모든 세션을 폐기했다 — 정리(던지지 않음) 후 안내와 함께 로그인 화면으로 간다.
	app.endSession();
	await app.navigate('/login?reason=password-changed', { replace: true });
});

function onSubmit(event: Event) {
	if (!isSubmitting.value) void submit(event);
}
</script>

<template>
	<Card class="max-w-md">
		<CardHeader><CardTitle>비밀번호 변경</CardTitle></CardHeader>
		<CardContent class="flex flex-col gap-4">
			<Alert v-if="serverError" variant="destructive" role="alert">
				<AlertDescription>{{ serverError }}</AlertDescription>
			</Alert>
			<form class="flex flex-col gap-4" novalidate @submit.prevent="onSubmit">
				<FormField id="currentPassword" label="현재 비밀번호" :error="errors.currentPassword">
					<Input
						id="currentPassword"
						v-model="currentPassword"
						name="currentPassword"
						type="password"
						autocomplete="current-password"
						:aria-invalid="errors.currentPassword ? 'true' : undefined"
						:disabled="isSubmitting"
					/>
				</FormField>
				<FormField id="newPassword" label="새 비밀번호" :error="errors.newPassword" hint="8~100자">
					<Input
						id="newPassword"
						v-model="newPassword"
						name="newPassword"
						type="password"
						autocomplete="new-password"
						:aria-invalid="errors.newPassword ? 'true' : undefined"
						:disabled="isSubmitting"
					/>
				</FormField>
				<FormField
					id="newPasswordConfirm"
					label="새 비밀번호 확인"
					:error="errors.newPasswordConfirm"
				>
					<Input
						id="newPasswordConfirm"
						v-model="newPasswordConfirm"
						name="newPasswordConfirm"
						type="password"
						autocomplete="new-password"
						:aria-invalid="errors.newPasswordConfirm ? 'true' : undefined"
						:disabled="isSubmitting"
					/>
				</FormField>
				<Button type="submit" class="self-end" :disabled="isSubmitting">
					{{ isSubmitting ? '변경 중…' : '변경' }}
				</Button>
			</form>
		</CardContent>
	</Card>
</template>
