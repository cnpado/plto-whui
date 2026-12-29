/*
 * 상품에 쓰는 상세설명 머리말/꼬리말 템플릿을 플토에 연결한다.
 * 고르기는 플토의 템플릿 창과 같은 값만 바꾸고, 상품을 저장할 때 플토가 함께 저장한다. 템플릿 저장은 플토의 등록·수정 함수를 쓴다.
 */
import type { DetailTemplate, TemplateDraft, TemplateSource, TemplateView } from "@/lib/detail-template"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any
const TARGET = "상세설명"
const PAGE = 200
const PAGES = 50

const str = (value: unknown) => value === null || value === undefined ? "" : String(value)
const id = (value: unknown) => Number(value) > 0 ? Number(value) : null
const draftOf = (row: Any): TemplateDraft => ({
  name: str(row.addcontent_name), type: str(row.addcontent_type), header: str(row.header_content), footer: str(row.footer_content),
})
const same = (a: TemplateDraft, b: TemplateDraft) => a.name === b.name && a.type === b.type && a.header === b.header && a.footer === b.footer

/** 플토가 거절한 이유를 직원이 다음에 할 일로 바꾼다. */
function saveError(err: Any) {
  if (err?.data?.error === "addWorkFailed") return Error("템플릿은 저장했지만 쓰고 있는 상품에는 적용하지 못했습니다. 플토의 머리말/꼬리말 템플릿에서 확인해 주세요.")
  if (err?.status > 0) return Error("플토가 템플릿을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.")
  return Error("저장되었는지 확인하지 못했습니다. 다시 저장하기 전에 창을 닫고 템플릿을 열어 확인해 주세요.")
}

export function templateSource(scope: Any, services: Any): TemplateSource {
  const model = () => services.get("onlineProductModel")
  const listeners = new Set<() => void>()
  const chosen = () => id(scope.data?.addcontent_no)
  /** 수정 창에서 연 상품의 저장된 값. 새 상품이면 앞서 연 상품의 값이 남아 있을 수 있어 번호를 맞춰 본다. */
  function original() {
    const old = model()?.getOld?.()
    return scope.data?.ol_shop_no && str(old?.ol_shop_no) === str(scope.data.ol_shop_no) ? old : null
  }
  const marks = () => ({ chosen: chosen(), saved: id(original()?.addcontent_no) })
  let view: TemplateView = { status: "loading", list: [], ...marks() }
  let asked = false
  let turn = 0
  function set(next: Partial<TemplateView>) {
    view = { ...view, ...next }
    listeners.forEach((l) => l())
  }
  scope.$watch(() => { const m = marks(); return `${m.chosen}|${m.saved}` }, () => {
    const next = marks()
    if (next.chosen !== view.chosen || next.saved !== view.saved) set(next)
  })

  async function fetchList(): Promise<DetailTemplate[]> {
    const url = `${services.get("settings").pa20ApiUrl}/app/product/add-contents/list`
    const rows = new Map<number, DetailTemplate>()
    for (let page = 0; page < PAGES; page++) {
      const { data } = await services.get("commonSVC").sendUrl("POST", url, {
        start: page * PAGE, length: PAGE, orderby: "addcontent_no desc",
        search_key: "", search_word: "", site_id: "", site_code: "", status: "", status_sub: "", page: "order", addcontentTarget: TARGET,
      })
      if (!Array.isArray(data?.rows)) throw Error("템플릿 목록 형식이 다릅니다.")
      for (const row of data.rows) {
        const no = id(row.addcontent_no)
        if (no && (!row.addcontent_target || row.addcontent_target === TARGET)) rows.set(no, { no, ...draftOf(row), applied: Number(row.apply_cnt) || 0 })
      }
      if (!data.rows.length || (page + 1) * PAGE >= Number(data.recordsTotal ?? 0)) break
    }
    return [...rows.values()]
  }
  async function load() {
    const mine = ++turn
    set({ status: "loading", message: undefined })
    try {
      const list = await fetchList()
      if (mine === turn) set({ status: "ready", list })
    } catch {
      if (mine === turn) set({ status: "error", message: "플토에서 템플릿을 불러오지 못했습니다." })
    }
  }
  async function detail(no: number) {
    const { data } = await model().addcontentDetail({ no })
    if (id(data?.addcontent_no) !== no && data?.addcontent_name === undefined) throw Error("템플릿을 찾지 못했습니다.")
    if (data.addcontent_target && data.addcontent_target !== TARGET) throw Error("상세설명 템플릿이 아닙니다.")
    return data
  }
  async function send(run: () => Promise<Any>) {
    let res: Any
    try { res = await run() } catch (err) { throw saveError(err) }
    if (res?.status !== 200) throw saveError(res)
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      if (!asked) {
        asked = true
        void load()
      }
      return () => { listeners.delete(listener) }
    },
    view: () => view,
    reload: () => void load(),
    async read(no) {
      try { return draftOf(await detail(no)) } catch { throw Error("플토에서 템플릿 내용을 불러오지 못했습니다.") }
    },
    choose(no) {
      const picked = view.list.find((t) => t.no === no)
      const old = original()
      const name = picked ? `[${picked.type}]${picked.name}` : no !== null && id(old?.addcontent_no) === no ? str(old.addcontent_name) : ""
      const apply = () => {
        scope.data.addcontent_no = no
        scope.data.addcontent_name = name
      }
      if (scope.$root?.$$phase) apply()
      else scope.$apply(apply)
      set(marks())
    },
    async save(no, draft, base) {
      const content = { target: TARGET, type: draft.type, name: draft.name, headerContent: draft.header, footerContent: draft.footer, editYn: false }
      if (no !== null) {
        let now: Any
        try { now = await detail(no) } catch { throw Error("저장하기 전에 템플릿을 다시 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.") }
        const current = draftOf(now)
        if (!base || !same(current, base)) throw Error("편집하는 동안 다른 곳에서 이 템플릿을 고쳤습니다. 새 템플릿으로 저장하거나, 취소하고 다시 열어 주세요.")
        const changed = current.header !== draft.header || current.footer !== draft.footer
        // 플토의 수정 창과 같다. 내용이 바뀌면 쓰고 있는 상품에 모두 적용하고(1), 쇼핑몰 전송은 하지 않는다(editYn).
        await send(() => model().addcontentEdit({ ...content, no, applyYn: now.aply_yn, applyTargetType: changed ? 1 : undefined }))
        set({ list: view.list.map((t) => t.no === no ? { ...t, ...draft } : t) })
        return no
      }
      const lost = "템플릿은 저장했지만 번호를 확인하지 못했습니다. 다시 저장하지 말고, 창을 닫았다가 열어 목록에서 골라 주세요."
      let before: DetailTemplate[]
      try { before = await fetchList() } catch { throw Error("플토에서 템플릿 목록을 불러오지 못해 저장하지 않았습니다. 잠시 후 다시 시도해 주세요.") }
      await send(() => model().addcontentAdd(content))
      // 플토는 새 번호를 알려 주지 않는다. 저장 전에 없던 같은 이름의 템플릿을 찾는다.
      let list: DetailTemplate[]
      try { list = await fetchList() } catch { throw Error(lost) }
      set({ status: "ready", list })
      const known = new Set(before.map((t) => t.no))
      const added = list.filter((t) => !known.has(t.no) && t.name === draft.name && t.type === draft.type)
      if (!added.length) throw Error(lost)
      return Math.max(...added.map((t) => t.no))
    },
  }
}
