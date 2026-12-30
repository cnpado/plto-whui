import * as React from "react"

import { cn } from "@/lib/utils"

/*
 * 입력 계열 공통 모양 (A안: 면은 고르고 적는 것)
 * field 면, 테두리 없음 → 마우스 올림 field-hover → 포커스 시 배경을 유지하고 ring 선과 옅은 링만 추가.
 * data-edited: 저장하지 않은 수정 / aria-invalid: 오류.
 */
export const fieldClass = cn(
  "rounded-md bg-field text-body text-foreground outline-none transition-colors",
  "placeholder:text-muted-foreground hover:bg-field-hover",
  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring focus-visible:ring-3 focus-visible:ring-ring-soft",
  "data-[edited=true]:bg-edited",
  "aria-invalid:bg-danger-bg aria-invalid:outline-1 aria-invalid:-outline-offset-1 aria-invalid:outline-destructive aria-invalid:focus-visible:outline-destructive aria-invalid:focus-visible:outline-1 aria-invalid:focus-visible:-outline-offset-1 aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring aria-invalid:focus-visible:ring-offset-1 aria-invalid:focus-visible:ring-offset-background",
  "disabled:pointer-events-none disabled:opacity-50",
)

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return <input type={type} data-slot="input" className={cn(fieldClass, "h-8 w-full min-w-0 px-3", className)} {...props} />
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(fieldClass, "min-h-16 w-full resize-none px-3 py-2", className)} {...props} />
}

export { Input, Textarea }
