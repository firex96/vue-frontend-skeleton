/**
 * 진행 중인 작업을 세션 세대별로 공유한다. 같은 세대의 동시 호출은 실행 하나를 함께 기다리고,
 * 세대가 바뀌면(로그인·정리) 새로 실행한다 — 이전 세션의 작업을 새 세션이 넘겨받지 않는다.
 */
export function sharePerGeneration<T>(
	generation: () => number,
	run: () => Promise<T>
): () => Promise<T> {
	let inFlight: { generation: number; promise: Promise<T> } | null = null;
	return () => {
		const current = generation();
		if (inFlight?.generation === current) return inFlight.promise;
		const entry = {
			generation: current,
			promise: run().finally(() => {
				if (inFlight === entry) inFlight = null;
			})
		};
		inFlight = entry;
		return entry.promise;
	};
}
