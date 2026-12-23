import type { ErpColumn, ErpRow } from "@/bridge/erp-grid"

export type Layout = { fixed: string[]; free: string[]; widths: Record<string, number>; native?: boolean; visibility?: Record<string, boolean> }

const standard = [
  ["ord_status", 94], ["shop_name", 203], ["shop_ord_no", 150], ["order_name", 88], ["order_tel", 150], ["to_name", 88],
  ["shop_sale_name", 280], ["shop_opt_name", 150], ["sale_cnt", 56], ["shop_add_opt_name", 150],
] as const

export const defaults: Layout = {
  fixed: standard.map(([id]) => id),
  free: [],
  visibility: {},
  widths: Object.fromEntries(standard),
}

export const productDefaults: Layout = {
  fixed: ["shop_cd", "shop_sale_name"],
  free: ["sale_status", "shop_sale_no", "c_sale_cd", "sale_price", "sale_etime", "sale_img1"],
  widths: { shop_cd: 184, shop_sale_name: 310, sale_status: 166, shop_sale_no: 150, c_sale_cd: 148 },
  visibility: { widget: false },
}

export const skuDefaults: Layout = {
  fixed: ["sku_cd", "prod_name"], free: [], widths: {}, visibility: { widget: false },
}

export function parseLayout(value: string | null, fallback = defaults): Layout {
  try {
    const data = JSON.parse(value ?? "null")
    if (Array.isArray(data?.fixed) && Array.isArray(data.free) &&
        [...data.fixed, ...data.free].every(id => typeof id === "string") && data.widths && typeof data.widths === "object") {
      // 이전 기본 배치에서 너비만 조절한 경우에는 새 기본 순서를 적용한다.
      if (!data.visibility && data.fixed.join() === "shop_ord_no,order_name,to_name" &&
          data.free.join() === "shop_sale_name,shop_opt_name,sale_cnt,shop_add_opt_name")
        return { ...defaults, native: data.native, widths: { ...defaults.widths, ...data.widths } }
      return data
    }
  } catch { /* 잘못된 값은 기본 배치로 복원 */ }
  return fallback
}

// 명시적 표시 설정이 우선이며, 미설정 열은 공통 기본값 또는 해당 단계의 ERP 표시 상태를 따른다.
export function visible(c: ErpColumn, layout: Layout, base = defaults) {
  return layout.visibility?.[c.key] ?? base.visibility?.[c.key] ??
    (base.fixed.includes(c.key) || base.free.includes(c.key) || !c.nativeHidden)
}

// 가로 스크롤이 필요하면 고정 영역은 표 폭의 절반까지만 쓴다. 좁은 화면에서는 스크롤 영역을 최소 320px 남긴다.
// 넘치는 고정 열은 화면에서만 풀고, 저장한 설정은 바꾸지 않는다.
export function fitPinned(columns: ErpColumn[], width: number, resizing: Record<string, number> = {}) {
  let room = width - 92 // 선택, 합포장, 메모
  const size = (c: ErpColumn) => resizing[c.key] ?? c.width
  const reserve = columns.reduce((sum, c) => sum + size(c), 0) > room ? Math.max(320, width / 2) : 0
  const ids: string[] = []
  for (const c of columns.filter(c => c.pinned)) {
    room -= size(c)
    if (room < reserve) break
    ids.push(c.key)
  }
  return ids
}

const priceKeys = new Set(["sale_price", "cost_price", "supply_price", "street_price", "sales"])
const quantityKeys = new Set(["stock_cnt", "real_stock", "stock_cnt_real", "stock_cnt_safe", "opt_count"])

// 오른쪽 정렬 열은 원본 폭이 크면 왼쪽 경계가 멀어 보인다. 화면 밖 행도 포함해 같은 폭을 쓴다.
function defaultWidth(c: ErpColumn, rows: ErpRow[]) {
  const price = priceKeys.has(c.key)
  if (!price && !quantityKeys.has(c.key)) return c.width
  // 양쪽 여백 16px, 정렬 화살표와 간격 20px, 한글 제목 한 글자 12px.
  const header = 16 + (c.sortable ? 20 : 0) + c.title.length * 12
  let width = Math.max(price ? 80 : 64, header)
  for (const { entity } of rows) {
    const raw = entity[c.key]
    if (raw == null || raw === "") continue
    const value = typeof raw === "number" ? raw : Number(String(raw).replaceAll(",", ""))
    if (!Number.isSafeInteger(value)) return c.width
    // 표 본문 숫자 한 자리 8px, 천 단위 쉼표 4px.
    const digits = String(Math.abs(value)).length
    width = Math.max(width, 16 + digits * 8 + Math.floor((digits - 1) / 3) * 4 + (value < 0 ? 8 : 0))
  }
  return Math.min(c.width, width)
}

export function arrange(columns: ErpColumn[], layout: Layout, base = defaults, rows: ErpRow[] = []) {
  if (layout.native) return columns.some(c => c.nativeHidden) ? columns.filter(c => !c.nativeHidden) : columns
  const available = new Map(columns.map(c => [c.key, c]))
  const extra = columns.find(c => /^추가(구매)?옵션수량$/.test(c.title.replace(/\s/g, "")))
  const keys = [...new Set([...layout.fixed, ...layout.free, ...(extra ? [extra.key] : []), ...available.keys()])]
  const shown = keys.flatMap(key => {
    const c = available.get(key)
    if (!c || !visible(c, layout, base)) return []
    const w = layout.widths[key] ?? (c === extra ? 76 : defaultWidth(c, rows))
    return [{ ...c, pinned: layout.fixed.includes(key), movable: true, resizable: true,
      width: Number.isFinite(w) ? Math.max(c.minWidth || 30, Math.min(c.maxWidth || 2000, w)) : c.width }]
  })
  // 다른 상품 유형에서 저장한 설정으로 현재 탭의 모든 열이 사라지지 않게 한다.
  return shown.length ? shown : columns.filter(c => !c.nativeHidden)
}

export function relocate(layout: Layout, columns: ErpColumn[], id: string, fixed: boolean, target?: string, after = false): Layout {
  if (target === id || !columns.some(c => c.key === id)) return layout
  const remaining = columns.map(c => c.key).filter(k => !layout.fixed.includes(k) && !layout.free.includes(k))
  const next = { ...layout, fixed: layout.fixed.filter(k => k !== id), free: [...layout.free, ...remaining].filter(k => k !== id) }
  const list = fixed ? next.fixed : next.free
  const at = target ? list.indexOf(target) : -1
  list.splice(at < 0 ? list.length : at + Number(after), 0, id)
  return next
}
