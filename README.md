# Vue 3 · Nuxt 4 프론트엔드 스켈레톤

[Spring Boot public-api](https://github.com/firex96/spring-boot-public-api-skeleton)와 연결하는 정적 SPA다. 로그인과 2차 인증, 내 정보, 프로필 수정, 비밀번호 변경, 세션 목록, 상품 조회, 그룹별 메뉴와 중첩 모달을 예제로 제공한다.

## 시작하기

템플릿의 소스만 새 디렉터리에 복사하고 `git init -b main`으로 시작한다. `package.json`의 이름과 각 `config/application-*.yml`의 앱 이름과 API 주소를 프로젝트에 맞춘다. `private: true`는 npm 게시를 방지한다.

Node 24와 pnpm 12.15.0을 사용한다. 백엔드는 별도 터미널에서 공개 API 저장소의 해당 리비전 README에 명시된 JDK와 Docker Compose를 사용해 local 프로필로 실행한다. `MFA_SECRET_ENCRYPTION_KEY`는 백엔드 전용으로 저장소 밖에 보관하고 같은 DB를 쓸 때는 유지한다.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm dev
```

개발 서버는 http://localhost:4120, API는 http://localhost:8080 이다. 로컬 API에서 화면 출처에 대한 CORS를 허용해야 한다. 상품이 없는 DB에서 상세 조회는 없음 안내를 표시한다. 관리자 메뉴는 ADMIN 그룹용이다. 실제 인가는 서버가 담당한다.

## 검증과 배포

- `pnpm verify`로 린트, 포맷, 타입, 단위·브라우저 컴포넌트 테스트와 로컬 빌드를 검사한다.
- `pnpm preview`로 빌드 결과를 http://localhost:4121 에서 확인한다. `pnpm test:e2e` 전에는 프리뷰를 종료한다. E2E는 로컬 API와 테스트 시드가 있는 전용 DB를 사용한다. 새 계정을 생성하며 테스트 데이터가 남는다.
- `pnpm build:local`, `pnpm build:dev`, `pnpm build:staging`, `pnpm build:prod` 중 하나를 선택한다. 지정한 프로필의 값은 브라우저에 공개된다. 비밀값을 넣지 않는다. 배포 전 `example.invalid` 주소를 HTTPS API로 교체하고 정적 호스트에서 `.output/public`의 `index.html`로 SPA 경로를 폴백한다.
- GitHub Actions는 외부 액션을 전체 커밋 SHA로 고정하고 릴리스 버전을 주석으로 남긴다. main 푸시와 PR에서 검증과 운영용 빌드 후 고정한 백엔드 리비전으로 E2E를 실행한다. 별도 Compose 프로젝트와 일회용 키를 쓰고 종료 시 해당 볼륨을 정리한다. 자동 배포는 없다.

[계약 테스트](tests/contract-cases.md)와 [개발 규약](.claude/rules/conventions.md)을 함께 관리한다.
