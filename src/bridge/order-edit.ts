/*
 * 표에서 바로 고치는 주문 정보: 규칙과 임시 보관(초안).
 *
 * ERP 「주문 정보 수정」과 같은 규칙을 쓴다(ERP 번들에서 확인한 값).
 * - 수정 가능한 주문: 사은품 분할 줄이 아니고(gift_dist_seq 없음) 상태가 신규주문·주문보류·출고대기·출고보류
 * - 바이트 수: ERP String.prototype.byte2 (코드 128 이상 2바이트)
 * - 입력 제한: 상품명 exceptPipeHashEmoji, 옵션명 이모지 불가, 수령자명 nameAlphaNumKorEtc, 연락처 onlyNum_ (숫자와 -)
 * - 수령자명·연락처·주소는 같은 묶음 전체에 같은 값으로 맞춘다(ERP updateTableEditList와 같음)
 *
 * 범위: 상품명, 옵션명, 배송메세지, 수령자명, 수령자 휴대폰·전화, 우편번호·주소·상세주소. 우편번호는 ERP처럼 주소 검색으로만 바꾼다.
 */

import { bundleKey } from "@/lib/order-bundle"

export type EditKey = "shop_sale_name" | "shop_opt_name" | "ship_msg" | "to_name" | "to_htel" | "to_tel" | "to_zipcd" | "to_addr1" | "to_addr2"

export interface FieldSpec {
  label: string
  required?: boolean
  maxBytes: number
  /** 허용 문자. 어긋나면 message를 보인다. */
  allow?: { re: RegExp; message: string }
  /** 같은 묶음 전체에 같은 값을 쓴다. */
  bundle?: boolean
}

const EMOJI = /[\uD800-\uDFFF]/

export const EDIT_FIELDS: Record<EditKey, FieldSpec> = {
  shop_sale_name: {
    label: "쇼핑몰 상품명",
    required: true,
    maxBytes: 170,
    allow: { re: /^[^|#\uD800-\uDFFF]*$/, message: "| # 와 이모지는 쓸 수 없습니다." },
  },
  shop_opt_name: { label: "옵션", maxBytes: 170, allow: { re: /^[^\uD800-\uDFFF]*$/, message: "이모지는 쓸 수 없습니다." } },
  ship_msg: { label: "배송메세지", maxBytes: 100 },
  to_name: {
    label: "수령자명",
    required: true,
    maxBytes: 60,
    allow: { re: /^[a-zA-Zㄱ-ㅎㅏ-ㅣ가-힣0-9\s\-_/~+,.(){}[\]%&'!?±℃眞￠]*$/, message: "이름에 쓸 수 없는 글자가 있습니다." },
    bundle: true,
  },
  to_htel: { label: "수령자 휴대폰", required: true, maxBytes: 30, allow: { re: /^[0-9-]*$/, message: "숫자와 - 만 쓸 수 있습니다." }, bundle: true },
  to_tel: { label: "수령자 전화", maxBytes: 30, allow: { re: /^[0-9-]*$/, message: "숫자와 - 만 쓸 수 있습니다." }, bundle: true },
  to_zipcd: { label: "우편번호", maxBytes: 30, bundle: true },
  to_addr1: { label: "주소", required: true, maxBytes: 170, allow: { re: /^[^\uD800-\uDFFF]*$/, message: "이모지는 쓸 수 없습니다." }, bundle: true },
  to_addr2: { label: "상세주소", maxBytes: 170, allow: { re: /^[^\uD800-\uDFFF]*$/, message: "이모지는 쓸 수 없습니다." }, bundle: true },
}

/** 표 열(ERP 열 key) → 그 칸에서 고치는 값. 주소 칸은 우편번호·주소·상세주소를 함께 고친다. */
export const COLUMN_EDITS: Record<string, EditKey[]> = {
  shop_sale_name: ["shop_sale_name"],
  shop_opt_name: ["shop_opt_name"],
  ship_msg: ["ship_msg"],
  to_name: ["to_name"],
  to_htel: ["to_htel"],
  to_tel: ["to_tel"],
  to_addr1: ["to_zipcd", "to_addr1", "to_addr2"],
  to_addr2: ["to_addr2"],
}

/** ERP shipmentModel.updateOrder가 보내는 값(이 순서·이름 그대로). 바뀌지 않은 값도 원래 값으로 함께 보낸다. */
export const PAYLOAD_KEYS = [
  "uniq",
  "bundle_no",
  "ord_status",
  "editCol",
  "shop_sale_name",
  "shop_opt_name",
  "gift_name",
  "ship_msg",
  "sale_cnt",
  "sales",
  "shop_cost_price",
  "shop_supply_price",
  "pay_amt",
  "discount_amt",
  "gprivate_no",
  "to_name",
  "to_tel",
  "to_htel",
  "to_zipcd",
  "to_addr1",
  "to_addr2",
] as const

const EDITABLE_STATUS = ["신규주문", "주문보류", "출고대기", "출고보류"]

type Entity = Record<string, unknown>

/** 수정할 수 없으면 이유, 수정할 수 있으면 null. */
export function editBlockReason(entity: Entity): string | null {
  if (entity.gift_dist_seq) return "사은품 분할 주문은 수정할 수 없습니다."
  const s = String(entity.ord_status ?? "")
  if (!EDITABLE_STATUS.includes(s)) return `${s || "이"} 상태는 수정할 수 없습니다. (수정 가능: ${EDITABLE_STATUS.join(", ")})`
  if (!entity.uniq || PAYLOAD_KEYS.some(k => k !== "editCol" && !(k in entity)))
    return "저장에 필요한 주문 정보가 부족합니다. 주문 상세에서 확인하세요."
  return null
}

/** ERP String.prototype.byte2와 같은 바이트 수. */
export function bytesOf(s: string): number {
  let b = 0
  for (let i = 0; i < s.length; i++) b += s.charCodeAt(i) >= 128 ? 2 : 1
  return b
}

export function validate(key: EditKey, value: string): string | null {
  const f = EDIT_FIELDS[key]
  if (f.required && value.trim() === "") return `${f.label}${key === "to_addr1" ? "를" : "을"} 입력하세요.`
  if (f.allow && !f.allow.re.test(value)) return f.allow.message
  if (EMOJI.test(value) && key !== "shop_sale_name") return "이모지는 쓸 수 없습니다."
  const b = bytesOf(value)
  if (b > f.maxBytes) return `${f.maxBytes}바이트까지 쓸 수 있습니다. (지금 ${b})`
  return null
}

export const raw = (entity: Entity, key: string): string => {
  const v = entity[key]
  return v == null ? "" : String(v)
}

export interface Draft {
  uniq: string
  /** 결과를 읽지 못한 요청은 화면을 다시 열어도 재전송하거나 지우지 않는다. */
  pending?: boolean
  solution?: string
  bundle_no: string
  /** 저장 확인 창에 보일 이름(쇼핑몰 주문번호) */
  title: string
  /**
   * 처음 고칠 때의 ERP 값(PAYLOAD_KEYS). 저장 직전 ERP 값과 견줘 그사이 바뀐 값을 찾고, 확인 창에 「전」 값으로 보이는 데만 쓴다.
   * 요청에는 넣지 않는다(옛 값으로 다른 칸을 덮어쓸 수 있어서). 요청은 언제나 저장 직전에 다시 불러온 ERP 값 위에 만든다.
   */
  base: Record<string, unknown>
  changes: Partial<Record<EditKey, string>>
}

export type DraftGroup = {
  scope: "order" | "bundle"
  rows: { draft: Draft; keys: EditKey[] }[]
}

/** 검토 화면의 한 묶음은 한 번에 되돌리는 범위다. 함께 바꾼 수령 정보만 모은다. */
export function draftGroups(drafts: Draft[]): DraftGroup[] {
  const editable = drafts.filter(d => !d.pending)
  const groups = new Map<string, DraftGroup>()
  const bundles = new Map<string, DraftGroup>()
  for (const draft of editable) {
    const id = bundleKey(draft.bundle_no)
    const bundle = id && JSON.stringify([draft.solution, id])
    const keys = Object.keys(draft.changes) as EditKey[]
    const shared = bundle ? keys.filter(k => EDIT_FIELDS[k].bundle) : []
    if (shared.length) {
      const group: DraftGroup = bundles.get(bundle) ?? { scope: "bundle", rows: [] }
      group.rows.push({ draft, keys: shared })
      bundles.set(bundle, group)
    }
    groups.set(draft.uniq, { scope: "order", rows: [{ draft, keys }] })
  }
  const result: DraftGroup[] = []
  for (const group of bundles.values()) {
    if (group.rows.length < 2) continue
    result.push(group)
    for (const { draft } of group.rows) {
      const row = groups.get(draft.uniq)!.rows[0]
      row.keys = row.keys.filter(k => !EDIT_FIELDS[k].bundle)
      if (!row.keys.length) groups.delete(draft.uniq)
    }
  }
  return [...result, ...groups.values()]
}

export interface DraftError {
  uniq: string
  title: string
  key: EditKey | null
  message: string
}

/**
 * 고친 값을 주문(uniq)별로 저장 전까지 보관한다. 페이지를 넘기거나 ERP가 다시 불러와도 남고,
 * 같은 탭 안에서는 sessionStorage로 화면을 떠났다 돌아와도 남는다.
 */
export class EditStore {
  private drafts = new Map<string, Draft>()
  private pendingBundles = new Set<string>()
  private listeners = new Set<() => void>()
  private version = 0

  constructor(private readonly storageKey: string) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "[]") as Draft[]
      for (const d of saved) if (d?.uniq && d.changes && Object.keys(d.changes).length) this.drafts.set(d.uniq, d)
      this.refreshPending()
    } catch {
      /* 저장본이 깨졌으면 버린다 */
    }
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }
  getVersion = () => this.version

  private refreshPending() {
    this.pendingBundles = new Set(this.list().filter(d => d.pending && hasBundleChange(d)).map(d => bundleKey(d.bundle_no)).filter(Boolean))
  }

  pendingReason(entity: Entity) {
    if (this.drafts.get(String(entity.uniq))?.pending || this.pendingBundles.has(bundleKey(entity.bundle_no)))
      return "먼저 표 아래에서 이 주문의 저장 결과를 확인하세요."
    return null
  }

  private emit() {
    this.refreshPending()
    this.version++
    try {
      if (this.drafts.size) sessionStorage.setItem(this.storageKey, JSON.stringify([...this.drafts.values()]))
      else sessionStorage.removeItem(this.storageKey)
    } catch {
      /* 보관 못 해도 화면에서는 유지 */
    }
    this.listeners.forEach((l) => l())
  }

  /** 지금 보일 값: 고친 값이 있으면 그 값, 없으면 ERP 값. */
  value(entity: Entity, key: EditKey): string {
    const c = this.drafts.get(String(entity.uniq))?.changes[key]
    return c ?? raw(entity, key)
  }

  changed(uniq: string, key: EditKey): boolean {
    return this.drafts.get(uniq)?.changes[key] !== undefined
  }

  /** 고치기 전 값 */
  original(entity: Entity, key: EditKey): string {
    const d = this.drafts.get(String(entity.uniq))
    return d ? raw(d.base, key) : raw(entity, key)
  }

  get size() {
    return this.drafts.size
  }

  cellCount(drafts = this.list()): number {
    let n = 0
    drafts.forEach((d) => (n += Object.keys(d.changes).length))
    return n
  }

  list(): Draft[] {
    return [...this.drafts.values()]
  }

  /**
   * 값을 쓴다. targets에는 고친 주문과(묶음 동기화 항목이면) 같은 묶음의 다른 주문을 넣는다.
   * 원래 값과 같아지면 그 항목의 변경을 지운다.
   */
  set(targets: Entity[], key: EditKey, value: string) {
    if (targets.some(e => this.pendingReason(e))) return
    for (const e of targets) {
      const uniq = String(e.uniq)
      let d = this.drafts.get(uniq)
      if (!d) {
        const base: Record<string, unknown> = {}
        for (const k of PAYLOAD_KEYS) base[k] = e[k]
        d = { uniq, solution: raw(e, "sol_no"), bundle_no: raw(e, "bundle_no"), title: raw(e, "shop_ord_no") || uniq, base, changes: {} }
      }
      if (value === raw(d.base, key)) delete d.changes[key]
      else d.changes[key] = value
      if (Object.keys(d.changes).length) this.drafts.set(uniq, d)
      else this.drafts.delete(uniq)
    }
    this.emit()
  }

  revert(uniq: string, scope: DraftGroup["scope"] = "order") {
    const group = draftGroups(this.list()).find(g => g.scope === scope && g.rows.some(r => r.draft.uniq === uniq))
    if (!group) return
    for (const { draft, keys } of group.rows) {
      for (const key of keys) delete draft.changes[key]
      if (!Object.keys(draft.changes).length) this.drafts.delete(draft.uniq)
    }
    this.emit()
  }

  clear() {
    if (!this.drafts.size) return
    for (const [key, draft] of this.drafts) if (!draft.pending) this.drafts.delete(key)
    this.emit()
  }

  /**
   * 저장 전에 검사한다. current: 지금 표에 있는 주문(uniq → entity). 있으면 지금 상태로 수정 가능 여부와
   * 그사이 ERP에서 같은 칸이 바뀌었는지(고칠 때의 값과도, 고친 값과도 다름)를 다시 본다.
   */
  errors(current: Map<string, Entity>): DraftError[] {
    const out: DraftError[] = []
    this.drafts.forEach((d) => {
      if (d.pending) return
      const e = current.get(d.uniq)
      if (e && (d.solution !== undefined && raw(e, "sol_no") !== d.solution ||
          d.bundle_no !== raw(e, "bundle_no") || d.title !== (raw(e, "shop_ord_no") || d.uniq))) {
        out.push({ uniq: d.uniq, title: d.title, key: null, message: "편집 후 업체, 주문번호 또는 묶음이 변경되었습니다. 주문을 다시 확인하세요." })
        return
      }
      const block = e ? editBlockReason(e) : null
      if (block) out.push({ uniq: d.uniq, title: d.title, key: null, message: block })
      for (const [k, v] of Object.entries(d.changes) as [EditKey, string][]) {
        const m = validate(k, v)
        if (m) out.push({ uniq: d.uniq, title: d.title, key: k, message: m })
        else if (e) {
          const now = raw(e, k)
          if (now !== raw(d.base, k) && now !== v)
            out.push({
              uniq: d.uniq,
              title: d.title,
              key: k,
              message: `플토 값이 ‘${now || "(비어 있음)"}’로 바뀌었습니다. 이 수정을 되돌린 뒤 다시 고치세요.`,
            })
        }
      }
    })
    return out
  }

  /**
   * 표·검토 창·저장 요청에서 같은 기준으로 보낼 주문과 빼 둘 주문을 나눈다.
   * - 표에 없는 주문은 지금 ERP 값을 모르므로 보내지 않는다(요청에는 바뀌지 않은 칸도 들어가 옛 값으로 덮어쓸 수 있다).
   * - 묶음 항목(연락처·주소)을 고친 주문은 같은 묶음에서 고친 주문 하나라도 빠지면 함께 뺀다(묶음 안 값이 갈라지지 않게).
   */
  saveScope(current: Map<string, Entity>, reviewed?: ReadonlySet<string>) {
    const drafts = this.list()
    const held: SaveHold[] = []
    const heldBundles = new Set(this.pendingBundles)
    const onPage = drafts.filter((d) => {
      if (d.pending) return false
      const excluded = reviewed && !reviewed.has(d.uniq)
      if (!excluded && current.has(d.uniq)) return true
      held.push({ uniq: d.uniq, title: d.title, cause: excluded ? "review" : "page", reason: excluded
        ? "검토할 때 제외한 주문입니다. 수정한 주문이 보이는 페이지에서 저장하세요."
        : "이 페이지에 없어 지금 플토 값을 확인할 수 없습니다. 그 주문이 보이는 페이지에서 저장하세요." })
      const bundle = bundleKey(d.bundle_no)
      if (bundle && hasBundleChange(d)) heldBundles.add(bundle)
      return false
    })
    const eligible: Draft[] = []
    for (const d of onPage) {
      const bundle = bundleKey(d.bundle_no)
      if (heldBundles.has(bundle) && hasBundleChange(d)) {
        const pending = this.pendingBundles.has(bundle)
        held.push({ uniq: d.uniq, title: d.title, cause: pending ? "pending" : "bundle", reason: pending
          ? "같은 합포장에 저장 미확인 주문이 있습니다. 표에서 저장 결과를 먼저 확인하세요."
          : "같은 합포장에서 수정한 주문이 모두 보이는 페이지에서 수령 정보를 함께 저장하세요." })
        continue
      }
      eligible.push(d)
    }
    return { eligible, held }
  }

  /** 저장 직전에 다시 불러온 ERP 값 위에 고친 칸만 얹어 보낸다. */
  plan(current: Map<string, Entity>, reviewed?: ReadonlySet<string>): SavePlan {
    const { eligible, held } = this.saveScope(current, reviewed)
    const send = eligible.map(d => {
      const e = current.get(d.uniq)!
      const row: Record<string, unknown> = {}
      for (const k of PAYLOAD_KEYS) row[k] = e[k]
      Object.assign(row, d.changes)
      return { draft: { ...d, base: { ...d.base }, changes: { ...d.changes } }, row }
    })
    return { send, held }
  }

  /**
   * 저장 결과를 주문별로 반영한다. 보낸 뒤 사용자가 그 주문을 또 고쳤으면 건드리지 않는다.
   * - saved: 초안을 지운다.
   * - mismatch: 반영된 칸은 지우고 반영되지 않은 칸만 남긴다. 「전」 값은 다시 불러온 ERP 값으로 바꾼다.
   * - unverified: 그대로 둔다.
   */
  settle(sent: Draft[], outcomes: SaveOutcome[], fresh: Map<string, Entity>) {
    const byUniq = new Map(outcomes.map((o) => [o.uniq, o]))
    for (const s of sent) {
      const o = byUniq.get(s.uniq)
      const cur = this.drafts.get(s.uniq)
      if (!o || !cur || !sameChanges(cur.changes, s.changes)) continue
      if (o.status === "saved") this.drafts.delete(s.uniq)
      else if (o.status === "unverified") cur.pending = true
      else if (o.status === "mismatch") {
        delete cur.pending
        const e = fresh.get(s.uniq)
        const keep: Partial<Record<EditKey, string>> = {}
        for (const f of o.fields) keep[f.key] = f.expected
        const base: Record<string, unknown> = {}
        if (e) for (const k of PAYLOAD_KEYS) base[k] = e[k]
        this.drafts.set(s.uniq, { ...cur, base: e ? base : cur.base, changes: keep })
      }
    }
    this.emit()
  }
}

export interface SaveHold {
  cause: "page" | "review" | "bundle" | "pending"
  uniq: string
  title: string
  reason: string
}

export interface SavePlan {
  /** 보낼 주문: 보낸 때의 초안 사본과 ERP에 넘길 줄 */
  send: { draft: Draft; row: Record<string, unknown> }[]
  /** 이번에 보내지 않는 주문(초안은 그대로 남는다) */
  held: SaveHold[]
}

export interface FieldMismatch {
  key: EditKey
  expected: string
  actual: string
}

export type SaveOutcome =
  | { uniq: string; title: string; status: "saved" }
  | { uniq: string; title: string; status: "mismatch"; fields: FieldMismatch[] }
  | { uniq: string; title: string; status: "unverified"; reason: string }
  | { uniq: string; title: string; status: "held"; reason: string }

/** 저장 뒤 다시 불러온 ERP 값(fresh)과 보낸 값을 주문별로 견준다. 앞뒤 공백만 다른 것은 같은 값으로 본다. */
export function verifySaved(sent: Draft[], fresh: Map<string, Entity>): SaveOutcome[] {
  return sent.map((d): SaveOutcome => {
    const e = fresh.get(d.uniq)
    if (!e || (d.solution !== undefined && raw(e, "sol_no") !== d.solution) ||
        d.bundle_no !== raw(e, "bundle_no") || d.title !== (raw(e, "shop_ord_no") || d.uniq))
      return {
        uniq: d.uniq,
        title: d.title,
        status: "unverified",
        reason: "현재 목록에서 같은 주문을 찾지 못했습니다. 원래 주문과 묶음이 보이는 목록에서 저장 결과를 확인하세요.",
      }
    const fields: FieldMismatch[] = []
    for (const [k, v] of Object.entries(d.changes) as [EditKey, string][]) {
      const actual = raw(e, k)
      if (actual.trim() !== v.trim()) fields.push({ key: k, expected: v, actual })
    }
    return fields.length ? { uniq: d.uniq, title: d.title, status: "mismatch", fields } : { uniq: d.uniq, title: d.title, status: "saved" }
  })
}

const hasBundleChange = (d: Draft) => (Object.keys(d.changes) as EditKey[]).some((k) => EDIT_FIELDS[k].bundle)

function sameChanges(a: Partial<Record<EditKey, string>>, b: Partial<Record<EditKey, string>>): boolean {
  const ka = Object.keys(a) as EditKey[]
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k])
}

/** 묶음 동기화 항목이면 같은 묶음의 수정 가능한 주문까지, 아니면 그 주문만. */
export function editTargets(rows: Entity[], entity: Entity, key: EditKey): Entity[] {
  if (!EDIT_FIELDS[key].bundle) return [entity]
  const b = bundleKey(entity.bundle_no)
  if (!b) return [entity]
  const mates = rows.filter(r => r !== entity && bundleKey(r.bundle_no) === b && !editBlockReason(r))
  return [entity, ...mates]
}
