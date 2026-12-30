/*
 * 쇼핑몰 템플릿 수정 창(setFormTemplateCtrl)이 저장할 때 띄우는 확인 창 둘을 바꾼다.
 * 양식은 플토의 다른 주소에서 불러와 고칠 수 없지만, 저장과 안내는 플토 화면이 한다.
 * - 저장할 때: 템플릿을 쓰는 상품 수를 보이고 무엇이 달라지는지로 묻는다. 쓰는 상품이 없으면 묻지 않는다.
 * - 저장한 뒤: 이미 저장됐는데 「취소」가 있는 완료 창을 건너뛰고 창을 닫는다. 결과는 플토 알림이 보인다.
 */
import type { ActionQuestion, ActionChoice } from "@/lib/ask"
import { templateQuestion } from "@/lib/template-question"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

const CHANGED = "템플릿 변경내용 확인"
const DONE = ["정보가 수정되었습니다.", "템플릿이 등록 되었습니다.", "수정에 성공했습니다.\n템플릿 목록으로 이동하시겠습니까?"]

type Ask = { ready(): boolean; choose(question: ActionQuestion): Promise<ActionChoice> }
const installed = new WeakSet<object>()

export function installTemplateSave(services: Any, enabled: () => boolean, { ready, choose }: Ask) {
  const common = services?.get("commonSVC"), model = services?.get("templateModel")
  if (typeof common?.showMultiButton !== "function" || typeof common.showConfirm !== "function" || typeof model?.detail !== "function" || typeof model.list !== "function" || installed.has(common)) return
  installed.add(common)

  // 묻는 창에는 템플릿 번호가 없다. 플토가 바로 앞에서 읽은 양식의 번호를 기억한다.
  let current: string | null = null
  let revision = 0
  const { detail } = model
  model.detail = function (this: unknown, params: Any, next?: Any, ...rest: unknown[]) {
    if (typeof next !== "function") return detail.call(this, params, next, ...rest)
    return detail.call(this, params, function (this: unknown, state: unknown, data: Any, ...more: unknown[]) {
      revision++
      current = null
      try { current = String(JSON.parse(data.results.rows).item.template_code) } catch { /* 번호를 모르면 상품 수 없이 묻는다 */ }
      return next.call(this, state, data, ...more)
    }, ...rest)
  }
  const usedBy = async (no: string | null): Promise<number | null> => {
    if (!no) return null
    try {
      const found = (await model.list())?.data?.results?.find((t: Any) => String(t.template_no) === no)?.apply_prod_ol_cnt
      const count = Number(found)
      return (typeof found === "number" || (typeof found === "string" && /^\d+$/.test(found))) && Number.isSafeInteger(count) && count >= 0 ? count : null
    } catch {
      return null
    }
  }

  const { showMultiButton, showConfirm } = common
  common.showMultiButton = function (this: unknown, title: unknown, contents: unknown, buttons: Any, ...rest: unknown[]) {
    const [yes, no] = Array.isArray(buttons) && buttons.length === 2 ? buttons : []
    if (!enabled() || !ready() || title !== CHANGED || yes?.name !== "예" || no?.name !== "아니요") return showMultiButton.call(this, title, contents, buttons, ...rest)
    const ticket = ++revision
    const top = () => services.get("$uibModalStack").getTop()?.value.modalDomEl?.[0]
    const dialog = top()
    const active = () => revision === ticket && enabled() && ready() && dialog === top()
    void usedBy(current).then(async (count) => {
      if (!active()) return
      const choice = count === 0 ? "secondary" : await choose(templateQuestion(count))
      if (!active()) return
      if (choice === "primary") yes.next()
      if (choice === "secondary") no.next()
    })
  }
  common.showConfirm = function (this: unknown, title: unknown, contents: unknown, next?: Any, ...rest: unknown[]) {
    const modal: Element | undefined = services.get("$uibModalStack").getTop()?.value.modalDomEl?.[0]
    if (!enabled() || typeof next !== "function" || !DONE.includes(title as string) || !modal?.querySelector("#setForm")) return showConfirm.call(this, title, contents, next, ...rest)
    services.get("$timeout")(() => next(true))
  }
}
