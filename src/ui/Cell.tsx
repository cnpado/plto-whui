import { Fragment, type ReactNode } from "react"
import { ExternalLink } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { ErpColumn, ErpGrid, ErpRow } from "@/bridge/erp-grid"
import { cleanText, parseTemplate, textOf, toneOf, type TEl, type TNode, type Tone } from "@/bridge/template"

type ToneKey = NonNullable<Tone>

const toneText: Record<ToneKey, string> = {
  success: "text-emerald-700",
  danger: "text-red-600",
  warning: "text-amber-700",
  info: "text-blue-700",
  violet: "text-violet-700",
  muted: "text-neutral-500",
}

const toneBadge: Record<ToneKey, string> = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  danger: "border-red-200 bg-red-50 text-red-700",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  info: "border-blue-200 bg-blue-50 text-blue-700",
  violet: "border-violet-200 bg-violet-50 text-violet-700",
  muted: "border-neutral-200 bg-neutral-100 text-neutral-600",
}

const toneDot: Record<ToneKey, string> = {
  success: "bg-emerald-500",
  danger: "bg-red-500",
  warning: "bg-amber-500",
  info: "bg-blue-500",
  violet: "bg-violet-500",
  muted: "bg-neutral-300",
}

const toneButton: Record<ToneKey, string> = {
  success: "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100",
  danger: "border-red-300 bg-red-50 text-red-700 hover:bg-red-100",
  warning: "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100",
  info: "border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100",
  violet: "border-violet-300 bg-violet-50 text-violet-700 hover:bg-violet-100",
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
        <Button key={key} variant="ghost" size="icon-xs" className="size-5 text-neutral-500" disabled={disabled} onClick={onClick} title={title ?? "열기"}>
          <ExternalLink />
        </Button>
      )
    } else if (n.tag === "a") {
      el = (
        <button key={key} type="button" className="cursor-pointer text-blue-700 hover:underline disabled:opacity-50" disabled={disabled} onClick={onClick}>
          {children}
        </button>
      )
    } else {
      el = (
        <Button key={key} variant="outline" size="xs" className={cn("h-6 px-2 text-xs shadow-none", tone && toneButton[tone])} disabled={disabled} onClick={onClick}>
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
      <Badge key={key} variant="outline" className={cn("h-5 rounded px-1.5 text-[11px] font-medium", tone && toneBadge[tone])}>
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
