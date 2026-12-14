# 프론트엔드 스켈레톤

시작 방법과 로컬 서버 설정은 [README](README.md), 구조와 명령은 [CLAUDE.md](CLAUDE.md), 공통 규약은 [개발 규약](.claude/rules/conventions.md)을 따른다.
공통 API·인증·라우트·테스트 계약을 바꾸면 Vue와 Svelte에 동시에 반영한다. 테스트 ID를 계약 목록에 기록한다.
Node 24와 pnpm 12.15.0으로 `pnpm verify`와 `pnpm build:prod`를 실행한다. API 연동은 전용 로컬 public-api에서 `pnpm test:e2e`로 확인한다.
