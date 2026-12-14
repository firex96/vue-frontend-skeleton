import type { AppConfig } from './profile-schema.ts';

export const PROFILE_REQUIRED = '프로파일을 지정하세요: pnpm build:<local|dev|staging|prod>';

/** 프로파일 없이(`--envName` 없이) 빌드하면 비어 있는 설정. */
export const UNSET_PROFILE: AppConfig = { app: { name: '' }, api: { baseUrl: '' } };

/** 빌드 시작 때 부른다 — 프로파일이 골라지지 않았으면 실패한다. */
export function requireProfile(config: AppConfig): void {
	if (!config.api.baseUrl) throw new Error(PROFILE_REQUIRED);
}
