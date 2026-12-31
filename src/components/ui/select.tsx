import * as React from "react"
import { Select as SelectPrimitive } from "radix-ui"
import { Check, ChevronDown } from "@/components/icons"

import { cn } from "@/lib/utils"
import { usePortalContainer } from "@/lib/portal"
import { fieldClass } from "./input"

/* 값을 고르는 드롭다운: 닫힌 모양은 입력 계열(면), 펼친 목록은 흰 면 + 선. */

function Select(props: React.ComponentProps<typeof SelectPrimitive.Root>) {
  return <SelectPrimitive.Root data-slot="select" {...props} />
}

function SelectValue(props: React.ComponentProps<typeof SelectPrimitive.Value>) {
  return <SelectPrimitive.Value data-slot="select-value" {...props} />
}

/* Shadow DOM 안에서는 document.activeElement가 호스트로만 보여 Radix가 목록 안의 포커스를 알지 못한다.
   여는 클릭이 포커스를 되가져가지 않게 하고, 방향키 이동은 직접 처리한다. */
function keepListFocus(event: React.MouseEvent<HTMLElement>) {
  if (event.currentTarget.dataset.state === "open") event.preventDefault()
}

function moveFocus(event: React.KeyboardEvent<HTMLElement>) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) || event.ctrlKey || event.altKey || event.metaKey) return
  event.preventDefault()
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>("[role=option]:not([data-disabled])")]
  const current = items.indexOf((event.target as HTMLElement).closest<HTMLElement>("[role=option]")!)
  const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 :
    event.key === "ArrowDown" ? Math.min(current + 1, items.length - 1) : current < 0 ? items.length - 1 : Math.max(current - 1, 0)
  items[next]?.scrollIntoView({ block: "nearest" })
  items[next]?.focus()
}

function SelectTrigger({ className, children, ...props }: React.ComponentProps<typeof SelectPrimitive.Trigger>) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      onClick={keepListFocus}
      className={cn(
        fieldClass,
        "flex h-8 w-fit shrink-0 cursor-pointer items-center justify-between gap-2 px-3 whitespace-nowrap data-[placeholder]:text-muted-foreground data-[state=open]:bg-field-hover [&>span]:truncate",
        className,
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  )
}

function SelectContent({ className, children, position = "popper", ...props }: React.ComponentProps<typeof SelectPrimitive.Content>) {
  const container = usePortalContainer()
  return (
    <SelectPrimitive.Portal container={container}>
      <SelectPrimitive.Content
        data-slot="select-content"
        onKeyDown={moveFocus}
        position={position}
        sideOffset={4}
        className={cn(
          "relative z-(--z-popover) enter-pop origin-(--radix-select-content-transform-origin) max-h-(--radix-select-content-available-height) min-w-[8rem] overflow-x-hidden overflow-y-auto rounded-lg bg-popover p-1 shadow-elev-2 text-popover-foreground",
          position === "popper" && "w-full min-w-(--radix-select-trigger-width)",
          className,
        )}
        {...props}
      >
        <SelectPrimitive.Viewport>{children}</SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  )
}

function SelectItem({ className, children, ...props }: React.ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "relative flex h-8 w-full cursor-pointer items-center gap-2 rounded-md pr-8 pl-2 text-body outline-hidden select-none focus:bg-accent data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    >
      <span className="absolute right-2 flex size-4 items-center justify-center">
        <SelectPrimitive.ItemIndicator>
          <Check className="size-4" />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  )
}

/** 값 목록만으로 그리는 간단한 드롭다운. */
function SimpleSelect({
  value,
  options,
  onChange,
  disabled,
  className,
  "aria-label": ariaLabel,
}: {
  value: string
  options: { label: string; value: string }[]
  onChange: (v: string) => void
  disabled?: boolean
  className?: string
  "aria-label": string
}) {
  // Radix Select는 빈 문자열 값을 쓸 수 없다. 빈 값은 표시용 키로 바꿔 둔다.
  const EMPTY = "__empty__"
  const enc = (v: string) => (v === "" ? EMPTY : v)
  return (
    <Select disabled={disabled} value={enc(value)} onValueChange={(v) => { if (!disabled) onChange(v === EMPTY ? "" : v) }}>
      <SelectTrigger aria-label={ariaLabel} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={enc(o.value)}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SimpleSelect }
