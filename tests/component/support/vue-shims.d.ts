// ESLint(typescript-eslint)의 TypeScript 서버는 .vue 파일을 해석하지 못한다 — 테스트의 .vue import 를 컴포넌트로 본다.
// 타입 검사(nuxi typecheck = vue-tsc)는 실제 .vue 파일을 해석하므로 이 선언을 쓰지 않는다.
declare module '*.vue' {
	import type { DefineComponent } from 'vue';
	const component: DefineComponent;
	export default component;
}
