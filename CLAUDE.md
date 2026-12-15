# CLAUDE.md

이 레포는 프론트엔드 스켈레톤(Vue 3 + Nuxt 4, CSR 전용 SPA)이다. 파생 프로젝트가 그대로 복제할 레퍼런스 구현이므로, 샘플 코드의 규약 위반은 결함과 같은 등급으로 다룬다.

메타·계획은 SKELETON 워크스페이스(`../SKELETON`)에 있다. 형제 프론트 스켈레톤은 `../svelte-frontend-skeleton` 이다.

## 명령

로컬 백엔드는 체크아웃한 공개 API의 README에 지정된 JDK를 사용한다. CI는 고정된 백엔드 커밋에 맞춰 JDK를 선택한다.

| 할 일             | 명령                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------- |
| 개발 서버         | `pnpm dev` — `http://localhost:4120`, 프로파일 `local`                                                  |
| 빌드              | `pnpm build:local` · `build:dev` · `build:staging` · `build:prod`(`nuxi generate --envName <프로파일>`) |
| 프리뷰            | `pnpm preview` — `.output/public` 을 `http://localhost:4121` 로 서빙                                    |
| 타입 검사         | `pnpm check`(`nuxi typecheck`)                                                                          |
| lint · format     | `pnpm lint` · `pnpm format:check` · `pnpm format`                                                       |
| 테스트            | `pnpm test:unit` · `pnpm test:component`                                                                |
| e2e               | `pnpm test:e2e` — public-api 스켈레톤을 `local` 로 기동한 상태에서.                                     |
| 푸시 전 전체 확인 | `pnpm verify`                                                                                           |

## 구조

| 경로                                                           | 내용                                                                                                                                                                     |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `config/application-<profile>.yml`                             | 프로파일 설정(유일한 설정 출처)                                                                                                                                          |
| `nuxt.config.ts`                                               | `--envName <profile>` 으로 고른 프로파일 YAML 하나를 인라인 모듈이 검증해 `appConfig.profile` 에 넣는다(`runtimeConfig` 는 `NUXT_*` 환경변수로 덮어써지므로 쓰지 않는다) |
| `app/config/`                                                  | 프로파일 스키마 · 프로파일 미지정 판정 · `useProfileConfig`                                                                                                              |
| `app/api/`                                                     | `fetch` 기반 HTTP 클라이언트 · `ApiError` · 헤더 빌더 · API 분류                                                                                                         |
| `app/auth/`                                                    | 토큰 저장소 · 갱신기 · 세션 복원 · 로그인 마무리 · 세션 상태(`session.ts`) · 세션 리셋 · 로그아웃 · 복귀 경로 · 라우트 표·판정 · 가드 목적지                             |
| `app/query/`                                                   | 쿼리 키 팩토리 · QueryClient 기본값 · 레퍼런스 훅(`hooks/`)                                                                                                              |
| `app/date/`                                                    | 날짜 모듈(dayjs 초기화는 여기서만)                                                                                                                                       |
| `app/core/`                                                    | 앱 런타임 조립(`runtime.ts`) · 화면용 컨텍스트(`context.ts`) · 라우터 경로 → 주소 조각(`route-url.ts`) · 경로 식별자(`params.ts`) · 화면 표시 헬퍼(`format.ts`)          |
| `app/components/app/`                                          | 앱 공통 컴포넌트(`AppShell` · `SessionGate` · `FormField` · `QueryState` · `SearchableSelect` · `Can` · `StatusMessage`)                                                 |
| `app/components/screens/`                                      | 레퍼런스 화면(페이지 파일은 이 화면을 렌더만 한다)                                                                                                                       |
| `app/components/ui/` · `app/lib/utils.ts`                      | shadcn-vue CLI 가 만든 컴포넌트(디자인 시스템 목록만)와 `cn`                                                                                                             |
| `app/forms/`                                                   | 폼 zod 스키마 · zod 4 어댑터(`zodTypedSchema`) · 서버 오류 반영(`applyServerError`)                                                                                      |
| `app/plugins/app-runtime.ts` · `app/middleware/auth.global.ts` | 런타임 조립(라우터로 이동) · 라우트 가드                                                                                                                                 |
| `app/pages/` · `app/layouts/`                                  | 파일 기반 라우트 · 레이아웃                                                                                                                                              |
| `scripts/preview.mjs`                                          | localhost HTTP 프리뷰                                                                                                                                                    |
| `tests/unit` · `tests/component` · `tests/e2e`                 | 테스트 3분류                                                                                                                                                             |
| `tests/contract-cases.md`                                      | 두 프론트 스켈레톤 공통 계약 테스트 케이스 목록                                                                                                                          |
| `lefthook.yml` · `scripts/install-hooks.mjs`                   | 커밋 전 훅(스테이징한 파일 lint·format). `pnpm install` 의 `postinstall` 이 이 디렉터리가 git 저장소 루트일 때만 설치한다                                                |
| `.github/workflows/ci.yml`                                     | GitHub Actions 검증·빌드·실제 API E2E (전체 SHA 고정)                                                                                                                    |

- Nuxt 자동 import 를 쓰지 않는다(`imports.autoImport: false`, `components.dirs: []`). 컴포넌트·컴포저블·Nuxt API 는 모두 명시적으로 import 한다(Nuxt API 는 `#imports`·`#app`·`#components`). 화면과 lib 모듈이 Nuxt 없이 컴포넌트 테스트로 돈다.
- Nuxt 진입 계층(`app.vue`·`error.vue`·`layouts/`·`pages/`·`plugins/`·`middleware/`)은 `~/` 별칭으로, 컴포넌트와 TypeScript 모듈은 확장자를 붙인 상대 경로로, 테스트는 상대 경로로 import 한다.
- 세션 상태(`app/auth/session.ts`)는 값을 비공개 `ref` 에 두고 getter 로만 노출한다 — `reactive()` 로 감싸지 않는다(비공개 필드가 프록시에서 깨진다).
- `app/components/ui/**` 는 shadcn-vue CLI 가 만드는 벤더 코드다. 엄격 타입·이름 lint 규칙을 적용하지 않는다(`eslint.config.mjs`). 손으로 고치는 것은 디자인 시스템 토큰에 맞추는 클래스뿐이다(`DialogOverlay`·`DialogScrollContent` 의 `bg-black/50`). 추가는 `pnpm dlx shadcn-vue@2.9.0 add <이름>` 로 하고, 갱신한 뒤 토큰 맞춤을 다시 확인한다.
- 계약 lint 규칙은 `eslint.config.mjs` 의 「계약 lint 규칙」 블록이다 — 리터럴 `queryKey`(키 팩토리 밖) · `localStorage` · `import.meta.env`·`process.env`(Playwright 판정 파일 밖) · `useRuntimeConfig` import · `dayjs` 직접 import(날짜 모듈 밖) · key 없는 `v-for`.
- 폼은 vee-validate 에 자체 zod 4 어댑터(`zodTypedSchema`)를 쓴다(vee-validate 의 공식 어댑터는 zod 3 전용). 제출 중에는 제출 핸들러를 다시 타지 않게 막는다.
- 검색 선택(`SearchableSelect`)은 목록을 직접 거르므로 shadcn `Command`(자체 필터) 대신 reka-ui `Listbox` 로 만든다.
- 라우터 경로(`fullPath`)는 `core/route-url.ts` 의 `routeUrl` 로 나눈다 — `new URL(fullPath, origin)` 은 `//host/...` 경로를 외부 호스트로 읽고 잘못된 호스트 구문에서 예외를 낸다.
- 세션 게이트에는 라우터의 `currentRoute` 를 넘긴다. Nuxt 의 `useRoute()` 는 `<NuxtPage>` 가 페이지를 그린 뒤 바뀌는데, 게이트가 닫혀 있으면 `<NuxtPage>` 가 없어 주소가 갱신되지 않는다.
- 컴포넌트 테스트의 `.vue` import 는 `tests/component/support/vue-shims.d.ts` 가 ESLint 용으로만 선언한다(타입 검사는 실제 파일을 쓴다). Vitest 는 Tailwind 를 처리해 실제 레이아웃으로 돈다.
- 프로파일 없는 빌드는 `build:before` 훅이 실패시킨다. `nuxi prepare`·`nuxi typecheck` 도 이 훅을 부르므로 prepare 단계는 건너뛴다.

## 프론트 공통 규약

svelte-frontend-skeleton 과 vue-frontend-skeleton 이 글자 단위로 같게 두는 절이다(SKELETON `scripts/frontend-contracts.sh` 감시). 규칙을 바꾸면 두 레포를 같은 작업에서 함께 바꾼다.

**렌더링·설정**

- CSR 전용 SPA 다. 정적 빌드 산출물을 내고 모든 경로는 `index.html` 로 폴백한다.
- 설정값은 `config/application-{local,dev,staging,prod}.yml` 에서만 온다. `.env` 파일, `import.meta.env`, `process.env`, 셸 환경변수로 설정값을 넘기지 않는다.
- 프로파일 값은 번들에 공개된다. 비밀값(키·토큰·계정)을 넣지 않는다.
- 빌드는 `pnpm build:<local|dev|staging|prod>` 로만 한다. 프로파일 없는 빌드는 실패한다.
- 로컬은 localhost HTTP를 쓴다. 배포 API는 HTTPS만 허용한다.
- 로그인 202는 메모리에만 보관하고 2차 인증 200 후에만 세션을 만든다. 비밀번호 변경 401은 같은 토큰으로 사용자 상태만 확인한다. 변경 요청은 재전송하지 않는다.
- 새 페이지는 접근 규칙에 등록한다. 미등록 페이지는 거부한다.

**HTTP·인증**

- HTTP 는 `fetch` 기반 클라이언트 하나만 쓴다. 실패는 항상 `ApiError`(`status`·`code`·`message`·`fieldErrors`)로 throw 한다. 정상 값으로 resolve 하지 않는다.
- access 토큰은 메모리에만, refresh 토큰은 `sessionStorage` `skeleton.refresh-token` 에만 둔다. `localStorage`·쿠키에 토큰을 두지 않는다.
- 자동 갱신 대상 API 의 401 은 갱신을 한 번만 시도하고(동시 요청은 갱신 하나를 공유) 원 요청을 한 번 재시도한다. 갱신이 실패하거나 재시도도 401 이면 세션을 정리하고 `/login?redirect=<경로>` 로 간다.
- `/auth/login`·`/auth/login/mfa`·`/auth/refresh`·`/auth/signup` 에는 Bearer 를 붙이지 않는다. `/auth/logout`·`/auth/password/change` 의 401 은 자동 갱신하지 않는다.
- 복귀 경로(`redirect`)는 `/` 로 시작하고, 역슬래시·제어 문자가 없고, 출처가 같을 때만 쓴다. 아니면 `/` 로 간다. 로그인 화면 같은 게스트 전용 경로는 복귀 경로로 쓰지 않는다.
- 로그인 마무리·로그아웃은 시작할 때의 세션 세대를 기억하고, 그사이 세대가 바뀌었으면 결과를 버린다 — 이전 작업이 새 세션을 지우거나 덮어쓰지 않는다. 로그아웃은 중복 호출을 하나로 합친다. 로그인 응답은 런타임에 검증한다.
- 세션 정리는 던지지 않는다. 리셋 함수의 실패는 기록하고, 정리 뒤의 이동을 막지 않는다.
- 세션 정리는 토큰 삭제 → 세션 리셋 레지스트리의 모든 리셋 함수 → 쿼리 캐시 전체 삭제 순서다. 사용자에 묶인 상태를 가진 스토어는 모두 리셋 함수를 등록한다.
- 라우트 접근 규칙은 라우트 표 한 파일에 두고, 판정은 순수 함수 `decideRoute` 다. 판정은 모든 라우트 이동마다 실행한다. 세션 복원 중에는 `SessionGate` 가 로딩만 그리고, 판정이 허용일 때만 화면을 렌더한다.
- 권한 값을 상수로 고정한 stub 을 두지 않는다. 권한 근거는 `/users/me` 의 `groups` 다.

**서버 상태·화면**

- 쿼리 키는 키 팩토리 한 파일에서만 만든다. 다른 파일에 리터럴 `queryKey` 를 두지 않는다. 무효화도 키 팩토리의 키로만 한다.
- 쿼리 훅 입력은 반응형만 받는다. Svelte 는 `() => T`, Vue 는 `Ref<T> | (() => T)` 다. `MaybeRefOrGetter` 는 쓰지 않는다.
- 날짜는 `date` 모듈 하나로만 다룬다. dayjs 를 다른 곳에서 직접 import 하지 않는다. API 날짜는 오프셋 없는 서울 시간이다.
- 모달과 폼은 닫힘 → 열림 전환에서 시드한다. 닫을 때 리셋하는 데 의존하지 않고, 열려 있는 동안 서버 값이 다시 조회돼도 작성 중인 입력을 덮어쓰지 않는다.
- 모달은 `Dialog`, 떠 있는 목록은 `Popover` 만 쓴다. 중첩 모달의 Esc·바깥 클릭은 가장 위 모달만 닫는다.
- 목록의 key 는 서버가 유일성을 보장하는 식별자로만 만든다. 검색으로 고르는 목록은 검색어가 없으면 항목을 렌더하지 않고 결과는 50개까지만 렌더한다.
- 폼 검증 스키마는 zod 이고 제약은 백엔드 DTO 와 같게 둔다. 입력값을 변환하지 않는다(비밀번호의 앞뒤 공백도 그대로 보낸다). 서버 `fieldErrors` 중 폼에 있는 필드는 그 필드에, 붙일 필드가 없으면 `message` 를 폼 위에 표시한다.
- 권한 판정 훅(`usePermission`)도 입력을 반응형으로 받는다.

**테스트·게이트**

- 테스트는 `tests/unit`(node) · `tests/component`(브라우저) · `tests/e2e`(Playwright) 에만 둔다. 계약 케이스를 검증하는 테스트는 이름을 `tests/contract-cases.md` 의 케이스 ID 로 시작한다. 한 레포에만 있는 구현(Vue 의 폼 어댑터·세션 상태 반응성 등)을 고정하는 테스트는 ID 를 붙이지 않는다.
- 커밋 전 pre-commit 훅이 스테이징한 파일에 lint·format 을 돌리고, 푸시 전 `pnpm verify` 를 통과시킨다. GitHub Actions는 검증·운영 빌드·실제 API E2E를 실행한다.

## 미결 항목 처리

- 지적을 "별도 티켓" 으로 미루려면 티켓 식별자·담당·시점을 함께 적는다. 셋 중 하나라도 없으면 지금 처리하거나 사용자에게 판단을 요청한다.
