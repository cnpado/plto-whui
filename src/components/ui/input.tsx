import * as React from "react"

import { cn } from "@/lib/utils"

/*
 * 입력 계열 공통 모양 (A안: 면은 고르고 적는 것)
 * field 면, 테두리 없음 → 마우스 올림 field-hover → 포커스 흰 면 + ring 선과 옅은 링.
 * data-edited: 저장하지 않은 수정 / aria-invalid: 오류.
 */
export const fieldClass = cn(
  "rounded-md bg-field text-body text-foreground outline-none transition-colors",
  "placeholder:text-subtle-foreground hover:bg-field-hover",
  "focus-visible:bg-background focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-ring focus-visible:ring-3 focus-visible:ring-ring/20",
  "data-[edited=true]:bg-edited",
  "aria-invalid:bg-danger-bg aria-invalid:outline-1 aria-invalid:-outline-offset-1 aria-invalid:outline-destructive aria-invalid:focus-visible:ring-destructive/20",
  "disabled:pointer-events-none disabled:opacity-50",
)

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return <input type={type} data-slot="input" className={cn(fieldClass, "h-8 w-full min-w-0 px-3", className)} {...props} />
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(fieldClass, "min-h-16 w-full resize-none px-3 py-2", className)} {...props} />
}

export { Input, Textarea }
