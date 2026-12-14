import { z } from 'zod';

// 폼 검증 스키마 — 제약은 public-api DTO 와 같게 둔다(LoginRequestDto · UserProfileUpdateDto · ChangePasswordRequestDto).

// 입력 원문을 바꾸지 않는다(백엔드는 원문을 비교·저장한다). 공백만 있는 값만 거부한다(@NotBlank).
const required = (message: string) =>
	z.string().refine((value) => value.trim().length > 0, message);

export const loginSchema = z.object({
	loginId: required('로그인 ID는 필수입니다'),
	password: required('비밀번호는 필수입니다')
});

export const mfaSchema = z.object({
	method: z.enum(['totp', 'recovery']),
	code: required('코드는 필수입니다')
});
export type MfaFields = z.infer<typeof mfaSchema>;

export const profileSchema = z.object({
	name: z.string().max(100, '이름은 100자 이하여야 합니다'),
	nickname: z.string().max(100, '닉네임은 100자 이하여야 합니다'),
	phone: z.string().max(20, '전화번호는 20자 이하여야 합니다')
});

export const passwordSchema = z
	.object({
		currentPassword: required('현재 비밀번호는 필수입니다'),
		newPassword: required('새 비밀번호는 필수입니다').refine(
			(value) => value.length >= 8 && value.length <= 100,
			'비밀번호는 8자 이상 100자 이하여야 합니다'
		),
		newPasswordConfirm: z.string()
	})
	.refine((value) => value.newPassword === value.newPasswordConfirm, {
		path: ['newPasswordConfirm'],
		message: '새 비밀번호와 같지 않습니다'
	});

export type LoginForm = z.infer<typeof loginSchema>;
export type ProfileForm = z.infer<typeof profileSchema>;
export type PasswordForm = z.infer<typeof passwordSchema>;
