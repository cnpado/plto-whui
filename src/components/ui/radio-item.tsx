import { useLayoutEffect, useRef, type ComponentProps, type FocusEvent, type KeyboardEvent, type ReactNode } from "react"
import { nextRadio } from "@/lib/radio-keys"
import { cn } from "@/lib/utils"

/** 묶음에서 Tab이 멈추는 자리는 하나다. */
function setStop(radios: HTMLElement[], stop?: HTMLElement) {
  for (const radio of radios) radio.tabIndex = radio === stop ? 0 : -1
}

const radiosIn = (root: HTMLElement) => [...root.querySelectorAll<HTMLButtonElement>("[role=radio]:not(:disabled)")]

/**
 * 하나를 고르는 라디오 묶음. Tab은 고른 항목(없으면 첫 항목)에 한 번만 멈추고, 방향키·Home·End로 옮기면 바로 고른다.
 * manual: 고르는 즉시 실행되고 닫히는 목록. 옮기기만 하고 Space나 Enter로 고른다.
 * Radix RadioGroup은 방향키를 document에서 듣는데, 작업 창이 키 입력을 밖으로 내보내지 않아 쓰지 못한다.
 */
export function RadioGroup({ manual, ...props }: ComponentProps<"div"> & { manual?: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  // 고른 값과 항목은 부모가 바꾸므로 그릴 때마다 맞춘다. 안에서 옮기는 중이면 지금 있는 항목을 지킨다.
  useLayoutEffect(() => {
    const radios = radiosIn(root.current!)
    setStop(radios, radios.find((radio) => radio.matches(":focus")) ?? radios.find((radio) => radio.ariaChecked === "true") ?? radios[0])
  })
  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    const radios = radiosIn(event.currentTarget)
    const at = radios.find((radio) => radio === (event.target as Element))
    if (at) setStop(radios, at)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
    const radios = radiosIn(event.currentTarget)
    const from = radios.findIndex((radio) => radio === (event.target as Element))
    const to = from < 0 ? null : nextRadio(event.key, from, radios.length)
    if (to === null) return
    event.preventDefault()
    event.stopPropagation()
    radios[to].focus()
    if (!manual) radios[to].click()
  }
  return <div ref={root} role="radiogroup" onFocus={onFocus} onKeyDown={onKeyDown} {...props} />
}

/** RadioGroup 안에서만 쓴다. */
export function RadioItem({ checked, disabled, onSelect, children }: { checked: boolean; disabled?: boolean; onSelect: () => void; children: ReactNode }) {
  return <button type="button" role="radio" disabled={disabled} aria-checked={checked} onClick={onSelect}
    className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50">
    <span className={cn("grid size-4 shrink-0 place-items-center rounded-full border border-input", checked && "border-primary")}>
      {checked && <span className="size-2 rounded-full bg-primary" />}
    </span>
    {children}
  </button>
}
