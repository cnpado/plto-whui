import assert from "node:assert/strict"
import { test } from "node:test"
import { templateQuestion } from "@/lib/template-question"
import { installTemplateSave } from "./template-save"

function fixture({ count = 3 as unknown, answer = "primary" as "primary" | "secondary" | "cancel", form = true, listed = true } = {}) {
  const log: unknown[] = []
  const state = { on: true, ready: true }
  const common: Record<string, any> = {
    showMultiButton: (title: string) => { log.push(["플토 창", title]) },
    showConfirm: (title: string) => { log.push(["플토 확인", title]) },
  }
  const model: Record<string, any> = {
    detail: (_: unknown, next: any) => next("success", { results: { rows: JSON.stringify({ item: { template_code: 7 } }) } }),
    list: async () => { if (!listed) throw Error("조회 실패"); return { data: { results: [{ template_no: 7, apply_prod_ol_cnt: count }] } } },
  }
  const modal = { querySelector: () => form ? {} : null }
  const stack = { getTop: () => ({ value: { modalDomEl: [modal] } }) }
  const names: Record<string, unknown> = { commonSVC: common, templateModel: model, $uibModalStack: stack, $timeout: (fn: () => void) => fn() }
  installTemplateSave({ get: (n: string) => names[n] }, () => state.on, { ready: () => state.ready, choose: async (q) => { log.push(q.title); return answer } })
  const save = async () => {
    model.detail({ url: "" }, () => common.showMultiButton("템플릿 변경내용 확인", "", [{ name: "예", next: () => log.push("예") }, { name: "아니요", next: () => log.push("아니요") }]))
    await new Promise((r) => setTimeout(r))
  }
  return { log, state, common, save }
}

test("쓰는 상품 수를 보이고 고른 대로 저장한다", async () => {
  const yes = fixture()
  await yes.save()
  assert.deepEqual(yes.log, [templateQuestion(3).title, "예"])
  const no = fixture({ answer: "secondary" })
  await no.save()
  assert.deepEqual(no.log, [templateQuestion(3).title, "아니요"])
})

test("쓰는 상품이 없으면 묻지 않고 템플릿만 저장한다", async () => {
  const { log, save } = fixture({ count: 0 })
  await save()
  assert.deepEqual(log, ["아니요"])
})

test("상품 수를 모르면 0개로 여기지 않고 수 없이 묻는다", async () => {
  for (const options of [{ listed: false }, { count: null }, { count: " " }, { count: -1 }, { count: false }, { count: undefined }]) {
    const { log, save } = fixture({ ...options, ...("count" in options && options.count === undefined && { count: "" }) })
    await save()
    assert.deepEqual(log, [templateQuestion(null).title, "예"])
  }
})

test("새 화면이 꺼졌거나 물을 자리가 없으면 플토 창을 쓴다", async () => {
  for (const key of ["on", "ready"] as const) {
    const { log, state, save } = fixture()
    state[key] = false
    await save()
    assert.deepEqual(log, [["플토 창", "템플릿 변경내용 확인"]])
  }
})

test("템플릿 창의 완료 안내만 건너뛴다", () => {
  const { log, common } = fixture()
  common.showConfirm("정보가 수정되었습니다.", "", (ok: boolean) => log.push(ok))
  common.showConfirm("삭제하시겠습니까?", "", () => log.push("잘못"))
  assert.deepEqual(log, [true, ["플토 확인", "삭제하시겠습니까?"]])
  const other = fixture({ form: false })
  other.common.showConfirm("정보가 수정되었습니다.", "", () => other.log.push("잘못"))
  assert.deepEqual(other.log, [["플토 확인", "정보가 수정되었습니다."]])
})

test("닫기와 Esc는 템플릿만 저장하는 동작도 실행하지 않는다", async () => {
  const { log, save } = fixture({ answer: "cancel" })
  await save()
  assert.deepEqual(log, [templateQuestion(3).title])
})

test("상품 수를 기다리는 동안 창이 꺼지면 저장하지 않는다", async () => {
  const { state, save, log } = fixture({ count: 0 })
  const waiting = save()
  state.on = false
  await waiting
  assert.deepEqual(log, [])
})
