import {PhoneLink} from "./ContactActions"
import { FallbackPhone } from "./FallbackPhone"
import { fallbackPhone } from "@/lib/orderer-phone"
import { CellLink } from "@/components/ui/cell-button"
import { Fragment, useEffect, useState, type ReactNode } from "react"
import { appliedContent, contentParts } from "@/bridge/product-content"
import { ExternalLink } from "@/components/icons"

import { StatusBadge } from "./StatusBadge"
import { orderTone, orderStatusValue } from "@/bridge/order-status"
import { serviceStatus } from "@/bridge/service-status"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Hint } from "@/ui/Hint"
import type { ErpColumn, ErpGrid, ErpRow } from "@/bridge/erp-grid"
import { cleanText, labelOf, parseTemplate, textOf, toneOf, type TEl, type TNode } from "@/bridge/template"
import type { Tone } from "@/lib/display"
import { saleStatus } from "@/bridge/sale-status"
import { nickOf, parseNick } from "@/lib/corp"
import { CorpChip } from "@/ui/CorpChip"

import { toneBadge, toneDot, toneText, type ToneKey } from "@/ui/tone"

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
  /** 쇼핑몰 칸: 법인 칩을 맨 앞에 따로 두므로 글자 속 「#법인」은 뺀다. */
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

/**
 * 상태 배지의 색.
 * - 상품 화면의 판매 상태: ERP 색 클래스 대신 실무 의미로 정한 색조(bridge/sale-status.ts).
 * - 문의·작업·SKU 상태: 열마다 정한 색(bridge/service-status.ts).
 * - 주문상태: 어느 화면에서든 같은 상태는 같은 색(bridge/order-status.ts).
 */
function statusTone({ grid, col }: Ctx, text: string, tone: Tone): Tone {
  const t = text.replace(/\s+/g, "")
  if (!grid.isOrderList) {
    const sale = saleStatus(t)
    if (sale) return sale.tone
  }
  return col === "ord_status" ? orderTone(t) : serviceStatus(col, t)?.tone ?? tone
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

export function safeSrc(src: string): boolean {
  return !!src && !/[{}]/.test(src) && /^(https:\/\/|\/|assets\/)/.test(src)
}

export function highlight(text: string, match?: RegExp) {
  if (!match || !match.test(text)) return text
  return text.split(match).map((part, i) => i % 2 ? <strong key={i} className="font-semibold">{part}</strong> : part)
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
        <Button key={key} variant="ghost" size="icon-inline" className="text-muted-foreground" disabled={disabled} onClick={onClick} title={title ?? "열기"}>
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
    const label = n.attrs["ng-bind"] !== undefined ? cleanText(String(grid.evaluate(n.attrs["ng-bind"], row) ?? "")) : interpolate(textOf(n.children), ctx)
    const t = statusTone(ctx, label, tone)
    el = (
      <StatusBadge key={key} tone={t}>
        {children}
      </StatusBadge>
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

// Hint가 열린 동안만 조회한다. 목록 렌더링 시에는 템플릿 본문을 요청하지 않는다.
function ContentHint({grid,item}:{grid:ErpGrid;item:ReturnType<typeof appliedContent>[number]}) {
  const [parts,setParts] = useState<ReturnType<typeof contentParts> | null>()
  useEffect(()=>{
    let active = true
    grid.productContentDetail(item.no).then(data=>{
      if (active) setParts(contentParts(data))
    }).catch(()=>{if (active) setParts(null)})
    return ()=>{active=false}
  },[grid,item.no])
  return <div className="space-y-1 p-1">
    <div className="text-caption text-muted-foreground">{item.label === "상세" ? "상세설명" : item.label} 템플릿</div>
    <strong className="block break-all">{item.name}</strong>
    {parts ? <div className="flex gap-3">
      {(["header","footer"] as const).map(key=><span key={key} className="inline-flex items-center gap-1">
        <span className={cn("size-2 rounded-full",parts[key] ? toneDot.success : "bg-border")}/>
        {key === "header" ? "머리말" : "꼬리말"} {parts[key] ? "있음" : "없음"}
      </span>)}
    </div> : <span className="text-caption text-muted-foreground">{parts === null ? "구성 확인 불가" : "구성 확인 중…"}</span>}
  </div>
}

export function CellContent({ grid, row, col, match, badgeImgOn }: { match?: RegExp; grid: ErpGrid; row: ErpRow; col: ErpColumn; badgeImgOn: boolean }) {
  const tpl = grid.cellTemplate(row, col.key)
  if (col.key === "order_tel") {
    const mobile = fallbackPhone(row.entity.order_tel, row.entity.order_htel)
    if (mobile) return <FallbackPhone value={mobile}>{highlight(mobile,match)}</FallbackPhone>
  }
  if (/^(order|to)_(htel|tel)$/.test(col.key)) {
    const value=cleanText(grid.plainValue(row,col)).trim()
    if(value && !tpl) return <PhoneLink value={value}>{highlight(value,match)}</PhoneLink>
    if(tpl) {
      const text=cleanText(grid.interpolate(textOf(parseTemplate(tpl)),row)).trim()
      if(text && /^[+() 0-9-]+$/.test(text)) return <PhoneLink value={text}>{highlight(text,match)}</PhoneLink>
    }
  }
  // 입/출고 내역은 대부분이 0이라, 움직인 수량이 눈에 띄게 0을 흐리게 둔다.
  if (/^(in|out|notsale_type)_cnt$/.test(col.key) && String(row.entity[col.key]) === "0")
    return <span className="text-subtle-foreground">0</span>
  if (col.key === "ord_status" && !tpl && row.entity.ord_status)
    return <StatusBadge {...orderStatusValue(String(row.entity.ord_status))} />
  if (!grid.isOrderList && /^(state_name|stock_status|set_status)$/.test(col.key)) {
    // 플토는 이 상태들을 글자로만 그린다. 아는 상태면 다른 상태처럼 점을 붙인다.
    const text = cleanText(tpl === null ? grid.plainValue(row, col) : grid.interpolate(textOf(parseTemplate(tpl)), row)).trim()
    const status = serviceStatus(col.key, text)
    if (status) return <StatusBadge tone={status.tone}>{highlight(text, match)}</StatusBadge>
  }
  if (col.key === "addcontent_name") {
    if (row.entity.shop_cd === "Z000") return null
    const items = appliedContent(row.entity)
    if (!items.length) return <span className="text-caption text-muted-foreground">미지정</span>
    return <span className="flex items-center gap-2">
      {items.map(item=>{
        const expr = Number.isSafeInteger(item.no) && item.no > 0 ? `grid.appScope.addcontentRule(${item.no})` : ""
        const link = expr && tpl?.includes(`ng-click="${expr}"`)
        const name = highlight(item.name,match)
        return <span key={item.label + item.no} className="flex min-w-0 flex-1 items-center gap-1">
          <Hint label={<ContentHint grid={grid} item={item}/>} className={cn("w-auto px-1 text-caption font-medium",item.label === "상품명" ? toneBadge.violet : toneBadge.info)}>
            {item.label}
          </Hint>
          {link ? <CellLink title={item.name} className="min-w-0 shrink truncate" onClick={e=>{
            e.stopPropagation()
            grid.run(expr,row,e.nativeEvent)
          }}>{name}</CellLink> : <span className="truncate" title={item.name}>{name}</span>}
        </span>
      })}
    </span>
  }
  if (col.key === "sale_etime" && (!tpl?.trim() || tpl.trim() === "-")) {
    return <>{highlight(cleanText(grid.plainValue(row, col)).trim() || "-", match)}</>
  }
  if (col.key === "shop_name" || (col.key === "shop_cd" && grid.productQuery && row.entity.shop_cd !== "Z000")) {
    // 쇼핑몰 칸: 계정 별칭이 「#법인 …」이면 「[법인] 쇼핑몰 별칭」으로 보인다. ERP 글자에 별칭이 없으면 뒤에 붙인다.
    const { corp, alias } = parseNick(nickOf(row.entity))
    if (corp) {
      const nodes = tpl === null ? null : parseTemplate(tpl)
      const text = nodes ? grid.interpolate(textOf(nodes), row) : grid.plainValue(row, col)
      if (nodes && text.includes(`#${corp}`)) return <><CorpChip corp={corp} className="mr-2" />{renderNodes(nodes, { grid, row, col: col.key, match, badgeImgOn, corp }, "")}</>
      return (
        <>
          <CorpChip corp={corp} className="mr-2" />
          {nodes ? renderNodes(nodes, { grid, row, col: col.key, match, badgeImgOn }, "") : highlight(cleanText(text), match)} {alias}
        </>
      )
    }
  }
  const body = tpl === null ? highlight(cleanText(grid.plainValue(row, col)), match) : renderNodes(parseTemplate(tpl), { grid, row, col: col.key, match, badgeImgOn }, "")
  return <>{body}</>
}
