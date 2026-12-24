/** ERP 모델 함수를 부르고 실패 이유를 화면에 보일 글로 바꾼다. */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

/** 실패 이유. null이면 ERP가 따로 안내하는 중(로그인 갱신)이라 창을 닫는다. */
export class RequestError extends Error {
  constructor(readonly notice: string | null) {
    super(notice ?? "")
  }
}

const UNKNOWN = "처리 결과를 확인하지 못했습니다. 목록에서 상태를 확인한 뒤 다시 시도해 주세요."

export function erpRequest(services: Any, call: () => Any, fallback = UNKNOWN): Promise<Any> {
  return new Promise((resolve, reject) => {
    const root = services.get("$rootScope")
    const run = () => {
      Promise.resolve(call()).then(resolve, (e: Any) => {
        if (e == null) return reject(new RequestError(null))
        const messages = e.data?.messages
        const text = Array.isArray(messages) ? messages.filter((m) => typeof m === "string").join(" ") : messages
        reject(new RequestError(typeof text === "string" && text ? text : fallback))
      })
    }
    try {
      if (root.$$phase) run()
      else root.$apply(run)
    } catch {
      reject(new RequestError(fallback))
    }
  })
}
