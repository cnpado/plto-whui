/*
 * 사이드바 재배치 (시안). ERP 왼쪽 메뉴에서 읽은 항목을 화면 이름(state)으로 옮겨 7묶음으로 만든다.
 * 권한 때문에 ERP가 숨긴 항목은 읽히지 않으므로 그대로 빠지고, 대응표에 없는 화면은 원래 묶음에 남는다.
 */
import type { MenuItem, MenuSection } from "@/bridge/erp-shell"

export interface MenuGroup { heading: string | null; items: MenuItem[] }
export interface ArrangedSection extends MenuSection { groups: MenuGroup[] }

interface Plan {
  key: string
  label: string
  title: string
  /** 소제목과 그 안의 화면. "main." 뒤의 이름을 적는다. */
  groups: [heading: string | null, states: string[]][]
}

const LOGS = ["log_map_history", "log_del_history", "log_excel_history", "log_auto_soldout_history", "log_stock_alloc_history",
  "log_barcode_history", "log_order_status_history", "log_configs_history", "log_configs_scheduler", "user_connect_history"]

export const MENU_PLAN: Plan[] = [
  { key: "navi-order", label: "주문", title: "주문 관리", groups: [
    ["처리", ["order_shipment_payment_list", "order_shipment_order_list", "order_shipment_unstoring_list", "order_shipment_delivery_list",
      "order_shipment_fulfillment_order_list", "order_shipment_integrated_list", "order_shipment_claim_list"]],
    ["규칙", ["order_shipment_mapping_rule", "order_shipment_gift_list"]],
  ] },
  { key: "navi-customer_inquiry", label: "문의", title: "문의", groups: [[null, ["order_customer_inquiry_list"]]] },
  { key: "navi-product", label: "상품", title: "상품 관리", groups: [
    ["상품", ["online_product_list", "prodScrap_match_list", "keyword_analysis"]],
    ["템플릿", ["settings_category", "setForm_template_list"]],
    ["SKU 매칭", ["online_prod_match", "order_shipment_mapping"]],
  ] },
  { key: "navi-stock", label: "재고", title: "재고 관리", groups: [
    ["재고", ["stock_inventory_list", "stock_inventory_inout"]],
    ["SKU 상품", ["prod_product_list", "prod_set_list"]],
    ["거래처", ["stock_warehouse_list", "settings_supplier_list"]],
  ] },
  { key: "navi-calculate", label: "정산", title: "정산·통계", groups: [
    ["정산", ["calculate_state_list", "calculate_detail_list", "calculate_order_list"]],
    ["통계", ["summary"]],
  ] },
  { key: "navi-work", label: "작업", title: "작업과 기록", groups: [["작업", ["work", "scheduler"]], ["기록", LOGS]] },
  { key: "navi-settings", label: "설정", title: "설정", groups: [
    ["연동", ["settings_shop_account", "settings_delivery"]],
    ["회사", ["configs_system", "configs_admin", "configs_user"]],
    ["계정", ["configs_master_edit"]],
    ["이용·결제", ["pay_count_list", "pay_history", "pay_method_list"]],
  ] },
]

/** 화면이 아닌 동작(이용료 결제)은 state가 없어 원래 묶음을 따라 이 묶음의 마지막 소제목에 둔다. */
const MERGED: Record<string, string> = { "navi-pay_list": "navi-settings" }

export function arrangeMenu(menu: MenuSection[]): ArrangedSection[] {
  const all = new Map<string, MenuItem>()
  for (const section of menu) for (const item of section.direct ? [section.direct] : section.items) {
    if (item.state) all.set(item.state, item)
  }
  const planned = new Set(MENU_PLAN.flatMap(plan => plan.groups.flatMap(([, states]) => states.map(s => "main." + s))))
  const rest = (section: MenuSection) => (section.direct ? [section.direct] : section.items).filter(i => !i.state || !planned.has(i.state))

  const out: ArrangedSection[] = []
  for (const plan of MENU_PLAN) {
    const groups: MenuGroup[] = plan.groups.map(([heading, states]) => ({
      heading, items: states.flatMap(s => all.get("main." + s) ?? []),
    }))
    const kept = menu.filter(s => s.key === plan.key || MERGED[s.key] === plan.key).flatMap(rest)
    if (kept.length) groups[groups.length - 1].items.push(...kept)
    const filled = groups.filter(g => g.items.length)
    if (!filled.length) continue
    const items = filled.flatMap(g => g.items)
    const source = menu.find(s => s.key === plan.key)
    out.push({ key: plan.key, label: plan.label, title: plan.title, items,
      direct: source?.direct && items.length === 1 ? items[0] : null, groups: filled })
  }
  // 대응표에 없는 묶음(가격비교 등)은 그대로 둔다.
  for (const section of menu) {
    if (MENU_PLAN.some(p => p.key === section.key) || MERGED[section.key]) continue
    const items = rest(section)
    if (items.length) out.push({ ...section, groups: [{ heading: null, items }] })
  }
  return out
}

/** 화면 찾기: 띄어쓰기와 대소문자를 가리지 않고 화면 이름, 묶음, 소제목에서 찾는다. */
export function findScreens(sections: ArrangedSection[], query: string) {
  const norm = (s: string) => s.replace(/\s/g, "").toLowerCase()
  const word = norm(query)
  return sections.flatMap(section => section.groups.flatMap(group => group.items
    .filter(item => item.state && (!word || norm(section.title + (group.heading ?? "") + item.label).includes(word)))
    .map(item => ({ item, path: group.heading ? section.title + " · " + group.heading : section.title }))))
}
