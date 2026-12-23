/**
 * 표 설정(표 도구 줄의 톱니 아이콘): 강조 규칙과 배송 배지 표시.
 * 설정은 이 PC의 localStorage(whui:table-settings)에 남고, 다른 플토 탭에도 바로 반영된다.
 *
 * 강조 규칙: 맞는 칸의 값을 danger 색조 칩으로 그린다(표와 오른쪽 상세 패널이 같이 쓴다).
 * - 주문수량(sale_cnt)이 qtyOver보다 크면
 * - 배송방법(ship_method)이 shipMethods 중 하나를 담고 있으면(예: 퀵배송, 방문수령)
 */
import { useSyncExternalStore } from "react"

export interface TableSettings {
  logenQuantity: boolean
  qtyOn: boolean
  qtyOver: number
  shipOn: boolean
  shipMethods: string[]
  /** 쇼핑몰 상품명 앞의 ERP 그림 배송 배지(슈팅배송·오늘출발…). 끄면 그리지 않는다. */
  badgeImgOn: boolean
}

export const DEFAULT_SETTINGS: TableSettings = { logenQuantity: true, qtyOn: true, qtyOver: 1, shipOn: true, shipMethods: ["퀵배송", "방문수령"], badgeImgOn: true }

const KEY = "whui:table-settings"
const listeners = new Set<() => void>()
let current = read()

function read(): TableSettings {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULT_SETTINGS
    const v = JSON.parse(raw) as Partial<TableSettings>
    return {
      logenQuantity: v.logenQuantity !== false,
      qtyOn: typeof v.qtyOn === "boolean" ? v.qtyOn : DEFAULT_SETTINGS.qtyOn,
      qtyOver: Number.isFinite(v.qtyOver) ? Math.max(0, Math.floor(v.qtyOver as number)) : DEFAULT_SETTINGS.qtyOver,
      shipOn: typeof v.shipOn === "boolean" ? v.shipOn : DEFAULT_SETTINGS.shipOn,
      shipMethods: Array.isArray(v.shipMethods) ? v.shipMethods.filter((s): s is string => typeof s === "string" && !!s.trim()) : DEFAULT_SETTINGS.shipMethods,
      badgeImgOn: typeof v.badgeImgOn === "boolean" ? v.badgeImgOn : DEFAULT_SETTINGS.badgeImgOn,
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function setTableSettings(patch: Partial<TableSettings>) {
  current = { ...current, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    /* 저장 못 해도 이 화면에는 적용 */
  }
  listeners.forEach((l) => l())
}

export function resetTableSettings() {
  setTableSettings({ ...DEFAULT_SETTINGS, logenQuantity: current.logenQuantity })
}

export const logenQuantityEnabled = () => current.logenQuantity

window.addEventListener("storage", (e) => {
  if (e.key !== KEY) return
  current = read()
  listeners.forEach((l) => l())
})

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useTableSettings = (): TableSettings => useSyncExternalStore(subscribe, () => current)

/** 이 열·값을 강조할지. */
export function emphasized(colKey: string, entity: Record<string, unknown>, s: TableSettings): boolean {
  if (colKey === "sale_cnt") return s.qtyOn && Number(entity.sale_cnt) > s.qtyOver
  if (colKey === "ship_method") {
    const v = String(entity.ship_method ?? "").replace(/\s+/g, "")
    return s.shipOn && !!v && s.shipMethods.some((m) => v.includes(m.replace(/\s+/g, "")))
  }
  return false
}
