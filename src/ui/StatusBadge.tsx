import { useMemo, type ReactNode } from "react"
import { Badge } from "@/components/ui/badge"
import { injector } from "@/bridge/erp-shell"
import { parseTemplate, toneOf, type Tone } from "@/bridge/template"
import { toneBadge } from "./tone"
import { cn } from "@/lib/utils"

export function StatusBadge({tone,children,className}:{tone:Tone; children:ReactNode; className?:string}) {
  return <Badge variant="secondary" className={cn("h-5 rounded px-1.5 text-caption font-medium",toneBadge[tone ?? "muted"],className)}>
    {children}
  </Badge>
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
