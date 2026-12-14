import { expect, test } from 'vitest';
import { z } from 'zod';
import { passwordSchema } from '../../app/forms/schemas.ts';
import { zodTypedSchema } from '../../app/forms/zodTypedSchema.ts';

// Vue 레포 전용 — vee-validate 어댑터(계약 케이스 목록에 넣지 않는다).

test('zodTypedSchema 성공하면 변환된 값과 빈 오류', async () => {
	const schema = zodTypedSchema(z.object({ age: z.coerce.number() }));
	expect(await schema.parse({ age: '3' })).toEqual({ value: { age: 3 }, errors: [] });
});

test('zodTypedSchema 실패는 경로별로 묶는다(중첩 경로 포함)', async () => {
	const schema = zodTypedSchema(
		z.object({
			name: z.string().min(1, '이름은 필수').max(3, '3자 이하'),
			address: z.object({ city: z.string().min(1, '도시는 필수') })
		})
	);
	const result = await schema.parse({ name: '', address: { city: '' } });
	expect(result.value).toBeUndefined();
	expect(result.errors).toEqual([
		{ path: 'name', errors: ['이름은 필수'] },
		{ path: 'address.city', errors: ['도시는 필수'] }
	]);
});

test('zodTypedSchema 교차 필드 refine 은 그 경로의 필드 오류다(비밀번호 확인)', async () => {
	const schema = zodTypedSchema(passwordSchema);
	const result = await schema.parse({
		currentPassword: 'current',
		newPassword: 'NewPass@1234',
		newPasswordConfirm: 'NewPass@9999'
	});
	expect(result.errors).toEqual([
		{ path: 'newPasswordConfirm', errors: ['새 비밀번호와 같지 않습니다'] }
	]);
});

test('zodTypedSchema describe 는 optional 이 아닌 필드를 필수로 본다', () => {
	const schema = zodTypedSchema(
		z.object({ name: z.string(), memo: z.string().optional(), nested: z.object({ a: z.string() }) })
	);
	expect(schema.describe?.('name')).toEqual({ required: true, exists: true });
	expect(schema.describe?.('memo')).toEqual({ required: false, exists: true });
	expect(schema.describe?.('nested.a')).toEqual({ required: true, exists: true });
	// @ts-expect-error 스키마에 없는 경로
	expect(schema.describe?.('nope')).toEqual({ required: false, exists: false });
	// @ts-expect-error 프로토타입 키
	expect(schema.describe?.('toString')).toEqual({ required: false, exists: false });
});
