import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** 입력칸 하나의 오류. 그 칸 바로 아래에 두고 칸에는 aria-invalid를 단다. 문장을 붉은 글자로만 쓰는 곳은 여기뿐이다. */
export function FieldError({ children, id, className }: { children: ReactNode; id?: string; className?: string }) {
  return <span id={id} role="alert" className={cn("block text-label break-keep text-danger-fg", className)}>{children}</span>
}
