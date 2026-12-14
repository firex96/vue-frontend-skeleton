# 규약

이 레포의 코딩 규약이다. 「프론트 공통 규약」 절은 `CLAUDE.md` 의 같은 절과 같은 문장이며 형제 레포 svelte-frontend-skeleton 과 글자 단위로 같다.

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
