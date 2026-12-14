<script setup lang="ts">
import { useForm } from 'vee-validate';
import { ref, watch } from 'vue';
import { defaultMessage } from '../../api/api-error.ts';
import { profileSchema, type ProfileForm } from '../../forms/schemas.ts';
import { applyServerError } from '../../forms/server-errors.ts';
import { zodTypedSchema } from '../../forms/zodTypedSchema.ts';
import { useUpdateProfile } from '../../query/hooks/index.ts';
import type { UserProfile } from '../../query/hooks/types.ts';
import FormField from '../app/FormField.vue';
import { Alert, AlertDescription } from '../ui/alert/index.ts';
import { Button } from '../ui/button/index.ts';
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from '../ui/dialog/index.ts';
import { Input } from '../ui/input/index.ts';

/**
 * 프로필 수정 모달 — 열릴 때 서버 값으로 시드한다(닫을 때 리셋에 의존하지 않는다).
 * 세 필드를 항상 보낸다. 백엔드는 null 을 "바꾸지 않음" 으로 보므로 비운 값은 빈 문자열로 보낸다.
 */
const props = defineProps<{ profile: UserProfile }>();
const open = defineModel<boolean>('open', { default: false });

const update = useUpdateProfile();
let opened = 0;
const serverError = ref<string | null>(null);

const seed = (value: UserProfile): ProfileForm => ({
	name: value.name ?? '',
	nickname: value.nickname ?? '',
	phone: value.phone ?? ''
});

const { defineField, errors, handleSubmit, isSubmitting, resetForm, setFieldError } = useForm({
	validationSchema: zodTypedSchema(profileSchema),
	initialValues: seed(props.profile)
});
const [name] = defineField('name');
const [nickname] = defineField('nickname');
const [phone] = defineField('phone');

// 닫힘 → 열림 전환에서만 시드한다 — 직전에 입력하다 닫은 값이 남지 않고,
// 열려 있는 동안 서버 값이 다시 조회돼도 작성 중인 입력을 덮어쓰지 않는다.
watch(open, (isOpen, wasOpen) => {
	if (!isOpen || wasOpen) return;
	opened++;
	serverError.value = null;
	resetForm({ values: seed(props.profile) });
});

const submit = handleSubmit(async (values) => {
	const epoch = opened;
	serverError.value = null;
	try {
		await update.mutateAsync(values);
		if (epoch !== opened) return;
		open.value = false;
	} catch (error) {
		if (epoch !== opened) return;
		serverError.value = applyServerError(
			setFieldError,
			error,
			['name', 'nickname', 'phone'],
			defaultMessage(500)
		);
	}
});

function onSubmit(event: Event) {
	if (!isSubmitting.value) void submit(event);
}
</script>

<template>
	<Dialog v-model:open="open">
		<DialogContent class="sm:max-w-md">
			<DialogHeader><DialogTitle>프로필 수정</DialogTitle></DialogHeader>
			<Alert v-if="serverError" variant="destructive" role="alert">
				<AlertDescription>{{ serverError }}</AlertDescription>
			</Alert>
			<form class="flex flex-col gap-4" novalidate @submit.prevent="onSubmit">
				<FormField id="profile-name" label="이름" :error="errors.name">
					<Input
						id="profile-name"
						v-model="name"
						name="name"
						:aria-invalid="errors.name ? 'true' : undefined"
						:disabled="isSubmitting"
					/>
				</FormField>
				<FormField id="profile-nickname" label="닉네임" :error="errors.nickname">
					<Input
						id="profile-nickname"
						v-model="nickname"
						name="nickname"
						:aria-invalid="errors.nickname ? 'true' : undefined"
						:disabled="isSubmitting"
					/>
				</FormField>
				<FormField id="profile-phone" label="전화번호" :error="errors.phone">
					<Input
						id="profile-phone"
						v-model="phone"
						name="phone"
						:aria-invalid="errors.phone ? 'true' : undefined"
						:disabled="isSubmitting"
					/>
				</FormField>
				<DialogFooter>
					<Button type="button" variant="outline" :disabled="isSubmitting" @click="open = false">
						취소
					</Button>
					<Button type="submit" :disabled="isSubmitting">
						{{ isSubmitting ? '저장 중…' : '저장' }}
					</Button>
				</DialogFooter>
			</form>
		</DialogContent>
	</Dialog>
</template>
