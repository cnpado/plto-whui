// 시험(*.test.ts)이 쓰는 Node 내장 모듈의 최소 타입. @types/node를 들이지 않으려고 쓰는 부분만 둔다.
declare module "node:test" {
  export function test(name: string, fn: () => void | Promise<void>): void
}

declare module "node:assert/strict" {
  interface Assert {
    (value: unknown, message?: string): asserts value
    equal<T>(actual: unknown, expected: T, message?: string): asserts actual is T
    deepEqual(actual: unknown, expected: unknown, message?: string): void
    rejects(block: Promise<unknown>, error?: RegExp, message?: string): Promise<void>
    throws(block: () => unknown, error?: RegExp, message?: string): void
    fail(message?: string): never
  }
  const assert: Assert
  export default assert
}

declare module "node:fs" {
  export function readFileSync(path: string, encoding: "utf8"): string
}

declare module "node:sqlite" {
  export class DatabaseSync { constructor(path: string) }
}
