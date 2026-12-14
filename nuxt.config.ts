import { readFileSync } from 'node:fs';
import { useNuxt } from '@nuxt/kit';
import tailwindcss from '@tailwindcss/vite';
import { parseProfile } from './app/config/profile-schema.ts';
import { requireProfile, UNSET_PROFILE } from './app/config/profile-required.ts';

/** `--envName` 으로 고를 수 있는 프로파일. */
const PROFILES: readonly string[] = ['local', 'dev', 'staging', 'prod'];

export default defineNuxtConfig({
	// CSR 전용 SPA — 정적 산출물(nuxi generate)을 내고 모든 경로는 index.html 로 폴백한다.
	ssr: false,
	compatibilityDate: '2026-12-01',
	// 자동 import 를 쓰지 않는다 — 모든 의존성을 명시적으로 import 한다(컴포넌트 테스트가 Nuxt 없이 돈다).
	imports: { autoImport: false },
	components: { dirs: [] },
	css: ['~/assets/css/main.css'],
	vite: { plugins: [tailwindcss()] },
	appConfig: { profile: UNSET_PROFILE },
	modules: [
		// `--envName <profile>` 으로 고른 프로파일의 YAML 하나만 읽어 검증하고 appConfig.profile 에 넣는다.
		// 프로파일 이름이 아니면(--envName 없음 → development·production) 읽지 않는다.
		// runtimeConfig 는 쓰지 않는다 — Nuxt 가 NUXT_* 환경변수로 덮어쓰는 통로라 「설정은 YAML 에서만」 계약을 깬다.
		(_options, nuxt) => {
			const name = nuxt.options.envName;
			if (!PROFILES.includes(name)) return;
			nuxt.options.appConfig.profile = parseProfile(
				readFileSync(new URL(`./config/application-${name}.yml`, import.meta.url), 'utf8'),
				name === 'local'
			);
		}
	],
	devServer: {
		host: 'localhost',
		port: 4120
	},
	typescript: {
		strict: true,
		tsConfig: { include: ['../tests/**/*'] },
		nodeTsConfig: {
			include: [
				'../vitest.config.ts',
				'../playwright.config.ts',
				'../eslint.config.mjs',
				'../prettier.config.mjs',
				'../scripts/**/*'
			]
		}
	},
	hooks: {
		// 프로파일 없는 빌드(`nuxi generate`)는 실제 빌드가 시작될 때 실패시킨다(nuxi prepare·typecheck 는 막지 않는다).
		'build:before'() {
			const nuxt = useNuxt();
			if (nuxt.options._prepare) return; // nuxi prepare·typecheck 도 이 훅을 부른다
			requireProfile(nuxt.options.appConfig.profile);
		}
	}
});
