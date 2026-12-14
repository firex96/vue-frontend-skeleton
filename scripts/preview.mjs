// @ts-check
// 정적 빌드 산출물을 로컬 HTTP 로 서빙한다(e2e 대상). 모든 경로는 index.html 로 폴백한다.
// 사용법: node scripts/preview.mjs <산출물 디렉터리> <호스트> <포트>
// 두 프론트 스켈레톤이 글자 단위로 같게 둔다 — 호스트·포트는 package.json 이 넘긴다.
import { createServer } from 'node:http';
import sirv from 'sirv';

const [dir, host, port] = process.argv.slice(2);
if (!dir || !host || !port) {
	console.error('사용법: node scripts/preview.mjs <산출물 디렉터리> <호스트> <포트>');
	process.exit(2);
}

const serve = sirv(dir, { single: true, etag: true });
createServer((request, response) => serve(request, response)).listen(
	Number(port),
	'localhost',
	() => console.log(`preview: http://${host}:${port}`)
);
