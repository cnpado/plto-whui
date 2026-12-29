/*
 * 상품에 쓰는 상세설명 머리말/꼬리말 템플릿을 플토에 연결한다.
 * 마스터 상품에는 템플릿이 없다. 연결된 쇼핑몰 상품을 찾아 상품 목록의 적용·해제와 같은 요청으로 한꺼번에 바꾼다.
 * 고르기는 플토의 템플릿 창과 같은 값만 바꾸고, 상품을 저장할 때 플토가 함께 저장한다. 템플릿 저장은 플토의 등록·수정 함수를 쓴다.
 */
import type { DetailTemplate, LinkedProduct, TemplateDraft, TemplateSource, TemplateView } from "@/lib/detail-template"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any
const TARGET = "상세설명"
const PAGE = 200
const PAGES = 50
const PRODUCTS = 500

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

type Linked = LinkedProduct & { row: Any }
const listed = (linked: Linked[]): LinkedProduct[] => linked.map(({ id, template, name }) => ({ id, template, name }))
/** 모두 같은 템플릿을 쓰면 그 번호 */
const common = (linked: LinkedProduct[]) => linked.length && linked.every((p) => p.template === linked[0].template) ? linked[0].template : null

export function templateSource(scope: Any, services: Any): TemplateSource {
  const model = () => services.get("onlineProductModel")
  const listeners = new Set<() => void>()
  const master = scope.data?.shop_cd === "Z000"
  const firstCode = scope.data?.c_sale_cd
  let products: Linked[] = []
  const chosen = () => id(scope.data?.addcontent_no)
  /** 수정 창에서 연 상품의 저장된 값. 새 상품이면 앞서 연 상품의 값이 남아 있을 수 있어 번호를 맞춰 본다. */
  function original() {
    const old = model()?.getOld?.()
    return scope.data?.ol_shop_no && str(old?.ol_shop_no) === str(scope.data.ol_shop_no) ? old : null
  }
  const marks = () => {
    if (!master) return { chosen: chosen(), saved: id(original()?.addcontent_no) }
    const no = common(products)
    return { chosen: no, saved: no }
  }
  let view: TemplateView = { status: "loading", list: [], ...marks(), ...(master && { linked: [] }) }
  let asked = false
  let turn = 0
  function set(next: Partial<TemplateView>) {
    view = { ...view, ...next }
    listeners.forEach((l) => l())
  }
  if (!master) scope.$watch(() => { const m = marks(); return `${m.chosen}|${m.saved}` }, () => {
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
  const today = () => {
    const now = new Date()
    return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-")
  }
  /** 판매자관리코드로 상품 목록을 찾는 조건. 적용할 때도 같은 조건을 함께 보낸다. */
  const productQuery = (codes: string[]) => ({
    orderby: "wdate desc", date_type: "wdate", sdate: "2000-01-01", edate: today(), search_key: "", search_word: "",
    onlyNormal: false, std_ol_type: "", sale_status: "", multi_type: "c_sale_cd", multi_search_word: codes.join("\n"), exact_multi: true,
  })
  /** 연결된 쇼핑몰 상품. 연결 목록에는 템플릿이 없어 상품 목록에서 찾아 붙인다. 하나라도 못 찾으면 잘못 알리지 않도록 실패로 본다. */
  async function fetchLinked(): Promise<Linked[]> {
    const links = (await model().getSlaveLinkedMaster(scope.data.sale_no))?.data?.results
    if (!Array.isArray(links)) throw Error("연결된 상품 형식이 다릅니다.")
    const wanted = new Map<string, Any>(links.filter((p: Any) => p.shop_cd !== "Z000" && p.ol_shop_no).map((p: Any) => [str(p.ol_shop_no), p]))
    if (!wanted.size) return []
    // 창에서 관리코드를 고치는 중이어도 저장된 코드로 찾는다.
    const codes = [...new Set([original()?.c_sale_cd ?? firstCode, ...[...wanted.values()].map((p) => p.c_sale_cd)].map(str).filter(Boolean))]
    if (!codes.length) throw Error("판매자관리코드가 없습니다.")
    const found = new Map<string, Any>()
    for (let page = 0; page < PAGES && found.size < wanted.size; page++) {
      const { data } = await model().onlineProductList({ ...productQuery(codes), start: page * PRODUCTS, length: PRODUCTS })
      if (!Array.isArray(data?.results)) throw Error("상품 목록 형식이 다릅니다.")
      for (const row of data.results) if (wanted.has(str(row.ol_shop_no))) found.set(str(row.ol_shop_no), row)
      if (data.results.length < PRODUCTS) break
    }
    if (found.size < wanted.size) throw Error("연결된 상품을 모두 찾지 못했습니다.")
    return [...wanted.keys()].map((key) => {
      const row = found.get(key)
      return { id: key, template: id(row.addcontent_no), name: str(row.addcontent_name), row }
    })
  }
  async function load() {
    const mine = ++turn
    set({ status: "loading", message: undefined })
    try {
      const [list, linked] = await Promise.all([fetchList(), master ? fetchLinked() : []])
      if (mine !== turn) return
      products = linked
      set({ status: "ready", list, ...(master && { linked: listed(linked), ...marks() }) })
    } catch {
      if (mine === turn) set({ status: "error", message: master ? "플토에서 템플릿과 연결된 쇼핑몰 상품을 불러오지 못했습니다." : "플토에서 템플릿을 불러오지 못했습니다." })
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

  async function apply(no: number | null) {
    let linked: Linked[]
    try { linked = await fetchLinked() } catch { throw Error("연결된 쇼핑몰 상품을 다시 확인하지 못해 적용하지 않았습니다. 잠시 후 다시 시도해 주세요.") }
    const key = (list: LinkedProduct[]) => list.map((p) => `${p.id}:${p.template}`).sort().join()
    const moved = key(linked) !== key(products)
    products = linked
    set({ linked: listed(linked), ...marks() })
    if (moved) throw Error("그사이 연결된 쇼핑몰 상품이나 적용된 템플릿이 바뀌었습니다. 다시 확인하고 적용해 주세요.")
    let targets = linked.filter((p) => p.template !== no)
    if (!targets.length) return
    // 플토와 같이 옥션과 지마켓에 함께 등록한 상품은 짝을 같이 보낸다.
    const pairs = new Set(targets.map((p) => str(p.row.ebay_shop_mas_no)).filter(Boolean))
    if (no !== null) targets = linked.filter((p) => targets.includes(p) || pairs.has(str(p.row.ebay_shop_mas_no)))
    const editYn = false
    try {
      const res = await (no !== null
        ? model().addcontentApply({ no, applyYn: true, olShopNos: targets.map((p) => p.row.ol_shop_no), editYn,
          olShopParams: productQuery([...new Set(targets.map((p) => str(p.row.c_sale_cd)).filter(Boolean))]) })
        : model().addcontentRelease({ target: TARGET, editYn, olShopProds: targets.map(({ row }) => ({ olShopNo: row.ol_shop_no, addcontent_no: row.addcontent_no,
          shop_sale_name_addcontent_no: row.shop_sale_name_addcontent_no, std_ol_yn: row.std_ol_yn })) }))
      if (res?.status !== 200) throw res
    } catch (err: Any) {
      if (err?.data?.error !== "addWorkFailed") throw Error(err?.status > 0 ? "플토가 적용하지 못했습니다. 잠시 후 다시 시도해 주세요."
        : "적용되었는지 확인하지 못했습니다. 창을 닫고 상품을 다시 열어 확인해 주세요.")
    }
    // 요청이 받아들여져도 상품마다 결과가 다를 수 있어 다시 읽어 확인한다.
    try {
      const [list, now] = await Promise.all([fetchList(), fetchLinked()])
      products = now
      set({ status: "ready", list, linked: listed(now), ...marks() })
    } catch { throw Error("적용을 요청했지만 결과를 확인하지 못했습니다. 창을 닫고 상품을 다시 열어 확인해 주세요.") }
    const left = products.filter((p) => p.template !== no).length
    if (left) throw Error(`쇼핑몰 상품 ${left}개는 바뀌지 않았습니다. 잠시 후 다시 적용해 주세요.`)
  }

  return {
    ...(master && { apply }),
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
