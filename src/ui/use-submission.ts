import { useState } from "react"
import { submission, type SubmitFailure } from "@/lib/submission"

/** 성공한 뒤 창을 내리는 작업용. 오류가 확실한 경우에만 같은 창에서 다시 보낸다. */
export function useSubmission(run: () => Promise<void>, close: () => void, fallback: string) {
  const [send] = useState(submission)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<SubmitFailure | null>(null)
  const uncertain = !!failure?.uncertain
  const locked = busy || uncertain
  const submit = async () => {
    if (locked) return
    setBusy(true)
    const problem = await send(run, fallback)
    if (problem === undefined) return
    if (problem === null) return close()
    setFailure(problem)
    setBusy(false)
  }
  return { busy, locked, uncertain, retry: !!failure && !uncertain, error: busy ? "" : failure?.message, submit,
    clearError: () => { if (!locked) setFailure(null) } }
}
