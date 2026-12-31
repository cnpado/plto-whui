/** 플토가 직접 안내할 때는 notice가 null이다. 응답 문구와 재전송 허용 여부를 따로 다룬다. */
export class RequestError extends Error {
  constructor(readonly notice: string | null, readonly result: "rejected" | "unknown" = "unknown") {
    super(notice ?? "")
  }
}

export type SubmitFailure = { message: string; uncertain: boolean }

export function submissionFailure(error: unknown, fallback: string): SubmitFailure | null {
  if (error instanceof RequestError) {
    if (error.notice === null) return null
    return { message: error.notice || fallback, uncertain: error.result !== "rejected" }
  }
  // 예기치 않은 예외도 전송 뒤에 일어났을 수 있다.
  return { message: fallback, uncertain: true }
}

/** 같은 창에서 전송 중이거나 결과 미확인인 요청은 다시 실행하지 않는다. */
export function submission() {
  let locked = false
  return async (run: () => Promise<void>, fallback: string) => {
    if (locked) return
    locked = true
    try { await run() } catch (error) {
      const failure = submissionFailure(error, fallback)
      if (failure && !failure.uncertain) locked = false
      return failure
    }
  }
}
