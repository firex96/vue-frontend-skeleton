import type { TypedSchema, TypedSchemaError } from 'vee-validate';
import { z } from 'zod';

function fieldAt(schema: z.ZodType, path: string): z.ZodType | undefined {
	let current: z.ZodType | undefined = schema;
	for (const key of path.split('.')) {
		if (!(current instanceof z.ZodObject)) return undefined;
		const shape = current.shape as Record<string, z.ZodType>;
		if (!Object.hasOwn(shape, key)) return undefined; // toString 같은 프로토타입 키는 필드가 아니다
		current = shape[key];
	}
	return current;
}

/**
 * zod 4 스키마 → vee-validate TypedSchema(vee-validate 4.15 의 공식 어댑터는 zod 4 를 받지 못한다).
 * 실패하면 이슈를 경로(`a.b`)별로 묶는다. 교차 필드 refine 의 path 도 그 필드 오류가 된다.
 */
export function zodTypedSchema<S extends z.ZodType>(
	schema: S
): TypedSchema<z.input<S>, z.output<S>> {
	return {
		__type: 'VVTypedSchema',
		async parse(values) {
			const result = await schema.safeParseAsync(values);
			if (result.success) return { value: result.data, errors: [] };
			const grouped = new Map<string, string[]>();
			for (const issue of result.error.issues) {
				const path = issue.path.map(String).join('.');
				grouped.set(path, [...(grouped.get(path) ?? []), issue.message]);
			}
			const errors: TypedSchemaError[] = [...grouped].map(([path, messages]) => ({
				path,
				errors: messages
			}));
			return { errors };
		},
		describe(path) {
			if (!path) return {};
			const field = fieldAt(schema, path);
			if (!field) return { required: false, exists: false };
			return { required: !field.safeParse(undefined).success, exists: true };
		}
	};
}
