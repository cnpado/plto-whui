/*
 * 쇼핑몰 상품 등록에서 참고할 상품을 플토에서 읽고, 고른 값을 등록 양식에 넣는다.
 *
 * - 찾기는 상품 목록 조회, 값은 상품 상세 조회를 쓴다. 둘 다 읽기만 한다. 서버에 저장하는 것은 플토의 「등록하기」뿐이다.
 * - 상세 응답에는 쇼핑몰 비밀번호 같은 계정 정보가 함께 온다. SPECS가 읽는 값만 골라 담고 나머지는 버린다.
 * - 넣는 자리와 뒤따르는 처리(원산지 목록, 원가 알림)는 플토가 SKU상품을 골랐을 때 채우는 방식(prodAutoSet)을 따른다.
 */
import { addRecent, NAME, type Reference, type ReferenceField, type ReferenceItem, type ReferenceSource, type ReferenceView } from "@/lib/product-reference"
import { formatCount } from "@/lib/utils"
import { injector, openErpTab } from "./erp-shell"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any
type Detail = Record<string, unknown>

const str = (value: unknown) => value === null || value === undefined ? "" : String(value).trim()
const get = (from: Any, path: string) => path.split(".").reduce((at, key) => at?.[key], from)
function put(to: Any, path: string, value: unknown) {
  const keys = path.split(".")
  const last = keys.pop()!
  const at = keys.reduce((node, key) => node[key] ??= {}, to)
  at[last] = value
}
const copy = <T>(value: T): T => value && typeof value === "object" ? JSON.parse(JSON.stringify(value)) as T : value

const amount = (value: unknown) => {
  const n = Number(str(value).replaceAll(",", ""))
  return Number.isFinite(n) && n > 0 ? n : 0
}
const money = (value: unknown) => amount(value) ? `${formatCount(amount(value))}원` : ""
const shipping = (type: unknown, price: unknown) => [str(type), str(type) !== "무료" && money(price)].filter(Boolean).join(" ")
const place = (...parts: unknown[]) => parts.map(str).filter(Boolean).join(" > ")
const size = (...parts: unknown[]) => parts.every(amount) ? `${parts.map(amount).join(" × ")}cm` : ""
const CERT: Record<string, string> = { 인증유형등록: "인증유형 등록", 인증대상아님: "인증대상 아님", 상세설명내등록: "상세설명 내 등록" }
const cert = (type: unknown) => CERT[str(type)] ?? ""
/** 입력하지 않아도 정해져 있는 값은 달라졌을 때만 채운 것으로 본다. */
const unless = (value: unknown, usual: string, shown: string) => str(value) && str(value) !== usual ? shown : ""

const notices = (from: Detail) => [1, 2, 3].map((n) => from[`prod_noti_data${n}_new`] as Any).filter((v) => v?.infoCode)
  .map((v) => ({ infoCode: v.infoCode, infoName: str(v.infoName), infoDetail: copy(v.infoDetail) }))

type Spec = {
  id: string
  label: string
  /** 입력칸의 ng-model(data. 다음). 쇼핑몰에 따라 없는 칸을 가려내고 그 칸으로 옮길 때 쓴다. */
  model: string
  /** 상세 조회 결과에서 읽은 값 */
  from(detail: Detail): string
  /** 양식에 적힌 값. from과 같은 모양으로 적어 같은지 비교한다. */
  now(data: Any): string
  /** 넣을 자리(data. 다음)와 값. 없으면 보여 주기만 한다. */
  write?(detail: Detail): [path: string, value: unknown][]
  fixed?(detail: Detail): boolean
  /** 값을 넣거나 되돌린 뒤 플토가 이어서 하는 일 */
  after?(scope: Any): void
}
const plain = (id: string, label: string, model: string, key: string): Spec => ({
  id, label, model, from: (d) => str(d[key]), now: (data) => str(get(data, model)), write: (d) => [[model, str(d[key])]],
})
const price = (id: string, label: string, key: string, after?: Spec["after"]): Spec => ({
  id, label, model: `prodall.${key}`, from: (d) => money(d[key]), now: (data) => money(data.prodall?.[key]),
  write: (d) => [[`prodall.${key}`, String(amount(d[key]))]], after,
})
const own = (id: string, label: string, model: string, key: string): Spec => ({ ...plain(id, label, model, key), write: undefined })

export const SPECS: readonly Spec[] = [
  plain("keyword", "키워드", "keyword", "keyword"),
  price("price", "판매가", "sale_price"),
  price("supply", "공급가", "supply_price"),
  price("cost", "원가", "cost_price", (scope) => scope.changeCostPrice?.()),
  price("market", "시중가", "street_price"),
  { id: "stock", label: "판매수량", model: "prodall.cnt",
    from: (d) => amount(d.sale_cnt_limit) ? `${formatCount(amount(d.sale_cnt_limit))}개` : "",
    now: (data) => amount(data.prodall?.cnt) ? `${formatCount(amount(data.prodall.cnt))}개` : "",
    write: (d) => [["prodall.cnt", String(amount(d.sale_cnt_limit))]], after: (scope) => scope.updateOptStatus?.() },
  { id: "option", label: "옵션", model: "insert_opt", now: () => "",
    from: (d) => str(d.opt_type) === "옵션없음" ? "옵션 없음" : [str(d.opt_type), [1, 2, 3, 4, 5].map((n) => str(d[`opt_sort${n}`])).filter(Boolean).join(", ")].filter(Boolean).join(" · ") },
  { id: "ship", label: "배송비", model: "ship_price_type",
    from: (d) => shipping(d.ship_price_type, d.ship_price), now: (data) => shipping(data.ship_price_type, data.ship_price),
    write: (d) => [["ship_price_type", str(d.ship_price_type)], ["ship_price", String(amount(d.ship_price))], ["ship_price_free_criteria", d.ship_price_free_criteria ?? ""]] },
  { id: "origin", label: "원산지", model: "madein_type",
    from: (d) => place(d.madein_type, d.madein_group, d.madein_name), now: (data) => place(data.madein_type, data.madein_group, data.madein_name),
    // 기타와 원양산은 따로 적는 칸이 있고 플토가 주의를 띄우므로 직접 고르게 한다.
    fixed: (d) => !["국내", "해외"].includes(str(d.madein_type)),
    write: (d) => [["madein_type", str(d.madein_type)], ["madein_group", str(d.madein_group)], ["madein_name", str(d.madein_name)]],
    after: (scope) => { scope.madein_type_change?.(); scope.madein_country_change?.() } },
  { id: "tax", label: "과세여부", model: "tax_type", from: (d) => unless(d.tax_type, "과세", str(d.tax_type)), now: (data) => unless(data.tax_type, "과세", str(data.tax_type)),
    write: (d) => [["tax_type", str(d.tax_type)]] },
  plain("hs", "HS코드", "hscd", "hscd"),
  { id: "abroad", label: "해외배송", model: "over_delivery", from: (d) => Number(d.foreign_ship_avail_yn) === 1 ? "진행함" : "", now: (data) => data.over_delivery === "Y" ? "진행함" : "",
    write: () => [["over_delivery", "Y"]] },
  { id: "box", label: "박스 사이즈", model: "box_width",
    from: (d) => size(d.box_width, d.box_height, d.box_depth), now: (data) => size(data.box_width, data.box_height, data.box_depth),
    write: (d) => (["box_width", "box_height", "box_depth"] as const).map((key) => [key, String(amount(d[key]))]) },
  { id: "notice", label: "상품정보고시", model: "prod_noti_data_new[0].infoName",
    from: (d) => notices(d).map((n) => n.infoName).filter(Boolean).join(", "),
    now: (data) => (data.prod_noti_data_new ?? []).map((n: Any) => str(n?.infoName)).filter(Boolean).join(", "),
    write: (d) => { const list = notices(d); return [["prod_info_opt", list[0]?.infoName ?? ""], ["prod_noti_data_new", [0, 1, 2].map((i) => list[i] ?? {})]] } },
  { id: "cert", label: "인증정보", model: "cert_info.cert_type", from: (d) => cert(d.cert_type), now: (data) => cert(data.cert_info?.cert_type),
    // 인증번호까지 적는 유형은 상품마다 다르다.
    fixed: (d) => str(d.cert_type) === "인증유형등록", write: (d) => [["cert_info.cert_type", str(d.cert_type)]] },
  { id: "minor", label: "미성년자 구매", model: "minor", from: (d) => Number(d.adult_yn) === 1 ? "불가" : "", now: (data) => Number(data.minor) === 1 ? "불가" : "", write: () => [["minor", 1]] },
  plain("model", "모델명", "prodall.market.model_name", "model"),
  plain("brand", "브랜드", "prodall.market.brand_name", "brand"),
  plain("maker", "제조사", "prodall.market.maker_name", "maker"),
  plain("modelNo", "모델번호", "prodall.model_no", "model_no"),
  plain("gift", "사은품", "gift_name", "gift_name"),
  { id: "used", label: "상품 상태", model: "prod_condition", from: (d) => unless(d.prod_condition, "new", "중고"), now: (data) => unless(data.prod_condition, "new", "중고"),
    write: (d) => [["prod_condition", str(d.prod_condition)]] },
  own("code", "판매자관리코드", "c_sale_cd", "c_sale_cd"),
  own("barcode", "바코드", "barcode", "barcode"),
  own("standard", "표준상품코드", "global_barcode", "global_barcode"),
  own("isbn", "ISBN 코드", "isbn", "isbn"),
  own("made", "제조일자", "made_date", "made_date"),
]
const INFO = 2
const CATEGORY = "category"
const TEMPLATE = "template:"

/** 상세 조회 결과에서 값을 채운 항목만 고른다. */
export function readFields(detail: Detail): ReferenceField[] {
  return SPECS.flatMap((spec) => {
    const value = spec.from(detail)
    return value ? [{ id: spec.id, label: spec.label, tab: INFO, value, ...(!spec.write || spec.fixed?.(detail) ? { fixed: true } : {}) }] : []
  })
}

// 넣을 때 쓰는 값만 남긴다. 계정 정보는 여기서 버린다.
const KEYS = ["keyword", "sale_price", "supply_price", "cost_price", "street_price", "sale_cnt_limit", "ship_price_type", "ship_price", "ship_price_free_criteria",
  "madein_type", "madein_group", "madein_name", "tax_type", "hscd", "foreign_ship_avail_yn", "box_width", "box_height", "box_depth",
  "prod_noti_data1_new", "prod_noti_data2_new", "prod_noti_data3_new", "cert_type", "adult_yn", "model", "brand", "maker", "model_no", "gift_name", "prod_condition",
  "c_sale_cd", "barcode", "global_barcode", "isbn", "made_date", "opt_type", "opt_sort1", "opt_sort2", "opt_sort3", "opt_sort4", "opt_sort5", "sol_cate_no"]
export const pickDetail = (raw: Detail): Detail => Object.fromEntries(KEYS.map((key) => [key, copy(raw[key])]))

const isMaster = (row: Detail) => row.shop_cd === "Z000"
const address = (value: unknown) => /^((https?:)?\/\/|data:image\/)/.test(str(value)) ? str(value) : ""
/** 마스터상품 하나에 쇼핑몰 상품이 여럿 딸려 온다. 상품마다 한 줄로 줄인다. */
export function listItems(rows: Detail[]): ReferenceItem[] {
  const groups = new Map<number, Detail[]>()
  for (const row of rows) {
    const no = Number(row.sale_no)
    groups.set(no, [...groups.get(no) ?? [], row])
  }
  return [...groups].map(([product, list]) => {
    const row = list.find(isMaster) ?? list[0]
    const shops = list.filter((v) => !isMaster(v))
    return {
      id: str(row.ol_shop_no), product, name: str(row.shop_sale_name), code: str(row.c_sale_cd), image: address(row.sale_img_url) || address(row.sale_img1),
      shop: shops.length === 1 ? str(shops[0].shop_name) : shops.length ? `쇼핑몰 ${shops.length}곳` : "마스터상품",
      shopCode: str(row.shop_cd), account: str(row.shop_id),
    }
  })
}
/** 형식을 비교하기 좋게 서로 다른 상품명만 남긴다. 참고 상품의 이름이 맨 앞이다. */
export function distinctNames(own: string, rows: Detail[], max = 6) {
  return [...new Set([own, ...rows.map((row) => str(row.shop_sale_name))].filter(Boolean))].slice(0, max)
}

const PAGE = 20
const TIMEOUT = 15000
const FAILED = "상품을 불러오지 못했습니다."
function request<T>(run: () => Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  return Promise.race([
    Promise.resolve().then(run),
    new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(FAILED)), TIMEOUT) }),
  ]).catch(() => { throw new Error(FAILED) }).finally(() => clearTimeout(timer))
}

function listQuery(more: Detail, now = new Date()): Detail {
  const day = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-")
  return {
    start: 0, length: PAGE, orderby: "wdate desc", date_type: "wdate", sdate: "2000-01-01", edate: day,
    search_key: "all", search_type: "partial", search_word: "", multi_type: "", multi_search_word: "", multi_shop_id: "",
    onlyNormal: false, std_ol_type: "", wid: "", sale_status: "", ...more,
  }
}

type Kept = { detail: Detail; templates: { id: string; name: string; no: unknown }[] }
type Names = (reference: { name: string; brand: string }, list: (query: Detail) => Promise<Detail[]>) => Promise<string[]>
/** 같은 브랜드에서 최근에 등록한 상품의 이름. */
const brandNames: Names = async ({ name, brand }, list) => {
  if (!brand) return [name]
  const rows = await list({ search_key: "brand", search_word: brand })
  return distinctNames(name, rows.filter((row) => isMaster(row)).concat(rows))
}

/** 플토가 여는 창 가운데 우리가 이미 답을 아는 것(카테고리 템플릿)과, 넣은 값을 알려 줘야 하는 것(고시). */
type Hook = (controller: unknown, resolve: Any) => { result: unknown } | undefined
const hooks = new WeakMap<object, Set<Hook>>()
function watchModals(services: Any) {
  const common = services.get("commonSVC")
  const known = hooks.get(common)
  if (known) return known
  const list = new Set<Hook>()
  hooks.set(common, list)
  const original = common.openModal
  common.openModal = function (this: unknown, ...args: unknown[]) {
    for (const hook of list) {
      const answer = hook(args[2], args[1])
      if (answer) return { result: services.get("$q").resolve(answer.result) }
    }
    return original.apply(this, args)
  }
  return list
}

type Category = { id: unknown; name: string }
/** 카테고리 템플릿 목록은 화면마다 감싼 모양이 다르다. */
function categories(list: Any): Category[] {
  const found = [list?.all, list, list?.results?.all, list?.results, list?.data?.results].find(Array.isArray)
  return found ?? []
}

const REGISTER = "main.online_product_add"
/** 화면을 열지 못했으면 나중에 연 등록 화면에 끼어들지 않게 버린다. */
const WAIT = 30000
const requests = new Set<(item: ReferenceItem) => void>()
let wanted: { item: ReferenceItem; until: number } | null = null
function deliver() {
  if (!requests.size || !wanted) return
  const { item, until } = wanted
  wanted = null
  if (Date.now() < until) requests.forEach((l) => l(item))
}
/** 상품 목록의 한 줄을 참고 상품으로 두고 등록 화면을 연다. 이미 열려 있으면 적던 내용을 그대로 두고 참고 상품만 바꾼다. */
export function openReference(row: Detail) {
  const [item] = listItems([row])
  wanted = { item, until: Date.now() + WAIT }
  const tab = openErpTab(REGISTER)
  if (tab) tab.click()
  else injector()?.get("$state").go(REGISTER)
  deliver()
}
/** 플토가 상품을 수집하는 동안에는 등록 화면을 열 수 없다. */
export const referenceBlocked = () => !!injector()?.get("$rootScope")?.isOnlineProdLoading

export function referenceSource(scope: Any, services: Any, form: ParentNode, names: Names = brandNames): ReferenceSource {
  const model = () => services.get("onlineProductModel")
  const user = services.get("userInfo")?.user
  const storage = `whui:product-reference:${user?.sol_no}:${user?.user_m_no}`
  const kept = new WeakMap<Reference, Kept>()
  const modals = watchModals(services)
  let noticed = ""
  const notice = () => JSON.stringify(scope.data?.prod_noti_data_new ?? [])
  const onNotice: Hook = (controller, resolve) => {
    // 플토는 고시 창에 따로 들고 있는 목록을 넘긴다. 우리가 넣은 뒤 그대로면 넣은 값을 넘긴다.
    if (controller === "OnlineProductProdInfoCtrl" && noticed && noticed === notice() && resolve?.data) {
      resolve.data.temp_list = copy(scope.data.prod_noti_data_new)
      resolve.data.type = "edit"
    }
    return undefined
  }
  modals.add(onNotice)
  scope.$on("$destroy", () => modals.delete(onNotice))

  const site = (id: string) => (scope.data?.site_list ?? []).find((s: Any) => TEMPLATE + s.shop_cd + ":" + s.shop_id === id)
  // 플토가 화면을 갱신할 때마다 물어보므로 찾은 칸은 기억해 둔다.
  const controls = new Map<string, HTMLElement | null>()
  const control = (id: string) => {
    const known = controls.get(id)
    if (known?.isConnected) return known
    const path = id === NAME ? "prodall.name" : SPECS.find((s) => s.id === id)?.model
    const found = path ? form.querySelector<HTMLElement>(`[ng-model="data.${path}"]`) : null
    controls.set(id, found)
    return found
  }
  const read = (): ReferenceView => {
    const data = scope.data ?? {}
    const values: ReferenceView = { [NAME]: str(data.prodall?.name), [CATEGORY]: scope.categoryCode ? str(scope.categoryName) : "" }
    for (const spec of SPECS) if (control(spec.id)) values[spec.id] = spec.now(data)
    for (const s of data.site_list ?? []) values[TEMPLATE + s.shop_cd + ":" + s.shop_id] = str(s.template_name)
    return values
  }
  const listeners = new Set<() => void>()
  let view = read()
  let key = JSON.stringify(view)
  scope.$watch(() => JSON.stringify(read()), (next: string) => {
    if (next === key) return
    key = next
    view = JSON.parse(next)
    listeners.forEach((l) => l())
  })

  const list = async (more: Detail): Promise<Detail[]> => {
    const response = await request<Any>(() => model().onlineProductList(listQuery(more)))
    if (!Array.isArray(response?.data?.results)) throw new Error(FAILED)
    return response.data.results
  }
  const recent = (): ReferenceItem[] => {
    try {
      const saved = JSON.parse(localStorage.getItem(storage) ?? "[]")
      return Array.isArray(saved) ? saved.filter((v) => v?.id && v.product) : []
    } catch { return [] }
  }
  const given = new Set<string>()
  /** 넣기 전 값을 기억해 두고 바꾼다. */
  const change = (writes: [target: Any, path: string, value: unknown][], after: ((scope: Any) => void)[] = []) => {
    const before = writes.map(([target, path]) => [target, path, copy(get(target, path))] as const)
    const apply = (all: readonly (readonly [Any, string, unknown])[]) => scope.$apply(() => {
      for (const [target, path, value] of all) put(target, path, value)
      for (const run of after) run(scope)
    })
    apply(writes)
    return { undo: () => apply(before.map(([target, path, value]) => [target, path, value ?? ""])) }
  }

  return {
    subscribe: (l) => { listeners.add(l); return () => { listeners.delete(l) } },
    view: () => view,
    recent,
    control,
    search: async (word) => listItems(await list({ search_word: word })),
    async load(item) {
      const response = await request<Any>(() => model().detail(item.shopCode, item.account, item.id))
      const raw: Detail | undefined = response?.data?.results
      if (!raw || str(raw.ol_shop_no) !== item.id) throw new Error(FAILED)
      const detail = pickDetail(raw)
      const brand = str(raw.brand)
      const own = str(raw.shop_sale_name) || item.name
      // 이름 비교와 템플릿은 곁들이는 정보라 받지 못해도 나머지를 보인다.
      const [shown, rows] = await Promise.all([
        names({ name: own, brand }, list).catch(() => [own]),
        list({ multi_type: "sale_no", multi_search_word: String(item.product) }).catch(() => []),
      ])
      const templates = rows.filter((row) => Number(row.sale_no) === item.product && !isMaster(row) && row.template_no && str(row.template_name))
        .map((row) => ({ id: TEMPLATE + row.shop_cd + ":" + row.shop_id, name: str(row.template_name), no: row.template_no, shop: str(row.shop_name) }))
      const category = categories(scope.categoryList).find((c) => String(c.id) === str(detail.sol_cate_no))
      const reference: Reference = {
        ...item, name: own, brand, names: shown,
        fields: [
          ...(category ? [{ id: CATEGORY, label: "카테고리 템플릿", tab: 1, value: category.name }] : []),
          ...readFields(detail),
          ...templates.map((t) => ({ id: t.id, label: t.shop, tab: 5, value: t.name })),
        ],
        images: Array.from({ length: 15 }, (_, i) => address(raw[`sale_img${i + 1}`])).filter(Boolean),
        detail: str(raw.detail_desc).replaceAll("[[QM]]", "?"),
      }
      kept.set(reference, { detail, templates })
      try { localStorage.setItem(storage, JSON.stringify(addRecent(recent(), item))) } catch { /* 저장 공간이 없으면 최근 목록만 남지 않는다 */ }
      return reference
    },
    async fill(reference, ids) {
      const own = kept.get(reference)
      if (!own) return null
      if (ids.includes(CATEGORY)) {
        // 플토의 「카테고리 템플릿 불러오기」를 그대로 부르고, 템플릿을 고르는 창에만 대신 답한다.
        const answer: Hook = (controller, resolve) => {
          if (controller !== "LoadCateTemplateCtrl") return
          modals.delete(answer)
          return { result: categories(resolve?.data?.cateList).find((c) => String(c.id) === str(own.detail.sol_cate_no)) ?? { message: "cancel" } }
        }
        modals.add(answer)
        try { await scope.infoLoad("cateTemp") } finally { modals.delete(answer) }
        scope.$applyAsync?.()
        if (String(scope.categoryCode) !== str(own.detail.sol_cate_no)) return null
        given.add(CATEGORY)
        return {}
      }
      const writes: [Any, string, unknown][] = []
      const after: ((scope: Any) => void)[] = []
      for (const id of ids) {
        const spec = SPECS.find((s) => s.id === id)
        if (spec?.write && !spec.fixed?.(own.detail)) {
          writes.push(...spec.write(own.detail).map(([path, value]) => [scope.data, path, value] as [Any, string, unknown]))
          if (spec.after) after.push(spec.after)
        }
        const template = own.templates.find((t) => t.id === id)
        const target = template && site(id)
        if (target) writes.push([target, "template_name", template.name], [target, "template_no", template.no])
      }
      if (!writes.length) return null
      const done = change(writes, after)
      ids.forEach((id) => given.add(id))
      if (ids.includes("notice")) noticed = notice()
      return done
    },
    rename: (name) => { given.add(NAME); return change([[scope.data, "prodall.name", name]]) },
    filled: () => [...given].some((id) => view[id]),
    onRequest(l) {
      requests.add(l)
      deliver()
      return () => { requests.delete(l) }
    },
  }
}
