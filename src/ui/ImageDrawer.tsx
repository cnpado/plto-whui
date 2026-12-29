/*
 * 상세설명 편집기 오른쪽의 이미지 드로어(256px).
 * 넣기는 보관함에서 바로 꺼내 커서 자리에 넣고, 본문은 이미 들어 있는 이미지의 순서를 보며 정리한다.
 * 이름, 용도, 세트를 고치는 일은 이미지 보관함(ImageLibrary)에서 한다.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { Check, GripVertical, ImagePlus, Images, Layers, Loader2, RefreshCw, Replace, Trash2, Undo2 } from "@/components/icons"

import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { Input } from "@/components/ui/input"
import { ListButton } from "@/components/ui/list-button"
import { fileName, type BodyImage, type DetailBody } from "@/lib/detail-body"
import { IMAGE_TYPES, imageTag } from "@/lib/detail-image"
import type { DetailTemplate, TemplateSource } from "@/lib/detail-template"
import { drawerImages, visibleImages, type LibraryContext, type LibraryImage, type LibrarySource } from "@/lib/image-library"
import type { ImageUpload } from "@/lib/image-upload"
import { cn } from "@/lib/utils"
import { TemplatePanel, TemplateSlot } from "./DetailTemplate"
import { PanelTabs } from "./PanelHeader"

type Tab = "insert" | "body" | "template"
const noChange = () => () => {}

export function ImageDrawer({ source, upload, body, context, template = null, onLibrary, onPreview }: {
  source: LibrarySource
  /** 편집기 위의 줄과 같은 올리기. 저장소가 연결되지 않으면 null */
  upload: ImageUpload | null
  body: DetailBody
  context: LibraryContext
  /** 상품의 머리말·꼬리말 템플릿. 마스터 상품처럼 쓰지 않는 자리에서는 null */
  template?: TemplateSource | null
  /** 이미지 보관함 전체를 연다. */
  onLibrary: () => void
  /** 머리말·본문·꼬리말을 이어서 크게 본다. */
  onPreview?: (template: DetailTemplate) => void
}) {
  const library = useSyncExternalStore(source.subscribe, source.view)
  const { mode, images, undo } = useSyncExternalStore(body.subscribe, body.view)
  const templates = useSyncExternalStore(template?.subscribe ?? noChange, () => template?.view() ?? null)
  const [tab, setTab] = useState<Tab>("insert")
  /** 바꿀 본문 이미지. 있으면 다음에 누른 이미지가 이 자리에 들어간다. */
  const [swap, setSwap] = useState<string | null>(null)
  const [message, setMessage] = useState<{ text: string; failed?: boolean; undo?: () => void } | null>(null)
  const names = useMemo(() => new Map(library.images.map((i) => [i.url, i.name])), [library.images])
  const nameOf = (image: BodyImage) => names.get(image.url) ?? fileName(image.url)
  const target = images.find((i) => i.id === swap)

  const run = (text: string, act: () => void, back?: () => void) => {
    try { act(); setMessage({ text, undo: back }) } catch (err) {
      setMessage({ text: err instanceof Error && err.message ? err.message : "본문을 바꾸지 못했습니다. 다시 시도해 주세요.", failed: true })
    }
  }
  const insert = (picked: LibraryImage[], name: string) => {
    if (!picked.length) return
    if (target) {
      run(`${name} · 이 이미지로 바꿈`, () => body.replace(target.id, picked[0]))
      setSwap(null)
      setTab("body")
    } else run(picked.length > 1 ? `${name} · ${picked.length}장 넣음` : `${name} · 넣음`, () => body.insert(picked))
  }
  const choose = (next: DetailTemplate | null) => {
    const { chosen, saved } = templates!
    // 플토는 저장된 템플릿을 해제한 상품만 상태를 바꾼다.
    const text = next ? `${next.name} · 상품을 저장하면 적용됩니다.`
      : saved !== null ? "해제했습니다. 저장하면 판매중 상품은 수정대기가 되고, 쇼핑몰에는 전송해야 반영됩니다." : "해제했습니다."
    run(text, () => template!.choose(next?.no ?? null), () => run("되돌렸습니다.", () => template!.choose(chosen)))
  }
  const back = message?.undo ?? (undo ? () => run("되돌렸습니다.", body.undo) : null)
  const go = (next: Tab) => { setTab(next); setSwap(null) }

  return (
    <aside aria-label="상세설명 이미지" className="face-panel flex h-full w-64 flex-col overflow-hidden rounded-lg bg-background text-table text-foreground">
      <div className="flex h-9 shrink-0 border-b border-table-line px-2">
        <PanelTabs title="상세설명 이미지" variant="underline" value={tab} onChange={go}
          tabs={[{ id: "insert", label: "넣기" }, { id: "body", label: mode === "source" ? "본문" : `본문 ${images.length}` }, ...templates ? [{ id: "template" as const, label: "템플릿" }] : []]} />
      </div>
      {tab === "template" && templates ? <TemplatePanel source={template!} view={templates} locked={mode === "readonly"} onChoose={choose}
          onPreview={(t) => onPreview?.(t)} onEdit={template!.edit} />
        : tab === "insert" ? <Insert source={source} context={context} used={new Set(images.map((i) => i.url))} body={body} locked={mode === "readonly"} onInsert={insert} onLibrary={onLibrary}
            swap={target && <div className="flex shrink-0 items-center gap-2 px-3 pt-3">
              <img src={target.url} alt="" className="size-10 shrink-0 rounded-sm object-cover object-top" />
              <p className="min-w-0 flex-1"><span className="block truncate font-medium">{nameOf(target)}</span><span className="block text-label text-muted-foreground">바꿀 이미지를 누르세요.</span></p>
              <Button variant="outline" size="xs" onClick={() => go("body")}>취소</Button>
            </div>} />
        : <>
          {templates && <TemplateSlot slot="header" view={templates} onOpen={() => go("template")} />}
          <Body images={images} mode={mode} nameOf={nameOf} onShow={body.show} onInsert={() => go("insert")}
            onMove={(from, to) => run(`${nameOf(images[from])} · ${to + 1}번째로 옮김`, () => body.move(from, to))}
            onSwap={(id) => { setMessage(null); setSwap(id); setTab("insert") }}
            onRemove={(image) => run(`${nameOf(image)} · 뺌`, () => body.remove(image.id))} />
          {templates && <TemplateSlot slot="footer" view={templates} onOpen={() => go("template")} />}
        </>}
      {message && <div className="flex shrink-0 items-center gap-2 border-t border-table-line px-3 py-2">
        <p role={message.failed ? "alert" : "status"} className={cn("min-w-0 flex-1 break-keep", message.failed ? "text-destructive" : "text-muted-foreground")}>{message.text}</p>
        {back && !message.failed && <Button variant="outline" size="xs" onClick={back}><Undo2 />되돌리기</Button>}
      </div>}
      <footer className="flex shrink-0 gap-2 border-t border-table-line p-3">
        {upload && <Upload upload={upload} disabled={mode === "readonly"} />}
        <Button variant="outline" size="sm" className="flex-1" onClick={onLibrary}><Images />전체 보기</Button>
      </footer>
    </aside>
  )
}

function Upload({ upload, disabled }: { upload: ImageUpload; disabled: boolean }) {
  const { busy } = useSyncExternalStore(upload.subscribe, upload.view)
  const input = useRef<HTMLInputElement>(null)
  return <>
    <Button variant="outline" size="sm" className="flex-1" disabled={busy || disabled} aria-busy={busy || undefined} title="올린 이미지를 커서 자리에 넣고 보관함에도 남깁니다." onClick={() => input.current?.click()}>
      {busy ? <Loader2 className="motion-safe:animate-spin" /> : <ImagePlus />}새로 올리기
    </Button>
    <input ref={input} type="file" hidden multiple accept={IMAGE_TYPES.join()} aria-label="상세설명에 넣을 이미지" onChange={(e) => {
      const files = [...e.currentTarget.files ?? []]
      e.currentTarget.value = ""
      if (files.length) void upload.add(files)
    }} />
  </>
}

function Insert({ source, context, used, body, locked, swap, onInsert, onLibrary }: {
  source: LibrarySource
  context: LibraryContext
  /** 본문에 이미 있는 이미지 주소 */
  used: Set<string>
  body: DetailBody
  locked: boolean
  swap: ReactNode
  onInsert: (images: LibraryImage[], name: string) => void
  onLibrary: () => void
}) {
  const view = useSyncExternalStore(source.subscribe, source.view)
  const [query, setQuery] = useState("")
  const lists = useMemo(() => drawerImages(view.images, view.fresh, context), [view, context])
  const found = useMemo(() => query.trim() ? visibleImages(view.images, "all", query, context) : null, [view, query, context])
  const sets = useMemo(() => {
    const byId = new Map(view.images.map((i) => [i.id, i]))
    const words = query.trim().toLowerCase()
    return view.sets.filter((s) => s.name.toLowerCase().includes(words))
      .map((s) => ({ ...s, rows: s.images.flatMap((id) => byId.get(id) ?? []).filter((i) => !i.hidden) })).filter((s) => s.rows.length)
  }, [view, query])

  if (view.status === "loading") return <Center><p role="status" className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 motion-safe:animate-spin" />불러오는 중입니다.</p></Center>
  if (view.status === "error") return <Center>
    <p role="alert" className="break-keep">{view.message || "보관함을 불러오지 못했습니다."}</p>
    <Button variant="outline" size="sm" onClick={source.reload}><RefreshCw />다시 불러오기</Button>
  </Center>

  const group = (label: string, rows: LibraryImage[]) => rows.length > 0 && <Group label={label}>
    <ul className="grid grid-cols-2 gap-1">
      {rows.map((image) => <li key={image.id} className="min-w-0">
        <ListButton draggable={!locked && !swap} disabled={locked} title={`${image.name}\n누르면 커서 자리에, 끌면 놓은 자리에 들어갑니다.`} onClick={() => onInsert([image], image.name)}
          onDragStart={(e) => {
            // 편집기는 끌어 온 HTML을 놓은 자리에 그대로 넣는다.
            e.dataTransfer.effectAllowed = "copy"
            e.dataTransfer.setData("text/html", imageTag(image.url, Math.min(image.width, body.width)))
          }}
          className="relative w-full flex-col items-stretch gap-1 p-1 whitespace-normal">
          <img src={image.url} alt="" loading="lazy" draggable={false} className="h-20 w-full rounded-sm bg-muted object-cover object-top" />
          {used.has(image.url) && <span title="본문에 있음" className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-3" /><span className="sr-only">본문에 있음</span></span>}
          <span className="truncate text-label">{image.name}</span>
        </ListButton>
      </li>)}
    </ul>
  </Group>

  const nothing = found ? !found.length && !sets.length : !lists.fresh.length && !lists.suggested.length && !lists.recent.length && !sets.length
  return <>
    {swap}
    <div className="shrink-0 p-3 pb-2"><Input type="search" className="w-full" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="이미지 찾기" aria-label="이미지 찾기" autoComplete="off" spellCheck={false} /></div>
    {locked && <p className="shrink-0 px-3 pb-2 text-muted-foreground">읽기 전용이라 넣을 수 없습니다.</p>}
    <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-2 pb-3">
      {/* 이미지 한 장을 바꾸는 중에는 여러 장을 넣는 세트를 숨긴다. */}
      {!swap && sets.length > 0 && <Group label="세트"><ul>
        {sets.map((set) => <li key={set.id}>
          <ListButton className="h-8 w-full py-0" disabled={locked} title={set.rows.map((i) => i.name).join("\n")} onClick={() => onInsert(set.rows, set.name)}>
            <Layers className="text-muted-foreground" /><span className="min-w-0 flex-1 truncate">{set.name}</span><span className="text-label text-muted-foreground tabular-nums">{set.rows.length}장</span>
          </ListButton>
        </li>)}
      </ul></Group>}
      {found ? group("찾은 이미지", found) : <>
        {group("방금 올림", lists.fresh)}
        {group("추천", lists.suggested)}
        {group("최근 사용", lists.recent)}
      </>}
      {nothing && <div className="grid justify-items-center gap-2 py-8 text-center">
        <EmptyMessage>{found ? "맞는 이미지가 없습니다." : view.images.length ? "이 상품에 맞는 이미지가 아직 없습니다." : "아직 보관한 이미지가 없습니다."}</EmptyMessage>
        {!found && view.images.length > 0 && <Button variant="outline" size="sm" onClick={onLibrary}>보관함에서 고르기</Button>}
      </div>}
    </div>
  </>
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return <section aria-label={label}><h3 className="px-1 pb-1 text-label font-medium text-muted-foreground">{label}</h3>{children}</section>
}
function Center({ children }: { children: ReactNode }) {
  return <div className="grid min-h-0 flex-1 place-content-center justify-items-center gap-3 p-4 text-center">{children}</div>
}

/** 본문에 나오는 순서 그대로 보인다. 끌거나 방향키로 옮기면 이미지 자리끼리만 바뀐다. */
function Body({ images, mode, nameOf, onShow, onMove, onSwap, onRemove, onInsert }: {
  images: BodyImage[]
  mode: "ready" | "source" | "readonly"
  nameOf: (image: BodyImage) => string
  onShow: (id: string) => void
  onMove: (from: number, to: number) => void
  onSwap: (id: string) => void
  onRemove: (image: BodyImage) => void
  onInsert: () => void
}) {
  const drag = useRef<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  // 순서가 바뀌어도 옮기던 이미지에 포커스를 둔다.
  const list = useRef<HTMLUListElement>(null)
  const moved = useRef<number | null>(null)
  useEffect(() => {
    if (moved.current === null) return
    list.current?.children[moved.current]?.querySelector("button")?.focus()
    moved.current = null
  }, [images])
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= images.length) return
    moved.current = to
    onMove(from, to)
  }
  const end = () => { drag.current = null; setOver(null) }

  if (mode === "source") return <Center><p className="break-keep text-muted-foreground">HTML 소스를 고치는 중에는 본문 이미지를 정리할 수 없습니다. 편집기에서 소스 보기를 끄세요.</p></Center>
  if (!images.length) return <Center>
    <EmptyMessage>상세설명에 이미지가 없습니다.</EmptyMessage>
    {mode === "ready" && <Button variant="outline" size="sm" onClick={onInsert}>이미지 넣기</Button>}
  </Center>
  const locked = mode === "readonly"
  return <div className="min-h-0 flex-1 overflow-y-auto p-2">
    <p className="px-1 pb-2 text-label break-keep text-muted-foreground">{locked ? "누르면 그 자리로 갑니다." : "누르면 그 자리로 가고, 끌면 이미지 순서만 바뀝니다."}</p>
    <ul ref={list} aria-label="본문 이미지 순서">
      {images.map((image, i) => {
        const name = nameOf(image)
        return <li key={image.id} className={cn("flex items-center rounded-md", over === i && "ring-2 ring-ring ring-inset")}
          onDragOver={(e) => { if (drag.current === null) return; e.preventDefault(); setOver(i) }}
          onDrop={(e) => { if (drag.current === null) return; e.preventDefault(); move(drag.current, i); end() }}>
          <ListButton draggable={!locked} aria-label={`${i + 1}번째 ${name}`} title={locked ? name : `${name}\n끌거나 위아래 방향키로 순서를 바꿉니다.`}
            className={cn("flex-1 gap-1 px-1 py-1", !locked && "cursor-grab")} onClick={() => onShow(image.id)}
            onKeyDown={(e) => {
              const to = e.key === "ArrowUp" ? i - 1 : e.key === "ArrowDown" ? i + 1 : null
              if (to === null || locked) return
              e.preventDefault()
              move(i, to)
            }}
            onDragStart={(e) => { drag.current = i; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("application/x-whui-order", String(i)) }}
            onDragEnd={end}>
            {!locked && <GripVertical className="size-4 text-muted-foreground" />}
            <img src={image.url} alt="" draggable={false} className="size-10 shrink-0 rounded-sm bg-muted object-cover object-top" />
            <span className="ml-1 grid min-w-0 flex-1">
              <span className="truncate font-medium">{name}</span>
              <span className="truncate text-label text-muted-foreground tabular-nums">{i + 1}번째{image.width > 0 && ` · ${image.width}×${image.height}`}</span>
            </span>
          </ListButton>
          {!locked && <>
            <Button variant="ghost" size="icon-xs" className="text-muted-foreground" aria-label={`${name} 바꾸기`} title="다른 이미지로 바꾸기" onClick={() => onSwap(image.id)}><Replace /></Button>
            <Button variant="ghost" size="icon-xs" className="text-muted-foreground" aria-label={`${name} 빼기`} title="본문에서 빼기" onClick={() => onRemove(image)}><Trash2 /></Button>
          </>}
        </li>
      })}
    </ul>
  </div>
}
