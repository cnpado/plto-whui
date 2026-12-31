import { orderStatusValue } from "@/bridge/order-status"
import type { Order } from "@/bridge/team-memos"
import { ChevronDown, ChevronUp } from "@/components/icons"
import { erpTimeText } from "@/lib/date"
import { StatusBadge } from "./StatusBadge"

const text = (value: unknown) => String(value ?? "").trim()

/** 주문번호가 같아도 상품마다 관리번호가 다르다. 메모를 연결하기 전부터 함께 보여 준다. */
export function MemoOrderSummary({ order, expanded }: { order: Order; expanded?: boolean }) {
  const names = [...new Set([order.order_name, order.to_name].map(text).filter(Boolean))]
  const quantity = text(order.sale_cnt)
  const item = [text(order.shop_sale_name), text(order.shop_opt_name), quantity && quantity + "개"].filter(Boolean).join(" · ")
  const account = [text(order.shop_name), text(order.shop_id)].filter(Boolean)
  return <span className="block space-y-1 break-words">
    <span className="flex items-center gap-2">
      <strong className="min-w-0 flex-1 font-semibold">{names.join(" → ") || "이름 없음"}</strong>
      {text(order.ord_status) && <StatusBadge {...orderStatusValue(text(order.ord_status))} />}
      {expanded !== undefined && (expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />)}
    </span>
    <span className={expanded === false ? "line-clamp-2" : "block"} title={item}>{item}</span>
    <span className="block break-all font-medium">{[text(order.shop_ord_no), ...new Set(account)].filter(Boolean).join(" · ")}</span>
    <span className="block type-help tabular-nums">
      <time title={text(order.wdate)}>{erpTimeText(text(order.wdate))}</time> · 관리번호 {text(order.uniq)}
    </span>
  </span>
}
