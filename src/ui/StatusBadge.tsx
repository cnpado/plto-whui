import { useMemo, type ReactNode } from "react"
import { injector } from "@/bridge/erp-shell"
import { parseTemplate, toneOf, type Tone } from "@/bridge/template"
import { toneDot } from "./tone"
import { cn } from "@/lib/utils"

/** 상태: 색 점과 글자. 면은 두지 않는다(색은 점에만). */
export function StatusBadge({tone,children,className}:{tone:Tone; children:ReactNode; className?:string}) {
  return <span className={cn("inline-flex items-center gap-2 align-middle whitespace-nowrap",className)}>
    <span aria-hidden className={cn("size-2 shrink-0 rounded-full",tone && tone !== "muted" ? toneDot[tone] : "bg-subtle-foreground")}/>
    <span>{children}</span>
  </span>
}

export function orderTone(status:string, tone:Tone, screenStatus?:string|null):Tone {
  const text = status.replace(/\s+/g,"")
  if (text.includes("보류")) return "warning"
  return text === screenStatus ? "muted" : tone
}

export function OrderStatus({status,screenStatus}:{status:string; screenStatus?:string|null}) {
  const tone = useMemo(()=>{
    if (status === "상태 조회 중" || status === "상태 확인 불가") return null
    try {
      const html = injector()?.get("$filter")("statusColor")(status)
      const badge = typeof html === "string" && parseTemplate(html).find(n=>n.t === "el")
      return badge && badge.t === "el" ? toneOf(badge.classes) : null
    } catch { return null }
  },[status])
  return <StatusBadge tone={orderTone(status,tone,screenStatus)}>{status}</StatusBadge>
}
