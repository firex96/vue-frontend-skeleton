import { useAppConfig } from '#imports';
import type { AppConfig } from './profile-schema.ts';

/**
 * 빌드 때 고른 프로파일의 설정(nuxt.config 가 appConfig.profile 에 넣는다). 런타임에 바뀌지 않는다.
 * app config 는 번들에 그대로 들어가고 환경변수로 덮어쓸 수 없다.
 */
export function useProfileConfig(): AppConfig {
	return useAppConfig().profile;
}
