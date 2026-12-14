import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import vue from 'eslint-plugin-vue';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import globals from 'globals';
import { fileURLToPath } from 'node:url';
import ts from 'typescript-eslint';

const gitignorePath = fileURLToPath(new URL('./.gitignore', import.meta.url));

// 계약 lint 규칙의 검사 단위. 예외 파일은 필요한 단위만 뺀다.
const QUERY_KEY_MESSAGE = '쿼리 키는 app/query/keys.ts 의 queryKeys 로만 만든다.';
const CONFIG_MESSAGE = '설정은 config/application-<profile>.yml(appConfig.profile)에서만 온다.';
const LOCAL_STORAGE_MESSAGE = '토큰·세션을 localStorage 에 두지 않는다.';
const DATE_MESSAGE = '날짜는 app/date 모듈로만 다룬다.';
const RUNTIME_CONFIG_MESSAGE =
	'runtimeConfig 는 NUXT_* 환경변수로 덮어써진다 — 프로파일은 useProfileConfig 로 읽는다.';
const LITERAL_QUERY_KEY = [
	"Property[key.name='queryKey'] > ArrayExpression",
	"Property[key.value='queryKey'] > ArrayExpression",
	"Property[key.name='queryKey'] > TSAsExpression > ArrayExpression",
	"Property[key.value='queryKey'] > TSAsExpression > ArrayExpression"
].map((selector) => ({ selector, message: QUERY_KEY_MESSAGE }));
const IMPORT_META_ENV = [
	{
		selector: "MemberExpression[object.type='MetaProperty'][property.name='env']",
		message: CONFIG_MESSAGE
	}
];
const PROCESS_ENV = [
	{
		selector: "MemberExpression[object.name='process'][property.name='env']",
		message: CONFIG_MESSAGE
	}
];
const DAYJS_PATH = { name: 'dayjs', message: DATE_MESSAGE };
const DAYJS_SUBPATH = { group: ['dayjs/*'], message: DATE_MESSAGE };
const RUNTIME_CONFIG = ['#imports', '#app', 'nuxt/app'].map((name) => ({
	name,
	importNames: ['useRuntimeConfig'],
	message: RUNTIME_CONFIG_MESSAGE
}));

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	js.configs.recommended,
	ts.configs.recommendedTypeChecked,
	vue.configs['flat/recommended'],
	prettier,
	{
		languageOptions: {
			parserOptions: {
				projectService: true,
				parser: ts.parser,
				extraFileExtensions: ['.vue']
			},
			globals: { ...globals.browser, ...globals.node }
		},
		rules: {
			// typescript-eslint 는 TypeScript 프로젝트에서 no-undef 를 끄라고 권한다.
			'no-undef': 'off'
		}
	},
	// ── 계약 lint 규칙(CLAUDE.md 「프론트 공통 규약」) ─────────────────────────────
	// 예외 파일은 그 파일이 허용받는 검사만 끈다 — 나머지 계약 검사는 그대로 둔다.
	{
		files: ['**/*.{ts,js,mjs,vue}'],
		rules: {
			// key 없는 목록은 중복·순서 오류로 목록 블록 전체가 깨진다.
			'vue/require-v-for-key': 'error',
			'vue/valid-v-for': 'error', // 컴포넌트 반복의 key 누락은 이 규칙이 잡는다
			'no-restricted-syntax': ['error', ...LITERAL_QUERY_KEY, ...IMPORT_META_ENV, ...PROCESS_ENV],
			'no-restricted-globals': ['error', { name: 'localStorage', message: LOCAL_STORAGE_MESSAGE }],
			'no-restricted-properties': [
				'error',
				...['window', 'globalThis', 'self'].map((object) => ({
					object,
					property: 'localStorage',
					message: LOCAL_STORAGE_MESSAGE
				}))
			],
			'no-restricted-imports': [
				'error',
				{ paths: [DAYJS_PATH, ...RUNTIME_CONFIG], patterns: [DAYJS_SUBPATH] }
			]
		}
	},
	{
		// 키 팩토리 자신은 리터럴 키를 만든다.
		files: ['app/query/keys.ts'],
		rules: { 'no-restricted-syntax': ['error', ...IMPORT_META_ENV, ...PROCESS_ENV] }
	},
	{
		// dayjs 초기화는 날짜 모듈 한 곳에서만 한다.
		files: ['app/date/index.ts'],
		rules: { 'no-restricted-imports': ['error', { paths: RUNTIME_CONFIG }] }
	},
	{
		// Playwright 의 CI 판정만 process.env 를 읽는다.
		files: ['playwright.config.ts'],
		rules: { 'no-restricted-syntax': ['error', ...LITERAL_QUERY_KEY, ...IMPORT_META_ENV] }
	},
	{
		// 한 단어 이름을 허용하는 컴포넌트 — Nuxt 가 파일 이름으로 쓰는 것(라우트·레이아웃·오류 화면)과 계약 이름 <Can>.
		files: [
			'app/pages/**/*.vue',
			'app/layouts/*.vue',
			'app/error.vue',
			'app/app.vue',
			'app/components/app/Can.vue'
		],
		rules: { 'vue/multi-word-component-names': 'off' }
	},
	{
		// shadcn-vue CLI 가 만들고 갱신하는 벤더 코드 — 엄격 타입 규칙과 이름 규칙을 적용하지 않는다.
		files: ['app/components/ui/**'],
		rules: {
			'vue/multi-word-component-names': 'off',
			'vue/require-default-prop': 'off',
			'@typescript-eslint/no-unnecessary-type-assertion': 'off',
			'@typescript-eslint/no-base-to-string': 'off',
			'@typescript-eslint/no-unsafe-argument': 'off',
			'@typescript-eslint/no-unsafe-assignment': 'off',
			'@typescript-eslint/no-unsafe-call': 'off',
			'@typescript-eslint/no-unsafe-member-access': 'off',
			'@typescript-eslint/no-unsafe-return': 'off'
		}
	}
);
