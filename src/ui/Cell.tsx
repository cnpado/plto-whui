import { CellLink } from "@/components/ui/cell-button"
import { Fragment, type ReactNode } from "react"
import { ExternalLink } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useTableSettings } from "@/lib/table-settings"
import { Hint } from "@/ui/Hint"
import type { ErpColumn, ErpGrid, ErpRow } from "@/bridge/erp-grid"
import { cleanText, labelOf, parseTemplate, textOf, toneOf, type TEl, type TNode, type Tone } from "@/bridge/template"
import { nickOf, parseNick } from "@/lib/corp"
import { CorpChip } from "@/ui/CorpChip"

type ToneKey = NonNullable<Tone>

const toneText: Record<ToneKey, string> = {
  success: "text-success-fg",
  danger: "text-danger-fg",
  warning: "text-warning-fg",
  info: "text-info-fg",
  violet: "text-violet-fg",
  muted: "text-muted-foreground",
}

/** 배지는 면으로만 구분한다(테두리 없음). 누르는 셀 버튼(toneButton)은 선을 둔다. */
const toneBadge: Record<ToneKey, string> = {
  success: "bg-success-fill text-success-fg",
  danger: "bg-danger-fill text-danger-fg",
  warning: "bg-warning-fill text-warning-fg",
  info: "bg-info-fill text-info-fg",
  violet: "bg-violet-fill text-violet-fg",
  muted: "bg-neutral-fill text-neutral-fg",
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
  // ERP의 btn-primary·a-btn-blue는 정보 배지와 달리 공통 보조 버튼을 쓴다.
  info: "",
  violet: "border-violet-line bg-violet-bg text-violet-fg hover:bg-violet-bg-hover",
  muted: "",
}

interface Ctx {
  grid: ErpGrid
  row: ErpRow
  col: string
  match?: RegExp
  badgeImgOn: boolean
  /** 쇼핑몰 칸: 글자 속 「#법인」을 법인 칩으로 바꾼다. */
  corp?: string
}

/** 글자가 이 점 하나뿐이면 ERP가 색 글자로 그린 상태 점이다(예: 출고가능여부). */
const DOT_GLYPH = /^[●•⬤]$/

/** 상태 점의 뜻. 열마다 ERP가 쓰는 값(상세검색 선택 상자의 이름)을 따른다. */
function dotMeaning({ row, col }: Ctx, tone: Tone): string | undefined {
  if (col === "ship_unable_reason") {
    if (tone === "success") return "출고 가능"
    const why = String(row.entity.ship_unable_reason ?? "").trim()
    return why ? `출고 불가능\n${why}` : "출고 불가능"
  }
  return undefined
}

function OrderStatus({ text, tone, children }: { text: string; tone?: Tone; children: ReactNode }) {
  const status = text.replace(/\s+/g, "")
  const color = /보류|지연/.test(status) ? "danger" : status === "신규주문" ? "info"
    : status === "출고대기" ? "warning" : status === "배송중" ? "success"
    : status === "배송완료" ? "muted" : tone ?? "muted"
  return <span className={cn("inline-flex items-center gap-1.5 align-middle text-label font-medium",
    color === "danger" && "text-danger-fg", color === "muted" && "text-muted-foreground")}>
    <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", toneDot[color])} />
    {children}
  </span>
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
  return grid.interpolate(s, row)
}

function safeSrc(src: string): boolean {
  return !!src && !/[{}]/.test(src) && /^(https:\/\/|\/|assets\/)/.test(src)
}

export function highlight(text: string, match?: RegExp) {
  if (!match || !match.test(text)) return text
  return text.split(match).map((part, i) => i % 2 ? <strong key={i} className="font-bold">{part}</strong> : part)
}

function renderNodes(nodes: TNode[], ctx: Ctx, prefix: string): ReactNode[] {
  return nodes.map((n, i) => {
    const key = `${prefix}${i}`
    // 글자 안의 {{ 식 }}도 값으로 바꾼다(ng-bind 대신 글자에 식을 쓴 템플릿).
    if (n.t === "text") {
      const t = cleanText(interpolate(n.v, ctx))
      const tag = ctx.corp ? `#${ctx.corp}` : ""
      const at = tag ? t.indexOf(tag) : -1
      if (at < 0) return <Fragment key={key}>{highlight(t, ctx.match)}</Fragment>
      return (
        <Fragment key={key}>
          {t.slice(0, at)}
          <CorpChip corp={ctx.corp!} className="mr-1" />
          {t.slice(at + tag.length).trimStart()}
        </Fragment>
      )
    }
    return renderEl(n, ctx, key)
  })
}

function renderEl(n: TEl, ctx: Ctx, key: string): ReactNode {
  const { grid, row } = ctx
  if (grid.isOrderList && ctx.col === "widget" && n.tag === "button" && n.attrs["ng-click"] && labelOf(n.children) === "상세") return null
  const classes = n.attrs["ng-class"] ? n.classes.concat(activeClasses(grid.evaluate(n.attrs["ng-class"], row))) : n.classes
  const tone = toneOf(classes)
  const children: ReactNode[] =
    n.attrs["ng-bind"] !== undefined
      ? [highlight(cleanText(String(grid.evaluate(n.attrs["ng-bind"], row) ?? "")), ctx.match)]
      : renderNodes(n.children, ctx, `${key}.`)
  const title = n.attrs["uib-tooltip"] ? interpolate(n.attrs["uib-tooltip"], ctx) : n.attrs.title

  let el: ReactNode
  const click = n.attrs["ng-click"]

  if (n.tag === "img") {
    const src = interpolate(n.attrs.src ?? "", ctx)
    if (!safeSrc(src)) return null
    // 쇼핑몰 상품명 앞의 그림 배송 배지(슈팅배송·오늘출발…)는 표 설정에서 끌 수 있다. 쇼핑몰 로고는 그대로 둔다.
    if (!ctx.badgeImgOn && ctx.col === "shop_sale_name") return null
    el = <img key={key} src={src} alt="" className="mr-1 inline-block h-4 w-auto max-w-10 object-contain align-[-3px]" />
  } else if (click) {
    const disabled = n.attrs["ng-disabled"] ? !!grid.evaluate(n.attrs["ng-disabled"], row) : false
    const onClick = (e: React.MouseEvent) => {
      e.stopPropagation()
      grid.run(click, row, e.nativeEvent)
    }
    const hasText = textOf(n.children).trim() !== "" || n.attrs["ng-bind"] !== undefined
    if (!hasText) {
      // 값이 비어 있는 칸(예: 문의의 주문번호 없음)에는 링크 아이콘만 덩그러니 두지 않는다.
      if (isBlank(String(row.entity[ctx.col] ?? ""))) return null
      el = (
        <Button key={key} variant="ghost" size="icon-xs" className="size-5 text-muted-foreground" disabled={disabled} onClick={onClick} title={title ?? "열기"}>
          <ExternalLink />
        </Button>
      )
    } else if (n.tag === "a") {
      el = (
        // 링크 글자는 표의 다른 글자와 같은 색으로 두고 점선 밑줄로만 누를 수 있음을 보인다(행마다 파란 글/검은 글이 섞이지 않게).
        <CellLink
          key={key}
          disabled={disabled}
          onClick={onClick}
        >
          {children}
        </CellLink>
      )
    } else {
      el = (
        <Button key={key} variant="outline" size="xs" className={cn(tone && toneButton[tone])} disabled={disabled} onClick={onClick}>
          {children}
        </Button>
      )
    }
  } else if (DOT_GLYPH.test(textOf(n.children).trim()) && n.children.every((c) => c.t === "text")) {
    const meaning = title ?? dotMeaning(ctx, tone)
    const dot = <span className={cn("inline-block size-2 rounded-full", toneDot[tone ?? "muted"])} />
    return meaning ? (
      <Hint key={key} label={meaning}>
        {dot}
      </Hint>
    ) : (
      <span key={key} className="inline-grid size-5 place-items-center align-middle">
        {dot}
      </span>
    )
  } else if (n.tag === "i") {
    // ERP 아이콘 폰트는 Shadow DOM 안에서 쓰지 않는다. 상태 점만 다시 그린다.
    if (!classes.some((c) => c.includes("dot"))) return null
    el = <span key={key} className={cn("inline-block size-2 rounded-full align-middle", toneDot[tone ?? "muted"])} />
  } else if (classes.includes("label") || classes.includes("badge")) {
    const text = interpolate(textOf(n.children), ctx)
    el = ctx.col === "ord_status" ? <OrderStatus key={key} text={text} tone={tone}>{children}</OrderStatus> : (
      <Badge key={key} variant="secondary" className={cn("h-5 rounded px-1.5 text-caption font-medium", toneBadge[tone ?? "muted"])}>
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

function isBlank(v: string): boolean {
  const s = cleanText(v).trim()
  return s === "" || s === "-"
}

export function CellContent({ grid, row, col, match }: { match?: RegExp; grid: ErpGrid; row: ErpRow; col: ErpColumn }) {
  const { badgeImgOn } = useTableSettings()
  const tpl = grid.cellTemplate(row, col.key)
  if (col.key === "ord_status" && !tpl?.trim()) {
    const text = cleanText(grid.plainValue(row, col))
    return text ? <OrderStatus text={text}>{highlight(text, match)}</OrderStatus> : null
  }
  if (col.key === "sale_etime" && (!tpl?.trim() || tpl.trim() === "-")) {
    return <>{highlight(cleanText(grid.plainValue(row, col)).trim() || "-", match)}</>
  }
  if (col.key === "shop_name" || (col.key === "shop_cd" && grid.productQuery && row.entity.shop_cd !== "Z000")) {
    // 쇼핑몰 칸: 계정 별칭이 「#법인 …」이면 법인 칩을 보인다. ERP 글자에 별칭이 들어 있으면 그 자리에서 바꾸고, 없으면 뒤에 칩과 별칭을 붙인다.
    const { corp, alias } = parseNick(nickOf(row.entity))
    if (corp) {
      const nodes = tpl === null ? null : parseTemplate(tpl)
      const text = nodes ? grid.interpolate(textOf(nodes), row) : grid.plainValue(row, col)
      if (nodes && text.includes(`#${corp}`)) return <>{renderNodes(nodes, { grid, row, col: col.key, match, badgeImgOn, corp }, "")}</>
      return (
        <>
          {nodes ? renderNodes(nodes, { grid, row, col: col.key, match, badgeImgOn }, "") : highlight(cleanText(text), match)} <CorpChip corp={corp} className="mr-1" />
          {alias}
        </>
      )
    }
  }
  const body = tpl === null ? highlight(cleanText(grid.plainValue(row, col)), match) : renderNodes(parseTemplate(tpl), { grid, row, col: col.key, match, badgeImgOn }, "")
  return <>{body}</>
}
