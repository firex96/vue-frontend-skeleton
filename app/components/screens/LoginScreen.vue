<script setup lang="ts">
import { onUnmounted } from 'vue';
import type { Challenge } from '../../auth/sign-in.ts';
import { ApiError } from '../../api/api-error.ts';
import { useForm } from 'vee-validate';
import { computed, ref } from 'vue';
import { returnPathFrom } from '../../auth/guard.ts';
import { useAppContext } from '../../core/context.ts';
import MfaForm from './MfaForm.vue';
import { loginSchema, type MfaFields } from '../../forms/schemas.ts';
import { applyServerError } from '../../forms/server-errors.ts';
import { zodTypedSchema } from '../../forms/zodTypedSchema.ts';
import FormField from '../app/FormField.vue';
import { Alert, AlertDescription } from '../ui/alert/index.ts';
import { Button } from '../ui/button/index.ts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card/index.ts';
import { Input } from '../ui/input/index.ts';

/** 로그인 — 성공하면 토큰을 보관하고 사용자 정보를 채운 뒤 복귀 경로로 간다. */
const props = defineProps<{ appName: string; url: { search: string; origin: string } }>();

const app = useAppContext();
const serverError = ref<string | null>(null);

const { defineField, errors, handleSubmit, isSubmitting, setFieldError, setFieldValue } = useForm({
	validationSchema: zodTypedSchema(loginSchema),
	initialValues: { loginId: '', password: '' }
});
const [loginId] = defineField('loginId');
const [password] = defineField('password');

const submit = handleSubmit(async (values) => {
	serverError.value = null;
	try {
		const next = await app.signIn(
			{ loginId: values.loginId, password: values.password },
			attempt.signal
		);
		if (next) {
			if (!attempt.signal.aborted) {
				setFieldValue('password', '', false);
				begin(next);
			}
			return;
		}
		// 로그인이 끝나면 세션 게이트가 이 화면을 내린다 — 이동은 화면이 내려간 뒤에도 한다.
		await app.navigate(returnPathFrom(props.url), { replace: true });
	} catch (error) {
		setFieldValue('password', '', false); // 비우기만 하고 다시 검증하지 않는다(서버 오류를 지우지 않는다)
		serverError.value =
			error instanceof ApiError && error.status === 403
				? '접근이 거부되었습니다'
				: applyServerError(setFieldError, error, ['loginId', 'password'], '로그인하지 못했습니다');
	}
});

// 제출 중에는 다시 제출하지 않는다(버튼 비활성은 다음 렌더부터라 연타를 여기서 막는다).
function onSubmit(event: Event) {
	if (!isSubmitting.value) void submit(event);
}

const passwordChanged = computed(
	() => new URLSearchParams(props.url.search).get('reason') === 'password-changed'
);

let attempt = new AbortController();
let timer: number | undefined;
const challenge = ref<Challenge | null>(null);

function cancel() {
	attempt.abort();
	window.clearTimeout(timer);
}
onUnmounted(cancel);

function restart(message: string | null = null) {
	cancel();
	attempt = new AbortController();
	challenge.value = null;

	serverError.value = message;
}
function begin(next: Challenge) {
	challenge.value = next;

	timer = window.setTimeout(
		() => restart('인증 시간이 지났습니다. 다시 로그인해 주세요.'),
		Math.max(0, next.deadline - Date.now())
	);
}
async function confirmCode(fields: MfaFields) {
	if (!challenge.value || !challenge.value.methods.includes(fields.method)) return;
	serverError.value = null;
	const { signal } = attempt;
	try {
		await app.signIn({ challenge: challenge.value, ...fields }, signal);
		await app.navigate(returnPathFrom(props.url), { replace: true });
	} catch (error) {
		if (signal.aborted) return;

		if (error instanceof ApiError) {
			if (error.status === 403) return restart('접근이 거부되었습니다');
			if (error.status === 423) return restart('계정이 잠겼습니다. 잠시 후 다시 로그인해 주세요.');
			if (['MFA002', 'AUTH001', 'SESSION_CHANGED', 'STORAGE'].includes(error.code))
				return restart('다시 로그인해 주세요.');
		}
		throw error;
	}
}
</script>

<template>
	<div class="flex min-h-screen items-center justify-center bg-muted">
		<Card class="w-96">
			<CardHeader>
				<CardTitle class="text-xl">로그인</CardTitle>
				<CardDescription>{{ appName }}</CardDescription>
			</CardHeader>
			<CardContent class="flex flex-col gap-4">
				<Alert v-if="passwordChanged">
					<AlertDescription>
						비밀번호가 변경되어 모든 기기에서 로그아웃되었습니다. 새 비밀번호로 로그인하세요.
					</AlertDescription>
				</Alert>
				<Alert v-if="serverError" variant="destructive" role="alert">
					<AlertDescription>{{ serverError }}</AlertDescription>
				</Alert>
				<MfaForm
					v-if="challenge"
					:methods="challenge.methods"
					:confirm="confirmCode"
					@cancel="restart()"
				/>
				<form v-else class="flex flex-col gap-4" novalidate @submit.prevent="onSubmit">
					<FormField id="loginId" label="로그인 ID" :error="errors.loginId">
						<Input
							id="loginId"
							v-model="loginId"
							name="loginId"
							autocomplete="username"
							:aria-invalid="errors.loginId ? 'true' : undefined"
							:disabled="isSubmitting"
						/>
					</FormField>
					<FormField id="password" label="비밀번호" :error="errors.password">
						<Input
							id="password"
							v-model="password"
							name="password"
							type="password"
							autocomplete="current-password"
							:aria-invalid="errors.password ? 'true' : undefined"
							:disabled="isSubmitting"
						/>
					</FormField>
					<Button type="submit" class="w-full" :disabled="isSubmitting">
						{{ isSubmitting ? '로그인 중…' : '로그인' }}
					</Button>
				</form>
			</CardContent>
		</Card>
	</div>
</template>
