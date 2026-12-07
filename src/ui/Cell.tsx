import { Fragment, type ReactNode } from "react"
import { ExternalLink } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { ErpColumn, ErpGrid, ErpRow } from "@/bridge/erp-grid"
import { cleanText, parseTemplate, textOf, toneOf, type TEl, type TNode, type Tone } from "@/bridge/template"

type ToneKey = NonNullable<Tone>

const toneText: Record<ToneKey, string> = {
  success: "text-success-fg",
  danger: "text-danger-fg",
  warning: "text-warning-fg",
  info: "text-info-fg",
  violet: "text-violet-fg",
  muted: "text-muted-foreground",
}

const toneBadge: Record<ToneKey, string> = {
  success: "border-success-line bg-success-bg text-success-fg",
  danger: "border-danger-line bg-danger-bg text-danger-fg",
  warning: "border-warning-line bg-warning-bg text-warning-fg",
  info: "border-info-line bg-info-bg text-info-fg",
  violet: "border-violet-line bg-violet-bg text-violet-fg",
  muted: "border-neutral-line bg-neutral-bg text-neutral-fg",
}

const toneDot: Record<ToneKey, string> = {
  success: "bg-success",
  danger: "bg-danger",
  warning: "bg-warning",
  info: "bg-info",
  violet: "bg-violet",
  muted: "bg-neutral",
}

const toneButton: Record<ToneKey, string> = {
  success: "border-success-line bg-success-bg text-success-fg hover:bg-success-bg-hover",
  danger: "border-danger-line bg-danger-bg text-danger-fg hover:bg-danger-bg-hover",
  warning: "border-warning-line bg-warning-bg text-warning-fg hover:bg-warning-bg-hover",
  info: "border-info-line bg-info-bg text-info-fg hover:bg-info-bg-hover",
  violet: "border-violet-line bg-violet-bg text-violet-fg hover:bg-violet-bg-hover",
  muted: "",
}

interface Ctx {
  grid: ErpGrid
  row: ErpRow
}

/** ng-class 값(객체·문자열·배열)에서 켜진 클래스 이름만 뽑는다. */
function activeClasses(v: unknown): string[] {
  if (!v) return []
  if (typeof v === "string") return v.split(/\s+/).filter(Boolean)
  if (Array.isArray(v)) return v.flatMap(activeClasses)
  if (typeof v === "object") return Object.entries(v as Record<string, unknown>).filter(([, on]) => on).map(([k]) => k)
  return []
}

function interpolate(s: string, { grid, row }: Ctx): string {
  return s.replace(/\{\{(.+?)\}\}/g, (_, expr: string) => {
    const v = grid.evaluate(expr, row)
    return v == null ? "" : String(v)
  })
}

function safeSrc(src: string): boolean {
  return !!src && !/[{}]/.test(src) && /^(https:\/\/|\/|assets\/)/.test(src)
}

function renderNodes(nodes: TNode[], ctx: Ctx, prefix: string): ReactNode[] {
  return nodes.map((n, i) => {
    const key = `${prefix}${i}`
    if (n.t === "text") return cleanText(n.v)
    return renderEl(n, ctx, key)
  })
}

function renderEl(n: TEl, ctx: Ctx, key: string): ReactNode {
  const { grid, row } = ctx
  const classes = n.attrs["ng-class"] ? n.classes.concat(activeClasses(grid.evaluate(n.attrs["ng-class"], row))) : n.classes
  const tone = toneOf(classes)
  const children: ReactNode[] =
    n.attrs["ng-bind"] !== undefined
      ? [cleanText(String(grid.evaluate(n.attrs["ng-bind"], row) ?? ""))]
      : renderNodes(n.children, ctx, `${key}.`)
  const title = n.attrs["uib-tooltip"] ? interpolate(n.attrs["uib-tooltip"], ctx) : n.attrs.title

  let el: ReactNode
  const click = n.attrs["ng-click"]

  if (n.tag === "img") {
    const src = interpolate(n.attrs.src ?? "", ctx)
    if (!safeSrc(src)) return null
    el = <img key={key} src={src} alt="" className="mr-1 inline-block h-4 w-auto max-w-10 object-contain align-[-3px]" />
  } else if (click) {
    const disabled = n.attrs["ng-disabled"] ? !!grid.evaluate(n.attrs["ng-disabled"], row) : false
    const onClick = (e: React.MouseEvent) => {
      e.stopPropagation()
      grid.run(click, row, e.nativeEvent)
    }
    const hasText = textOf(n.children).trim() !== "" || n.attrs["ng-bind"] !== undefined
    if (!hasText) {
      el = (
        <Button key={key} variant="ghost" size="icon-xs" className="size-5 text-muted-foreground" disabled={disabled} onClick={onClick} title={title ?? "열기"}>
          <ExternalLink />
        </Button>
      )
    } else if (n.tag === "a") {
      el = (
        <button key={key} type="button" className="cursor-pointer text-info-fg hover:underline disabled:opacity-50" disabled={disabled} onClick={onClick}>
          {children}
        </button>
      )
    } else {
      el = (
        <Button key={key} variant="outline" size="xs" className={cn("h-6 px-2 text-label shadow-none", tone && toneButton[tone])} disabled={disabled} onClick={onClick}>
          {children}
        </Button>
      )
    }
  } else if (n.tag === "i") {
    // ERP 아이콘 폰트는 Shadow DOM 안에서 쓰지 않는다. 상태 점만 다시 그린다.
    if (!classes.some((c) => c.includes("dot"))) return null
    el = <span key={key} className={cn("inline-block size-2 rounded-full align-middle", toneDot[tone ?? "muted"])} />
  } else if (classes.includes("label") || classes.includes("badge")) {
    el = (
      <Badge key={key} variant="outline" className={cn("h-5 rounded px-1.5 text-caption font-medium", tone && toneBadge[tone])}>
        {children}
      </Badge>
    )
  } else {
    el = tone ? (
      <span key={key} className={toneText[tone]}>
        {children}
      </span>
    ) : (
      <Fragment key={key}>{children}</Fragment>
    )
  }

  return title ? (
    <span key={key} title={title}>
      {el}
    </span>
  ) : (
    el
  )
}

export function CellContent({ grid, row, col }: { grid: ErpGrid; row: ErpRow; col: ErpColumn }) {
  const tpl = grid.cellTemplate(row, col.key)
  if (tpl === null) return <>{cleanText(grid.plainValue(row, col))}</>
  return <>{renderNodes(parseTemplate(tpl), { grid, row }, "")}</>
}
