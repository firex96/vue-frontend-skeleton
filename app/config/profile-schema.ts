import { parse } from 'yaml';
import { z } from 'zod';

/** 프로파일 YAML(config/application-<profile>.yml)의 형식. 알 수 없는 키는 거부한다. */
const profileSchema = (local: boolean) =>
	z.strictObject({
		app: z.strictObject({
			name: z.string().min(1)
		}),
		api: z.strictObject({
			'base-url': z
				.url()
				.refine((value) => {
					if (local && value === 'http://localhost:8080') return true;
					const url = URL.parse(value);
					return (
						url?.protocol === 'https:' && !url.username && !url.password && !/[?#]/.test(value)
					);
				}, '올바른 HTTPS 주소가 필요합니다')
				.refine((value) => !value.endsWith('/'), '끝에 / 를 두지 않는다')
		})
	});

/** 앱이 쓰는 설정. 빌드 때 프로파일 하나로 고정된다. */
export type AppConfig = {
	app: { name: string };
	api: { baseUrl: string };
};

/** 프로파일 YAML 을 검증해 AppConfig 로 바꾼다. 실패하면 키 경로가 든 Error. */
export function parseProfile(yamlText: string, local = false): AppConfig {
	const result = profileSchema(local).safeParse(parse(yamlText));
	if (!result.success) {
		const detail = result.error.issues
			.map((issue) => {
				const keys =
					'keys' in issue && Array.isArray(issue.keys) ? ` (${issue.keys.join(', ')})` : '';
				return `${issue.path.join('.') || '(최상위)'}: ${issue.message}${keys}`;
			})
			.join('; ');
		throw new Error(`프로파일 설정 오류 — ${detail}`);
	}
	return { app: { name: result.data.app.name }, api: { baseUrl: result.data.api['base-url'] } };
}
