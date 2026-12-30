import assert from "node:assert/strict"
import { test } from "node:test"
import { RequestError, submission, submissionFailure } from "./submission"

test("처리 중과 결과 미확인에는 같은 창에서 다시 전송하지 않는다", async () => {
  let sent = 0
  const send = submission()
  const run = async () => { sent++; throw new RequestError("목록을 확인하세요.") }
  const first = send(run, "기본")
  await send(run, "기본")
  assert.deepEqual(await first, { message: "목록을 확인하세요.", uncertain: true })
  await send(run, "기본")
  assert.equal(sent, 1)
})

test("거절된 작업은 수정 후 한 번 더 보낼 수 있다", async () => {
  const send = submission()
  let saves = 0
  const problem = await send(async () => { throw new RequestError("주문을 확인하세요.", "rejected") }, "기본")
  assert.equal(problem?.uncertain, false)
  const run = async () => { saves++ }
  await send(run, "기본")
  await send(run, "기본")
  assert.equal(saves, 1)
  assert.equal(submissionFailure(new RequestError(null), "기본"), null)
  assert.deepEqual(submissionFailure(undefined, "기본"), { message: "기본", uncertain: true })
})
