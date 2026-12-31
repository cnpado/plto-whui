/*
 * 오른쪽 아래에 떠오르는 알림. 어디서 띄우든 한 자리에 아래부터 쌓여 서로 가리지 않는다.
 * shadcn의 Toast(Radix)는 떠 있는 동안 Esc를 먼저 가져가 열린 메뉴와 창이 닫히지 않으므로 쓰지 않는다.
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { X, type Icon } from "@/components/icons"
import { Button } from "./button"
import { cn } from "@/lib/utils"

const NoticeStackContext = createContext<HTMLElement | null>(null)

/** 화면에 하나만 둔다. 안쪽의 Notice가 모두 이 자리에 쌓인다. */
export function NoticeProvider({ children, beside }: { children: ReactNode; /** 오른쪽 패널이 열려 있으면 그 옆에 쌓아 아래쪽 버튼을 가리지 않는다 */ beside?: boolean }) {
  const [stack, setStack] = useState<HTMLElement | null>(null)
  return <NoticeStackContext.Provider value={stack}>
    {children}
    <div ref={setStack} role="region" aria-label="알림" aria-live="polite"
      className={cn("pointer-events-none fixed bottom-4 z-(--z-toast) flex w-[360px] max-w-[calc(100vw-32px)] flex-col-reverse gap-2 text-body text-foreground", beside ? "right-102" : "right-4")} />
  </NoticeStackContext.Provider>
}

const TONE = {
  neutral: "bg-neutral-fill text-neutral-fg",
  warning: "bg-warning-fill text-warning-fill-fg",
  danger: "bg-danger-fill text-danger-fg",
  success: "bg-success-fill text-success-fg",
}

export function Notice({ icon: Icon, tone = "neutral", title, children, actions, duration, onClose, closeLabel = "알림 닫기" }: {
  icon: Icon
  tone?: keyof typeof TONE
  title: ReactNode
  children?: ReactNode
  /** 버튼은 두 개까지. 첫 번째를 주 버튼으로 둔다. 폭은 똑같이 나눈다. */
  actions?: ReactNode
  /** 스스로 사라질 때까지의 ms. 없으면 닫을 때까지 남는다. 읽는 중(마우스·포커스)과 화면을 보지 않는 동안에는 멈춘다. */
  duration?: number
  /** 없으면 닫기 버튼을 두지 않는다. 누군가 맡아야 끝나는 알림에만 쓴다. */
  onClose?: () => void
  closeLabel?: string
}) {
  const stack = useContext(NoticeStackContext)
  const [held, hold] = useState(false)
  const [away, leave] = useState(() => document.hidden)
  const left = useRef(duration ?? 0)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  useEffect(() => {
    const on = () => leave(document.hidden)
    document.addEventListener("visibilitychange", on)
    return () => document.removeEventListener("visibilitychange", on)
  }, [])
  useEffect(() => { left.current = duration ?? 0 }, [duration])
  useEffect(() => {
    if (!duration || held || away) return
    const started = Date.now()
    const timer = window.setTimeout(() => close.current?.(), left.current)
    return () => {
      window.clearTimeout(timer)
      // 다시 셀 때 바로 사라지지 않게 2초는 남긴다.
      left.current = Math.max(2000, left.current - (Date.now() - started))
    }
  }, [duration, held, away])
  if (!stack) return null
  return createPortal(
    <section data-slot="notice" role={tone === "danger" ? "alert" : undefined}
      onPointerEnter={() => hold(true)} onPointerLeave={() => hold(false)}
      onFocus={() => hold(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) hold(false) }}
      className="enter-up pointer-events-auto rounded-lg bg-card p-4 shadow-elev-3">
      <div className="flex gap-3">
        <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-full", TONE[tone])}><Icon className="size-4" /></span>
        <div className="min-w-0 flex-1 pt-1">
          <strong className="block font-semibold break-keep">{title}</strong>
          {children && <div className="mt-1 text-table break-keep text-muted-foreground">{children}</div>}
        </div>
        {onClose && <Button variant="ghost" size="icon-sm" className="-mt-1 -mr-1 text-muted-foreground hover:text-foreground" aria-label={closeLabel} onClick={onClose}><X /></Button>}
      </div>
      {/* 두 버튼은 글자 길이와 상관없이 1:1, 하나면 전체 폭으로 둔다(2026-12-29 사용자 요청). */}
      {actions && <div className="mt-4 grid auto-cols-fr grid-flow-col gap-2 *:h-8 *:min-w-0">{actions}</div>}
    </section>, stack)
}
