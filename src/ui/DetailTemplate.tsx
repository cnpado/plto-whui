/*
 * 이미지 드로어의 머리말·꼬리말. 「본문」에서는 본문 위아래의 잠긴 칸으로, 「템플릿」에서는 고르고 미리 보는 목록으로 보인다.
 * 템플릿 내용은 다른 상품과 함께 쓰므로 여기서 고치지 않고 플토의 템플릿 편집 창을 연다.
 */
import { useMemo, useState, type ReactNode } from "react"
import { ArrowLeft, ChevronRight, Loader2, Lock, Pencil, RefreshCw, Unlink, X } from "@/components/icons"

import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { Input } from "@/components/ui/input"
import { ListButton } from "@/components/ui/list-button"
import { findTemplates, templatePart, templateParts, type DetailTemplate, type TemplateSource, type TemplateView } from "@/lib/detail-template"
import { DialogFrame } from "./DialogFrame"

const WIDTH = 860
type Slot = "header" | "footer"
const SLOT = { header: "머리말", footer: "꼬리말" }

/** 스크립트를 막은 틀에 상세설명 HTML을 그린다. 폭 860px로 그린 뒤 자리에 맞게 줄인다. */
function HtmlFrame({ html, title, width = WIDTH }: { html: string; title: string; width?: number }) {
  const [height, setHeight] = useState(0)
  const scale = width / WIDTH
  return <div className="overflow-hidden bg-card" style={{ width, height: height * scale }}>
    {/* allow-same-origin은 높이를 재는 데만 쓴다. allow-scripts가 없어 안의 스크립트는 실행되지 않는다. */}
    <iframe title={title} tabIndex={-1} sandbox="allow-same-origin" className="pointer-events-none block border-0"
      style={{ width: WIDTH, height, transform: `scale(${scale})`, transformOrigin: "0 0" }}
      srcDoc={`<!doctype html><style>body{margin:0;display:flow-root;font:14px/24px sans-serif;color:#18181b}img{max-width:100%}</style>${html}`}
      onLoad={(e) => setHeight(e.currentTarget.contentDocument?.body.offsetHeight ?? 0)} />
  </div>
}

/** 본문 이미지 목록의 위(머리말)와 아래(꼬리말)에 놓는 잠긴 칸. */
export function TemplateSlot({ slot, view, onOpen }: { slot: Slot; view: TemplateView; onOpen: () => void }) {
  const template = view.list.find((t) => t.no === view.chosen)
  if (view.chosen === null) return slot === "footer" ? null : <div className="shrink-0 px-2 pt-2">
    <ListButton className="w-full px-1 py-1" onClick={onOpen}>
      <span className="min-w-0 flex-1 text-muted-foreground">머리말·꼬리말 없음</span><span className="font-medium">고르기</span><ChevronRight className="text-muted-foreground" />
    </ListButton>
  </div>
  const part = template && templatePart(template[slot])
  const note = template ? part ? template.name : "이 템플릿에 없음"
    : view.status === "loading" ? "불러오는 중" : view.status === "error" ? "불러오지 못함" : "삭제된 템플릿"
  return <div className={slot === "header" ? "shrink-0 border-b border-table-line p-2" : "shrink-0 border-t border-table-line p-2"}>
    <ListButton className="w-full gap-2 px-1 py-1" aria-label={`${SLOT[slot]} ${note}`} title={`${note}\n누르면 템플릿을 보고 바꿀 수 있습니다.`} onClick={onOpen}>
      <Thumb part={part ?? null} />
      <span className="grid min-w-0 flex-1"><span className="font-medium">{SLOT[slot]}</span><span className="truncate text-label text-muted-foreground">{note}</span></span>
      <Lock className="size-3 text-muted-foreground" />
    </ListButton>
  </div>
}

function Thumb({ part }: { part: ReturnType<typeof templatePart> }) {
  if (part?.image) return <img src={part.image} alt="" loading="lazy" draggable={false} className="size-10 shrink-0 rounded-sm bg-muted object-cover object-top" />
  return <span aria-hidden className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-sm bg-muted text-label text-muted-foreground">{part ? "글" : "–"}</span>
}

function Parts({ template }: { template: DetailTemplate }) {
  return <>{(["header", "footer"] as const).map((slot) => templatePart(template[slot]) && <section key={slot} aria-label={SLOT[slot]}>
    <h3 className="pb-1 text-label font-medium text-muted-foreground">{SLOT[slot]}</h3>
    <div className="max-h-60 overflow-y-auto rounded-sm"><HtmlFrame html={template[slot]} title={`${template.name} ${SLOT[slot]}`} width={232} /></div>
  </section>)}</>
}
const about = (t: DetailTemplate) => `${t.type} · ${templateParts(t)}`
const count = (t: DetailTemplate) => t.applied ? `상품 ${t.applied.toLocaleString()}개가 함께 씁니다.` : "아직 쓰는 상품이 없습니다."

export function TemplatePanel({ source, view, locked, onChoose, onPreview, onEdit }: {
  source: TemplateSource
  view: TemplateView
  locked: boolean
  onChoose: (template: DetailTemplate | null) => void
  /** 본문과 이어서 크게 본다. */
  onPreview: (template: DetailTemplate) => void
  onEdit: (no: number) => void
}) {
  const [query, setQuery] = useState("")
  const [picked, setPicked] = useState<number | null>(null)
  const current = view.list.find((t) => t.no === view.chosen)
  const candidate = view.list.find((t) => t.no === picked)
  const rows = useMemo(() => findTemplates(view.list, query).filter((t) => t.no !== view.chosen), [view, query])

  if (view.status === "loading") return <Middle><p role="status" className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 motion-safe:animate-spin" />불러오는 중입니다.</p></Middle>
  if (view.status === "error") return <Middle>
    <p role="alert" className="break-keep">{view.message || "템플릿을 불러오지 못했습니다."}</p>
    <Button variant="outline" size="sm" onClick={source.reload}><RefreshCw />다시 불러오기</Button>
  </Middle>

  if (candidate) return <>
    <div className="flex shrink-0 items-center gap-1 p-2 pb-0">
      <Button autoFocus variant="ghost" size="icon-xs" aria-label="템플릿 목록으로" title="목록으로" onClick={() => setPicked(null)}><ArrowLeft /></Button>
      <h3 className="min-w-0 flex-1 truncate font-medium" title={candidate.name}>{candidate.name}</h3>
    </div>
    <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto p-3">
      <p className="text-label text-muted-foreground">{about(candidate)}<br />{count(candidate)}</p>
      <Parts template={candidate} />
    </div>
    <div className="flex shrink-0 gap-2 border-t border-table-line p-3">
      <Button variant="outline" size="sm" className="flex-1" onClick={() => onPreview(candidate)}>이어서 보기</Button>
      <Button size="sm" className="flex-1" disabled={locked} onClick={() => { onChoose(candidate); setPicked(null) }}>{view.chosen === null ? "적용" : "바꾸기"}</Button>
    </div>
  </>

  return <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto p-3">
    {view.chosen !== null && <section aria-label="쓰는 템플릿" className="grid gap-2">
      {current ? <>
        <div><h3 className="break-all font-medium">{current.name}</h3><p className="text-label text-muted-foreground">{about(current)}<br />{count(current)}</p></div>
        <Parts template={current} />
        <Button variant="outline" size="sm" onClick={() => onPreview(current)}>본문과 이어서 보기</Button>
      </> : <p role="alert" className="break-keep text-destructive">삭제된 템플릿이 연결되어 있습니다. 다른 템플릿을 고르거나 해제하세요.</p>}
      {!locked && <div className="flex gap-2">
        {current && <Button variant="outline" size="sm" className="flex-1" title="고친 내용은 이 템플릿을 쓰는 다른 상품에도 적용할 수 있습니다." onClick={() => onEdit(current.no)}><Pencil />템플릿 수정</Button>}
        <Button variant="outline" size="sm" className="flex-1" onClick={() => onChoose(null)}><Unlink />해제</Button>
      </div>}
    </section>}
    <section aria-label="템플릿 고르기" className="grid gap-2">
      <Input type="search" className="w-full" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="템플릿 찾기" aria-label="템플릿 찾기" autoComplete="off" spellCheck={false} />
      {locked && <p className="text-muted-foreground">읽기 전용이라 바꿀 수 없습니다.</p>}
      {rows.length > 0 ? <ul className="-mx-1">{rows.map((t) => <li key={t.no}>
        <ListButton className="w-full gap-2 px-1 py-1" title={t.name} onClick={() => setPicked(t.no)}>
          <Thumb part={templatePart(t.header) ?? templatePart(t.footer)} />
          <span className="grid min-w-0 flex-1"><span className="truncate font-medium">{t.name}</span><span className="truncate text-label text-muted-foreground tabular-nums">{templateParts(t)} · 상품 {t.applied.toLocaleString()}개</span></span>
          <ChevronRight className="text-muted-foreground" />
        </ListButton>
      </li>)}</ul>
        : <EmptyMessage>{query.trim() ? "맞는 템플릿이 없습니다." : current ? "다른 템플릿이 없습니다." : "플토에 등록한 상세설명 템플릿이 없습니다."}</EmptyMessage>}
    </section>
  </div>
}
function Middle({ children }: { children: ReactNode }) {
  return <div className="grid min-h-0 flex-1 place-content-center justify-items-center gap-3 p-4 text-center">{children}</div>
}

/** 머리말, 본문, 꼬리말을 쇼핑몰에 나가는 순서로 이어 본다. */
export function DetailPreview({ template, body, onClose }: { template: DetailTemplate; body: string; onClose: () => void }) {
  const parts = [["머리말", template.header], ["본문", body], ["꼬리말", template.footer]] as const
  return <DialogFrame label="상세설명 이어서 보기" className="w-[984px]" outside onClose={onClose}>
    <div className="flex h-[calc(100vh-64px)] flex-col">
      <header className="flex shrink-0 items-center gap-3 py-3 pr-3 pl-5">
        <div className="min-w-0 flex-1"><h2 className="text-title font-semibold">상세설명 이어서 보기</h2><p className="truncate text-muted-foreground">{template.name} · 쇼핑몰에서는 글꼴과 폭이 다를 수 있습니다.</p></div>
        <Button variant="ghost" size="icon-sm" aria-label="닫기" onClick={onClose}><X /></Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto bg-muted px-5 py-4">
        {parts.map(([label, html]) => <section key={label} aria-label={label} className="flex gap-3">
          <h3 className="w-12 shrink-0 pt-1 text-right text-label font-medium text-muted-foreground">{label}</h3>
          {label === "본문" || templatePart(html) ? <HtmlFrame html={html} title={label} /> : <p className="w-[860px] py-1 text-label text-muted-foreground">없음</p>}
        </section>)}
      </div>
    </div>
  </DialogFrame>
}
