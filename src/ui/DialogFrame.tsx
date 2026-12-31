import { useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode, type SyntheticEvent } from "react"
import { PortalContainerContext } from "@/lib/portal"
import { cn } from "@/lib/utils"
import { TaskColumns } from "@/components/ui/panel"
import { DialogTitle } from "./DialogTitle"
import { cellPosition, type CellRect } from "./cell-position"

/** 화면은 목적만 고른다. 값은 app.css에서 원본 창과 함께 바뀐다. */
export const dialogWidth = {
  short: "w-dialog-short", review: "w-dialog-review", task: "w-dialog-task",
  table: "w-dialog-table", editor: "w-dialog-editor",
} as const
export type DialogSize = keyof typeof dialogWidth
type Placement = { size: DialogSize; anchor?: never } | { size?: never; anchor: CellRect }

export const dialogSurface = "max-w-[calc(100vw-32px)] overflow-hidden rounded-lg bg-background text-table text-foreground shadow-elev-3 enter-dialog"
export const modalSurface = cn(dialogSurface, "visible pointer-events-auto fixed inset-0 m-auto p-0 backdrop:bg-overlay")

const stop = (event: SyntheticEvent) => event.stopPropagation()

/**
 * 새 화면의 작업 창. 브라우저 대화창이라 뒤 화면은 눌리지 않는다.
 * 키 입력은 여기서 멈춘다. ERP 창 위에 떠 있을 때 Esc가 뒤 창까지 닫지 않게 한다.
 * 안에서 여는 팝오버는 창 안쪽 자리에 그린다. 밖에 그리면 창 뒤에 가린다.
 */
export function DialogFrame({ label, onClose, outside, size, anchor, alert, className, children }: Placement & {
  label: string
  /** Esc. 처리 중이라 닫을 수 없으면 비워 둔다. */
  onClose?: () => void
  /** 창 바깥을 눌러도 닫는다. 보기 위주의 창에만 쓴다. */
  outside?: boolean
  /** 닫힘 자체도 답변인 확인 창에서만 쓴다. */
  alert?: { titleId: string; bodyId?: string; dismiss: () => void }
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const pressed = useRef(false)
  const [portal, setPortal] = useState<HTMLDivElement | null>(null)
  useLayoutEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => node.close()
  }, [])
  useLayoutEffect(() => {
    const node = ref.current
    if (!anchor || !node) return
    const align = () => {
      const { left, top } = cellPosition(anchor, node.offsetWidth, node.offsetHeight, window.innerWidth, window.innerHeight)
      node.style.left = left + "px"
      node.style.top = top + "px"
    }
    align()
    const observer = new ResizeObserver(align)
    observer.observe(node)
    window.addEventListener("resize", align)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", align)
      node.style.removeProperty("left")
      node.style.removeProperty("top")
    }
  }, [anchor])
  return (
    <dialog
      ref={ref}
      aria-label={alert ? undefined : label}
      role={alert ? "alertdialog" : undefined}
      aria-labelledby={alert?.titleId}
      aria-describedby={alert?.bodyId}
      onClose={event => {
        // 강제로 닫혀도 확인을 기다리는 쪽이 남지 않게 한다. 안쪽 창의 닫힘은 무시한다.
        if (event.currentTarget === event.target && !event.currentTarget.open) alert?.dismiss()
      }}
      onCancel={(event) => {
        // React에서는 안쪽에 겹쳐 띄운 창의 취소도 여기까지 올라온다.
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        onClose?.()
      }}
      // 안에서 누른 채 끌고 나가 놓은 것은 바깥 클릭이 아니다. 팝오버가 열려 있으면 그것만 닫는다.
      onPointerDownCapture={(event) => {
        pressed.current = event.target === ref.current && !portal?.querySelector("[data-radix-popper-content-wrapper]")
      }}
      onClick={(event) => {
        event.stopPropagation()
        if (outside && pressed.current && event.target === ref.current) onClose?.()
        pressed.current = false
      }}
      onDoubleClick={stop}
      onKeyDown={(event) => {
        event.stopPropagation()
        // Esc를 거듭 누르면 브라우저가 취소를 막아도 닫는다. 처리 중에는 키부터 막는다.
        if (event.key === "Escape" && !onClose) event.preventDefault()
      }}
      className={cn(
        anchor
          ? "visible pointer-events-auto fixed inset-auto m-0 w-[340px] max-h-[calc(100dvh-16px)] max-w-[calc(100vw-16px)] overflow-hidden rounded-lg bg-background p-0 text-table text-foreground shadow-elev-2 backdrop:bg-transparent"
          : [modalSurface, dialogWidth[size]],
        className,
      )}
    >
      <PortalContainerContext.Provider value={portal}>{children}</PortalContainerContext.Provider>
      <div ref={setPortal} />
    </dialog>
  )
}

const heights = {
  auto: "",
  list: "h-[640px]",
  grid: "h-[800px]",
  full: "h-[calc(100dvh-64px)]",
}

type ContentProps = Omit<ComponentProps<typeof DialogTitle>, "children"> & {
  height?: keyof typeof heights
  description?: ReactNode
  form?: Pick<ComponentProps<"form">, "ref" | "onSubmit" | "noValidate" | "aria-busy">
  onKeyDown?: ComponentProps<"div">["onKeyDown"]
  area?: string
  children: ReactNode
}

/** 별도 호스트에 붙어야 하는 창도 같은 열과 제목을 쓴다. */
export function DialogContent({ title, onClose, disabled, tools, description, height = "auto",
  form, onKeyDown, area, children, ref, className, beforeTitle }: ContentProps &
  Pick<ComponentProps<"div">, "ref" | "className"> & { beforeTitle?: ReactNode }) {
  const column = cn("flex max-h-[calc(100dvh-32px)] flex-col overflow-y-auto", heights[height], className)
  const content = <>
    {beforeTitle}
    <DialogTitle title={title} onClose={onClose} disabled={disabled} tools={tools}>{description}</DialogTitle>
    {children}
  </>
  return form
    ? <form {...form} className={column}>{content}</form>
    : <div ref={ref} aria-busy={disabled} className={column} data-whui-area={area} onKeyDown={onKeyDown}>{content}</div>
}

/** 추가 확인은 양식 밖에서 열어 제출이 겹치지 않게 한다. */
export function WorkDialog({ size, outside, overlay, side, ...props }: ContentProps & {
  size: DialogSize
  outside?: boolean
  overlay?: ReactNode
  /** 제목과 버튼 줄 옆까지 이어지는 참고 정보. */
  side?: ReactNode
}) {
  return <DialogFrame label={props.title} size={size} outside={outside} onClose={props.disabled ? undefined : props.onClose}>
    {side ? <TaskColumns layout="split">
      {side}
      <DialogContent {...props} className="min-w-0 flex-1 max-sm:flex-auto max-sm:max-h-none" />
    </TaskColumns> : <DialogContent {...props} />}
    {overlay}
  </DialogFrame>
}

/** 양식이나 안내문이 길 때 제목과 버튼 줄은 남겨 놓는다. 표와 목록은 자체 스크롤을 쓴다. */
export function DialogBody({ sections, children }: { sections?: boolean; children: ReactNode }) {
  return <div className={cn("flex min-h-0 flex-auto flex-col overflow-y-auto overscroll-contain px-window pb-window [&>*]:shrink-0", sections ? "gap-section" : "gap-group")}>
    {children}
  </div>
}
