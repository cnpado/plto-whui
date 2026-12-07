/*
 * 표에서 바로 고치는 주문 정보: 규칙과 임시 보관(초안).
 *
 * ERP 「주문 정보 수정」과 같은 규칙을 쓴다(ERP 번들에서 확인한 값).
 * - 수정 가능한 주문: 사은품 분할 줄이 아니고(gift_dist_seq 없음) 상태가 신규주문·주문보류·출고대기·출고보류
 * - 바이트 수: ERP String.prototype.byte2 (코드 128 이상 2바이트)
 * - 입력 제한: 상품명 exceptPipeHashEmoji, 옵션명 이모지 불가, 연락처 onlyNum_ (숫자와 -)
 * - 수령자 연락처·주소는 같은 묶음 전체에 같은 값으로 맞춘다(ERP updateTableEditList와 같음)
 *
 * 1차 범위: 상품명, 옵션명, 수령자 휴대폰·전화, 주소·상세주소. 우편번호는 ERP에서도 주소 검색으로만 바뀌어 제외한다.
 */

export type EditKey = "shop_sale_name" | "shop_opt_name" | "to_htel" | "to_tel" | "to_addr1" | "to_addr2"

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
  to_htel: { label: "수령자 휴대폰", required: true, maxBytes: 30, allow: { re: /^[0-9-]*$/, message: "숫자와 - 만 쓸 수 있습니다." }, bundle: true },
  to_tel: { label: "수령자 전화", maxBytes: 30, allow: { re: /^[0-9-]*$/, message: "숫자와 - 만 쓸 수 있습니다." }, bundle: true },
  to_addr1: { label: "주소", required: true, maxBytes: 170, allow: { re: /^[^\uD800-\uDFFF]*$/, message: "이모지는 쓸 수 없습니다." }, bundle: true },
  to_addr2: { label: "상세주소", maxBytes: 170, allow: { re: /^[^\uD800-\uDFFF]*$/, message: "이모지는 쓸 수 없습니다." }, bundle: true },
}

/** 표 열(ERP 열 key) → 그 칸에서 고치는 값. 주소 칸은 주소·상세주소를 함께 고친다. */
export const COLUMN_EDITS: Record<string, EditKey[]> = {
  shop_sale_name: ["shop_sale_name"],
  shop_opt_name: ["shop_opt_name"],
  to_htel: ["to_htel"],
  to_tel: ["to_tel"],
  to_addr1: ["to_addr1", "to_addr2"],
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
  if (f.required && value.trim() === "") return `${f.label}은(는) 꼭 입력해야 합니다.`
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
  bundle_no: string
  /** 저장 확인 창에 보일 이름(쇼핑몰 주문번호) */
  title: string
  /** 처음 고칠 때의 ERP 값(PAYLOAD_KEYS). 이 주문이 표에 없을 때 저장에 쓴다. */
  base: Record<string, unknown>
  changes: Partial<Record<EditKey, string>>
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
  private listeners = new Set<() => void>()
  private version = 0

  constructor(private readonly storageKey: string) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "[]") as Draft[]
      for (const d of saved) if (d?.uniq && d.changes && Object.keys(d.changes).length) this.drafts.set(d.uniq, d)
    } catch {
      /* 저장본이 깨졌으면 버린다 */
    }
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }
  getVersion = () => this.version

  private emit() {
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

  cellCount(): number {
    let n = 0
    this.drafts.forEach((d) => (n += Object.keys(d.changes).length))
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
    for (const e of targets) {
      const uniq = String(e.uniq)
      let d = this.drafts.get(uniq)
      if (!d) {
        const base: Record<string, unknown> = {}
        for (const k of PAYLOAD_KEYS) base[k] = e[k]
        d = { uniq, bundle_no: raw(e, "bundle_no"), title: raw(e, "shop_ord_no") || uniq, base, changes: {} }
      }
      if (value === raw(d.base, key)) delete d.changes[key]
      else d.changes[key] = value
      if (Object.keys(d.changes).length) this.drafts.set(uniq, d)
      else this.drafts.delete(uniq)
    }
    this.emit()
  }

  revert(uniq: string) {
    if (this.drafts.delete(uniq)) this.emit()
  }

  clear() {
    if (!this.drafts.size) return
    this.drafts.clear()
    this.emit()
  }

  /**
   * 저장 전에 검사한다. current: 지금 표에 있는 주문(uniq → entity). 있으면 지금 상태로 수정 가능 여부를 다시 본다.
   */
  errors(current: Map<string, Entity>): DraftError[] {
    const out: DraftError[] = []
    this.drafts.forEach((d) => {
      const e = current.get(d.uniq)
      const block = e ? editBlockReason(e) : null
      if (block) out.push({ uniq: d.uniq, title: d.title, key: null, message: block })
      for (const [k, v] of Object.entries(d.changes) as [EditKey, string][]) {
        const m = validate(k, v)
        if (m) out.push({ uniq: d.uniq, title: d.title, key: k, message: m })
      }
    })
    return out
  }

  /** ERP updateOrder에 넘길 editedList. 표에 있는 주문은 지금 ERP 값 위에, 없는 주문은 처음 값 위에 고친 값을 얹는다. */
  payload(current: Map<string, Entity>): Record<string, unknown>[] {
    return this.list().map((d) => {
      const e = current.get(d.uniq)
      const row: Record<string, unknown> = {}
      for (const k of PAYLOAD_KEYS) row[k] = e ? e[k] : d.base[k]
      Object.assign(row, d.changes)
      return row
    })
  }
}

/** 묶음 동기화 항목이면 같은 묶음의 수정 가능한 주문까지, 아니면 그 주문만. */
export function editTargets(rows: Entity[], entity: Entity, key: EditKey): Entity[] {
  if (!EDIT_FIELDS[key].bundle) return [entity]
  const b = raw(entity, "bundle_no")
  const mates = rows.filter((r) => r !== entity && b && raw(r, "bundle_no") === b && !editBlockReason(r))
  return [entity, ...mates]
}
