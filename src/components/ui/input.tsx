import * as React from "react"

import { cn } from "@/lib/utils"
import { Search, X } from "@/components/icons"
import { Button } from "./button"

/*
 * 입력 계열 공통 모양 (A안: 면은 고르고 적는 것)
 * field 면, 테두리 없음 → 마우스 올림 field-hover → 포커스 시 배경을 유지하고 ring 선과 옅은 링만 추가.
 * data-edited: 저장하지 않은 수정 / aria-invalid: 오류.
 */
export const fieldClass = cn(
  "rounded-md bg-field type-body outline-none transition-colors",
  "placeholder:text-muted-foreground hover:bg-field-hover",
  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring focus-visible:ring-3 focus-visible:ring-ring-soft",
  "data-[edited=true]:bg-edited",
  "aria-invalid:bg-danger-bg aria-invalid:outline-1 aria-invalid:-outline-offset-1 aria-invalid:outline-destructive aria-invalid:focus-visible:outline-destructive aria-invalid:focus-visible:outline-1 aria-invalid:focus-visible:-outline-offset-1 aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring aria-invalid:focus-visible:ring-offset-1 aria-invalid:focus-visible:ring-offset-background",
  "disabled:pointer-events-none disabled:opacity-50",
)

/** 표·팝오버의 짧은 입력과 선택은 28px, 일반 양식은 32px이다. */
export function fieldControl(compact = false) {
  return cn(fieldClass, compact ? "h-compact px-2 type-table" : "h-control px-3")
}

function Input({ className, type, compact, ...props }: React.ComponentProps<"input"> & { compact?: boolean }) {
  return <input type={type} data-slot="input" className={cn(fieldControl(compact), "w-full min-w-0", className)} {...props} />
}

type SearchProps = Omit<React.ComponentProps<"input">, "type" | "onChange" | "defaultValue" | "value"> & {
  value: string
  onValueChange: (value: string) => void
  containerClassName?: string
  compact?: boolean
  withIcon?: boolean
}

/** 지우기도 입력과 같은 경로를 쓴다. 조회를 실행할지는 화면에서 정한다. */
function SearchInput({ value, onValueChange, containerClassName, compact, withIcon, className, ref, ...props }: SearchProps) {
  const input = React.useRef<HTMLInputElement>(null)
  React.useImperativeHandle(ref, () => input.current!, [])
  return <div className={cn("relative min-w-0", containerClassName)}>
    {withIcon && <Search className="pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2 text-muted-foreground" />}
    <Input {...props} compact={compact} ref={input} value={value} onChange={e => onValueChange(e.target.value)}
      className={cn(className, withIcon && "pl-8", compact ? "pr-8" : "pr-9")} />
    {value && !props.readOnly && !props.disabled &&
      <Button type="button" variant="ghost" size={compact ? "icon-sm" : "icon"} aria-label="검색어 지우기" title="검색어 지우기"
        className="absolute inset-y-0 right-0 text-muted-foreground hover:text-foreground focus-visible:ring-inset"
        onMouseDown={e => e.preventDefault()}
        onClick={() => {
          input.current?.focus()
          onValueChange("")
        }}><X className="size-4" /></Button>}
  </div>
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(fieldClass, "min-h-16 w-full resize-none px-3 py-2", className)} {...props} />
}

export { Input, SearchInput, Textarea }
