// @ts-check
// pnpm install(prepare) 때 git 훅(lefthook)을 설치한다.
// 이 디렉터리가 git 저장소의 루트일 때만 설치한다 — 복사 직후(저장소 아님)나 다른 저장소 아래에 복사한 경우는 건너뛴다.
// 두 프론트 스켈레톤이 글자 단위로 같게 둔다.
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';

function isRepositoryRoot() {
	try {
		const top = execFileSync('git', ['rev-parse', '--show-toplevel'], {
			encoding: 'utf8',
			stdio: ['ignore', 'pipe', 'ignore']
		}).trim();
		return realpathSync(top) === realpathSync(process.cwd());
	} catch {
		return false;
	}
}

if (isRepositoryRoot()) {
	execFileSync('pnpm', ['exec', 'lefthook', 'install'], { stdio: 'inherit' });
} else {
	console.log(
		'이 디렉터리가 git 저장소 루트가 아니라 커밋 훅 설치를 건너뛴다(git init 뒤 pnpm install 을 다시 실행한다).'
	);
}
