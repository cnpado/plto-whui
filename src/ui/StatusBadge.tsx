import type { ReactNode } from "react"
import { orderTone } from "@/bridge/order-status"
import type { Tone } from "@/bridge/template"
import { toneDot } from "./tone"
import { cn } from "@/lib/utils"

/** 상태: 색 점과 글자. 면은 두지 않는다(색은 점에만). */
export function StatusBadge({tone,children,className}:{tone:Tone; children:ReactNode; className?:string}) {
  return <span className={cn("inline-flex items-center gap-2 align-middle whitespace-nowrap",className)}>
    <span aria-hidden className={cn("size-2 shrink-0 rounded-full",tone && tone !== "muted" ? toneDot[tone] : "bg-subtle-foreground")}/>
    <span>{children}</span>
  </span>
}

export function OrderStatus({status}:{status:string}) {
  return <StatusBadge tone={orderTone(status)}>{status}</StatusBadge>
}
