/*
 * 이미지 보관함. 상세설명, 상품 이미지 칸, 머리말·꼬리말에서 열어 이미지를 골라 넣고, 관리 화면에서는 정리만 한다.
 * 왼쪽은 용도, 가운데는 이미지, 오른쪽은 마지막에 누른 이미지의 정보, 아래는 넣을 순서다.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { ArrowRight, Check, EyeOff, ImagePlus, Images, Layers, Loader2, RefreshCw, Trash2, X } from "@/components/icons"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { Input } from "@/components/ui/input"
import { ListButton } from "@/components/ui/list-button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { SimpleSelect } from "@/components/ui/select"
import { IMAGE_TYPES } from "@/lib/detail-image"
import {
  inFilter, matchesQuery, movePick, PURPOSES, purposeLabel, togglePick, visibleImages,
  type ImageSet, type LibraryContext, type LibraryFilter, type LibraryImage, type LibraryPatch, type LibrarySource, type Purpose,
} from "@/lib/image-library"
import type { ImageUpload } from "@/lib/image-upload"
import { cn, formatCount } from "@/lib/utils"
import { CopyButton } from "./CopyButton"
import { confirmFocus } from "./confirm-focus"

const PLACE = { detail: "상세설명에 넣기", slot: "상품 이미지에 넣기", template: "머리말·꼬리말에 넣기", manage: "" }
const PURPOSE_OPTIONS = [{ value: "", label: "용도 없음" }, ...PURPOSES.map((p) => ({ value: p.id as string, label: p.label }))]
const target = (image: LibraryImage) => image.product || image.brand || "전체 공용"
const day = (at: number) => new Date(at).toLocaleDateString("ko-KR", { year: "numeric", month: "numeric", day: "numeric" })
const reason = (err: unknown) => err instanceof Error && err.message ? err.message : "저장하지 못했습니다. 잠시 후 다시 시도해 주세요."

type Where = LibraryFilter | { set: string }

export function ImageLibrary({ source, upload, context, insertable = true, onInsert, onClose }: {
  source: LibrarySource
  /** 저장소가 연결되지 않으면 null. 저장된 이미지는 그대로 꺼내 쓸 수 있다. */
  upload: ImageUpload | null
  context: LibraryContext
  /** 읽기 전용 자리에서 열면 고를 수는 있어도 넣지 못한다. */
  insertable?: boolean
  onInsert: (images: LibraryImage[]) => void
  onClose: () => void
}) {
  const view = useSyncExternalStore(source.subscribe, source.view)
  const manage = context.place === "manage"
  const max = manage ? Infinity : context.max ?? Infinity
  const [where, setWhere] = useState<Where>(manage ? "all" : "suggested")
  const [query, setQuery] = useState("")
  const [picked, setPicked] = useState<string[]>([])
  const [active, setActive] = useState<string | null>(null)
  const grid = useRef<HTMLDivElement>(null)
  const byId = useMemo(() => new Map(view.images.map((i) => [i.id, i])), [view.images])
  const set = typeof where === "object" ? view.sets.find((s) => s.id === where.set) : undefined

  const shown = useMemo(() => {
    if (typeof where === "object") return (set?.images ?? []).flatMap((id) => byId.get(id) ?? []).filter((i) => !i.hidden && matchesQuery(i, query))
    const rows = visibleImages(view.images, where, query, context)
    if (where !== "suggested" || query.trim()) return rows
    // 방금 올린 이미지는 용도와 관계없이 맨 앞에서 확인한다.
    const fresh = view.fresh.flatMap((id) => byId.get(id) ?? []).filter((i) => !i.hidden)
    return [...fresh, ...rows.filter((i) => !view.fresh.includes(i.id))]
  }, [view, where, query, context, byId, set])

  // 올린 이미지는 바로 넣을 수 있게 골라 둔다.
  const seen = useRef(view.fresh.length)
  useEffect(() => {
    const added = view.fresh.slice(seen.current)
    seen.current = view.fresh.length
    if (!added.length) return
    setActive(added[0])
    if (manage) return
    setQuery("")
    setWhere("suggested")
    setPicked((now) => added.reduce((list, id) => list.includes(id) ? list : togglePick(list, id, max), now))
  }, [view.fresh, manage, max])
  useEffect(() => { grid.current?.scrollTo({ top: 0 }) }, [where, query])

  const go = (next: Where) => { setWhere(next); if (manage) setPicked([]) }
  const press = (id: string) => {
    setPicked((now) => togglePick(now, id, max))
    setActive(id)
  }
  const chosen = picked.flatMap((id) => byId.get(id) ?? [])
  const current = active ? byId.get(active) : undefined
  // 숨긴 이미지는 고른 목록에서도 뺀다.
  const update = async (ids: string[], patch: LibraryPatch) => {
    await source.update(ids, patch)
    if (patch.hidden !== undefined) setPicked((now) => now.filter((id) => !ids.includes(id)))
  }

  return (
    <div className="flex h-[min(800px,calc(100vh-64px))] flex-col overflow-hidden rounded-lg bg-background text-table text-foreground">
      <header className="flex shrink-0 items-center gap-3 py-3 pr-3 pl-5">
        <div className="mr-auto flex min-w-0 items-baseline gap-3">
          <h2 className="shrink-0 text-title font-semibold">이미지 보관함</h2>
          {!manage && <p className="min-w-0 truncate text-muted-foreground">{[PLACE[context.place], context.product || context.brand].filter(Boolean).join(" · ")}</p>}
        </div>
        <Input type="search" className="w-72" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="이름, 용도, 브랜드, 상품으로 찾기" aria-label="이미지 찾기" autoComplete="off" spellCheck={false} />
        {upload && <UploadButton upload={upload} />}
        <Button variant="ghost" size="icon" aria-label="닫기" onClick={onClose}><X /></Button>
      </header>
      {upload ? <UploadStatus upload={upload} /> : (
        <div className="shrink-0 px-5 pb-3"><Alert>
          <AlertTitle>새 이미지는 올릴 수 없습니다</AlertTitle>
          <AlertDescription>이미지 저장소가 연결되지 않았습니다. 이미 보관한 이미지는 그대로 쓸 수 있습니다. 연결은 관리자에게 요청해 주세요.</AlertDescription>
        </Alert></div>
      )}
      {view.status === "ready" ? (
        <div className="flex min-h-0 flex-1 border-t border-table-line">
          <Nav images={view.images} sets={view.sets} context={context} query={query} where={where} onGo={go} />
          <section aria-label="이미지 목록" className="flex min-w-0 flex-1 flex-col">
            {set && <SetBar key={set.id} set={set} ids={shown.map((i) => i.id)} manage={manage} remove={() => source.removeSet(set.id).then(() => go(manage ? "all" : "suggested"))}
              onPick={(ids) => setPicked((now) => ids.reduce((list, id) => list.includes(id) ? list : togglePick(list, id, max), now))} />}
            <div ref={grid} className="min-h-0 flex-1 overflow-y-auto p-4">
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3">
                {shown.map((image) => (
                  <Card key={image.id} image={image} order={picked.indexOf(image.id)} active={image.id === active} manage={manage} fresh={view.fresh.includes(image.id)}
                    disabled={max !== 1 && picked.length >= max && !picked.includes(image.id)} onPress={() => press(image.id)} />
                ))}
              </ul>
              {!shown.length && <Nothing where={where} query={query} total={view.images.length} onAll={() => go("all")} />}
            </div>
          </section>
          <aside aria-label="이미지 정보" className="face-panel w-72 shrink-0 overflow-y-auto bg-background p-4">
            {manage && chosen.length > 1 ? <Bulk key="bulk" images={chosen} update={update} onClear={() => setPicked([])} />
              : current ? <Info key={current.id} image={current} source={source} update={update} canReplace={view.canReplace && !!upload} />
              : <EmptyMessage className="py-12">이미지를 누르면 용도와 이름을 볼 수 있습니다.</EmptyMessage>}
          </aside>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 place-content-center justify-items-center gap-3 border-t border-table-line p-8 text-center">
          {view.status === "loading" ? <p role="status" className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 motion-safe:animate-spin" />이미지를 불러오는 중입니다.</p> : <>
            <p role="alert" className="text-body">{view.message || "보관함을 불러오지 못했습니다."}</p>
            <Button variant="outline" onClick={source.reload}><RefreshCw />다시 불러오기</Button>
          </>}
        </div>
      )}
      {!manage && <Tray images={chosen} max={max} onMove={(from, to) => setPicked((now) => movePick(now, from, to))} onRemove={(id) => setPicked((now) => now.filter((p) => p !== id))}
        saveSet={(name) => source.saveSet(name, picked)} insertable={insertable} onInsert={() => onInsert(chosen)} />}
    </div>
  )
}

function UploadButton({ upload }: { upload: ImageUpload }) {
  const { busy } = useSyncExternalStore(upload.subscribe, upload.view)
  return <FileButton label="보관함에 올릴 이미지" multiple disabled={busy} onFiles={(files) => void upload.add(files)}>
    {busy ? <Loader2 className="motion-safe:animate-spin" /> : <ImagePlus />}새 이미지 올리기
  </FileButton>
}

function FileButton({ label, multiple, disabled, size, onFiles, children }: { label: string; multiple?: boolean; disabled?: boolean; size?: "sm"; onFiles: (files: File[]) => void; children: ReactNode }) {
  const input = useRef<HTMLInputElement>(null)
  return <>
    <Button variant="outline" size={size} disabled={disabled} onClick={() => input.current?.click()}>{children}</Button>
    <input ref={input} type="file" hidden multiple={multiple} accept={IMAGE_TYPES.join()} aria-label={label} onChange={(e) => {
      const files = [...e.currentTarget.files ?? []]
      e.currentTarget.value = ""
      if (files.length) onFiles(files)
    }} />
  </>
}

function UploadStatus({ upload }: { upload: ImageUpload }) {
  const { busy, done, total, failed } = useSyncExternalStore(upload.subscribe, upload.view)
  if (busy) return <p role="status" className="shrink-0 px-5 pb-3 text-muted-foreground tabular-nums">이미지 올리는 중 {done}/{total}</p>
  if (!failed.length) return null
  return <div className="shrink-0 px-5 pb-3"><Alert variant="destructive">
    <AlertTitle>{failed.length}장을 올리지 못했습니다</AlertTitle>
    <AlertDescription>
      <ul className="max-h-20 overflow-y-auto">{failed.map(({ file, message }, i) => <li key={i}>{file.name} · {message}</li>)}</ul>
      <Button variant="outline" size="sm" className="mt-2" onClick={() => void upload.retry()}>다시 시도</Button>
    </AlertDescription>
  </Alert></div>
}

function Nav({ images, sets, context, query, where, onGo }: { images: LibraryImage[]; sets: ImageSet[]; context: LibraryContext; query: string; where: Where; onGo: (where: Where) => void }) {
  // 찾는 중에는 어느 용도에 결과가 있는지 건수로 보인다.
  const count = (filter: LibraryFilter) => images.filter((i) => inFilter(i, filter, context) && matchesQuery(i, query)).length
  const row = (key: string, label: string, n: number, selected: boolean, next: Where, hint?: string) => (
    <li key={key}>
      <ListButton title={hint} aria-current={selected || undefined} className={cn("h-8 w-full py-0", selected && "face-selected font-semibold hover:bg-primary hover:text-primary-foreground")} onClick={() => onGo(next)}>
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <span className="text-label font-normal text-muted-foreground tabular-nums">{formatCount(n)}</span>
      </ListButton>
    </li>
  )
  const filter = (id: LibraryFilter, label: string, hint?: string) => row(id, label, count(id), where === id, id, hint)
  return (
    <nav aria-label="이미지 분류" className="face-panel flex w-52 shrink-0 flex-col gap-4 overflow-y-auto bg-background p-2">
      <ul>
        {context.place !== "manage" && filter("suggested", "추천", "이 자리에 맞는 용도에서 이 상품, 같은 브랜드, 전체 공용 순")}
        {filter("all", "전체")}
      </ul>
      <NavGroup label="용도"><ul>{PURPOSES.map((p) => filter(p.id, p.label, p.hint))}</ul></NavGroup>
      {sets.length > 0 && <NavGroup label="세트"><ul>
        {sets.map((s) => row(s.id, s.name, s.images.length, typeof where === "object" && where.set === s.id, { set: s.id }, "함께 넣는 이미지 묶음"))}
      </ul></NavGroup>}
      <NavGroup label="정리"><ul>
        {filter("untagged", "정리 필요", "용도를 정하지 않은 이미지")}
        {filter("hidden", "숨긴 이미지", "목록에서만 숨깁니다. 상품에 넣은 이미지는 그대로 보입니다.")}
      </ul></NavGroup>
    </nav>
  )
}

function NavGroup({ label, children }: { label: string; children: ReactNode }) {
  return <section aria-label={label}><h3 className="px-2 pb-1 text-label font-medium text-muted-foreground">{label}</h3>{children}</section>
}

function Card({ image, order, active, manage, fresh, disabled, onPress }: { image: LibraryImage; order: number; active: boolean; manage: boolean; fresh: boolean; disabled: boolean; onPress: () => void }) {
  const picked = order >= 0
  return (
    <li className="min-w-0">
      <ListButton picked={picked} aria-pressed={picked} disabled={disabled} title={image.name} onClick={onPress}
        className={cn("relative w-full flex-col items-stretch gap-2 p-2 whitespace-normal", active && !picked && "bg-accent")}>
        {/* 긴 상세 이미지는 윗부분을 보이고 전체는 오른쪽 정보에서 본다. */}
        <img src={image.url} alt="" loading="lazy" className="h-32 w-full rounded-sm bg-muted object-cover object-top" />
        {picked && <span className="absolute top-3 left-3 grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1 text-label font-semibold text-primary-foreground tabular-nums">{manage ? <Check className="size-3" /> : order + 1}</span>}
        <span className="grid min-w-0">
          <span className="truncate font-medium">{image.name}</span>
          <span className="truncate text-label text-muted-foreground">{fresh ? "방금 올림 · " : ""}{target(image)}</span>
        </span>
      </ListButton>
    </li>
  )
}

function Nothing({ where, query, total, onAll }: { where: Where; query: string; total: number; onAll: () => void }) {
  if (!total) return <EmptyMessage className="py-16">아직 보관한 이미지가 없습니다. 위의 ‘새 이미지 올리기’로 시작해 주세요.</EmptyMessage>
  const text = query.trim() ? "맞는 이미지가 없습니다."
    : where === "suggested" ? "이 상품에 맞는 이미지가 아직 없습니다."
    : where === "untagged" ? "모든 이미지에 용도가 있습니다."
    : where === "hidden" ? "숨긴 이미지가 없습니다." : "이 분류에 이미지가 없습니다."
  return <div className="grid justify-items-center py-16">
    <EmptyMessage>{text}</EmptyMessage>
    {where !== "all" && where !== "untagged" && where !== "hidden" && <Button variant="outline" size="sm" onClick={onAll}>{query.trim() ? "전체에서 찾기" : "전체 보기"}</Button>}
  </div>
}

function SetBar({ set, ids, manage, remove, onPick }: { set: ImageSet; ids: string[]; manage: boolean; remove: () => Promise<void>; onPick: (ids: string[]) => void }) {
  const [error, setError] = useState("")
  return <div className="flex shrink-0 flex-wrap items-center gap-2 px-4 pt-4">
    <p className="mr-auto flex min-w-0 items-center gap-2 font-semibold"><Layers className="size-4 shrink-0" /><span className="truncate">{set.name}</span></p>
    <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => { setError(""); remove().catch((e) => setError(reason(e))) }}><Trash2 />세트 풀기</Button>
    {!manage && <Button variant="outline" size="sm" disabled={!ids.length} onClick={() => onPick(ids)}>{ids.length}장 모두 고르기</Button>}
    {error && <p role="alert" className="w-full text-destructive">{error}</p>}
  </div>
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid gap-1"><span className="text-label font-medium text-muted-foreground">{label}</span>{children}</label>
}

/** 칸을 벗어나거나 Enter를 누르면 저장한다. 실패하면 이유를 보이고 적은 값은 남긴다. */
function TextField({ label, value, placeholder, required, save }: { label: string; value: string; placeholder?: string; required?: boolean; save: (value: string) => void }) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  const done = () => {
    const next = text.trim()
    if (required && !next) setText(value)
    else if (next !== value) save(next)
  }
  return <Row label={label}><Input value={text} placeholder={placeholder} autoComplete="off" spellCheck={false} onChange={(e) => setText(e.target.value)} onBlur={done}
    onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) done() }} /></Row>
}

function Info({ image, source, update, canReplace }: { image: LibraryImage; source: LibrarySource; update: (ids: string[], patch: LibraryPatch) => Promise<void>; canReplace: boolean }) {
  const [error, setError] = useState("")
  const [change, setChange] = useState<Change | null>(null)
  const save = (patch: LibraryPatch) => {
    setError("")
    update([image.id], patch).catch((err) => setError(reason(err)))
  }
  return <div className="grid gap-4">
    <div className="max-h-56 overflow-y-auto rounded-md"><img src={image.url} alt={image.name} className="w-full" /></div>
    <div className="grid gap-3">
      <TextField label="이름" value={image.name} required save={(name) => save({ name })} />
      <div className="grid gap-1"><span className="text-label font-medium text-muted-foreground">용도</span>
        <SimpleSelect aria-label="용도" className="w-full" value={image.purpose ?? ""} options={PURPOSE_OPTIONS} onChange={(v) => save({ purpose: (v || null) as Purpose | null })} />
      </div>
      <TextField label="브랜드" value={image.brand} placeholder="비우면 전체 공용" save={(brand) => save({ brand })} />
      <TextField label="상품" value={image.product} placeholder="특정 상품에만 쓸 때" save={(product) => save({ product })} />
    </div>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-muted-foreground">
      <dt>크기</dt><dd className="text-right tabular-nums">{image.width ? `${image.width} × ${image.height}` : "-"}</dd>
      <dt>올림</dt><dd className="text-right tabular-nums">{[image.by, day(image.added)].filter(Boolean).join(" · ")}</dd>
      <dt>꺼내 쓴 횟수</dt><dd className="text-right tabular-nums">{formatCount(image.used)}회</dd>
      <dt>주소</dt><dd className="justify-self-end"><CopyButton text={image.url} /></dd>
    </dl>
    {image.shared && <section className="face-card grid gap-2 rounded-lg bg-background p-3">
      <h3 className="flex items-center gap-2 font-semibold">공용 이미지<Badge variant="secondary">{image.shared.version}판</Badge></h3>
      <p className="text-muted-foreground">교체하면 이 이미지를 쓰는 모든 상품이 함께 바뀝니다.</p>
      {canReplace ? <FileButton label="새 버전으로 올릴 이미지" size="sm" onFiles={([file]) => setChange({ file })}><RefreshCw />새 이미지로 교체</FileButton>
        : <p className="text-muted-foreground">교체는 관리자만 할 수 있습니다.</p>}
      {image.shared.previous.length > 0 && <ul className="grid gap-1">
        {image.shared.previous.map((v) => <li key={v.version} className="flex items-center gap-2 text-label">
          <span className="mr-auto min-w-0 truncate tabular-nums">{v.version}판 · {day(v.at)} · {v.by}</span>
          {canReplace && <Button variant="ghost" size="xs" aria-label={`${v.version}판으로 되돌리기`} onClick={() => setChange({ version: v.version })}>되돌리기</Button>}
        </li>)}
      </ul>}
    </section>}
    <Button variant="ghost" size="sm" className="justify-self-start text-muted-foreground" onClick={() => save({ hidden: !image.hidden })}><EyeOff />{image.hidden ? "다시 보이기" : "목록에서 숨기기"}</Button>
    {change && <ReplaceDialog image={image} change={change} onClose={() => setChange(null)}
      run={() => "file" in change ? source.replace(image.id, change.file) : source.restore(image.id, change.version)} />}
  </div>
}

type Change = { file: File } | { version: number }

/** 판매 중인 상품이 바로 바뀌므로 바꾸기 전에 한 번 묻는다. */
function ReplaceDialog({ image, change, run, onClose }: { image: LibraryImage; change: Change; run: () => Promise<void>; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [preview, setPreview] = useState("")
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  useEffect(() => {
    if (!("file" in change)) return
    const reader = new FileReader()
    reader.onload = () => setPreview(String(reader.result))
    reader.readAsDataURL(change.file)
    return () => reader.abort()
  }, [change])
  const undo = "version" in change
  const confirm = async () => {
    setBusy(true)
    setError("")
    try { await run(); onClose() } catch (err) { setError(reason(err)); setBusy(false) }
  }
  return <dialog ref={dialog} role="alertdialog" aria-labelledby="replace-title" aria-describedby="replace-body"
    onCancel={(e) => { e.preventDefault(); if (!busy) onClose() }} onKeyDown={(e) => e.stopPropagation()}
    className="visible fixed inset-0 m-auto w-[480px] max-w-[calc(100vw-48px)] rounded-lg bg-background p-6 text-body text-foreground shadow-elev-3 enter-dialog backdrop:bg-overlay">
    <h2 id="replace-title" className="text-title font-semibold">{undo ? `${change.version}판으로 되돌릴까요?` : "새 이미지로 교체할까요?"}</h2>
    <p id="replace-body" className="mt-2 text-muted-foreground">{image.name} 이미지를 쓰는 모든 상품에 바로 반영됩니다. 몇 분 걸릴 수 있습니다. 지금 이미지는 이전 판으로 보관합니다.</p>
    {preview && <div className="mt-4 flex items-center gap-3">
      <img src={image.url} alt="지금 이미지" className="h-40 min-w-0 flex-1 rounded-md bg-muted object-contain" />
      <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
      <img src={preview} alt="새 이미지" className="h-40 min-w-0 flex-1 rounded-md bg-muted object-contain" />
    </div>}
    {error && <p role="alert" className="mt-3 text-destructive">{error}</p>}
    <div className="mt-5 flex justify-end gap-2">
      <Button variant="outline" disabled={busy} onClick={onClose}>취소</Button>
      <Button {...confirmFocus} disabled={busy} onClick={() => void confirm()}>{busy && <Loader2 className="motion-safe:animate-spin" />}{undo ? "되돌리기" : "교체"}</Button>
    </div>
  </dialog>
}

/** 관리 화면에서 여러 장을 고르면 한 번에 정리한다. */
function Bulk({ images, update, onClear }: { images: LibraryImage[]; update: (ids: string[], patch: LibraryPatch) => Promise<void>; onClear: () => void }) {
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [purpose, setPurpose] = useState("")
  const [brand, setBrand] = useState("")
  const hidden = images.every((i) => i.hidden)
  const save = async (patch: LibraryPatch) => {
    setBusy(true)
    setError("")
    try { await update(images.map((i) => i.id), patch); onClear() } catch (err) { setError(reason(err)) } finally { setBusy(false) }
  }
  return <div className="grid gap-4">
    <div className="flex items-center justify-between"><h3 className="text-body font-semibold">선택한 {images.length}장</h3><Button variant="ghost" size="sm" onClick={onClear}>선택 해제</Button></div>
    <div className="grid gap-1"><span className="text-label font-medium text-muted-foreground">용도</span>
      <SimpleSelect aria-label="선택한 이미지의 용도" className="w-full" value={purpose} options={[{ value: "", label: "바꾸지 않음" }, ...PURPOSE_OPTIONS.slice(1)]} onChange={setPurpose} />
    </div>
    <Row label="브랜드"><Input value={brand} placeholder="바꾸지 않음" autoComplete="off" onChange={(e) => setBrand(e.target.value)} /></Row>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    <Button disabled={busy || (!purpose && !brand.trim())} onClick={() => void save({ ...purpose && { purpose: purpose as Purpose }, ...brand.trim() && { brand: brand.trim() } })}>
      {busy && <Loader2 className="motion-safe:animate-spin" />}{images.length}장에 적용
    </Button>
    <Button variant="ghost" size="sm" className="justify-self-start text-muted-foreground" disabled={busy} onClick={() => void save({ hidden: !hidden })}><EyeOff />{hidden ? "다시 보이기" : "목록에서 숨기기"}</Button>
  </div>
}

/** 고른 이미지를 넣을 순서대로 보인다. 끌거나 방향키로 순서를 바꾸고 누르면 뺀다. */
function Tray({ images, max, insertable, onMove, onRemove, saveSet, onInsert }: { images: LibraryImage[]; max: number; insertable: boolean; onMove: (from: number, to: number) => void; onRemove: (id: string) => void; saveSet: (name: string) => Promise<void>; onInsert: () => void }) {
  const drag = useRef<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const limit = Number.isFinite(max) ? `최대 ${max}장까지 넣을 수 있습니다.` : ""
  return <footer className="flex min-h-16 shrink-0 items-center gap-3 border-t border-table-line px-5 py-3">
    {images.length ? <ul aria-label="넣을 순서" className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none]">
      {images.map((image, i) => <li key={image.id} className="shrink-0">
        <Button variant="ghost" draggable aria-label={`${i + 1}번째 ${image.name} 빼기`} title={`${image.name}\n끌어서 순서를 바꾸고 누르면 뺍니다.`}
          className={cn("group relative size-10 cursor-grab overflow-hidden rounded-md p-0", over === i && "ring-2 ring-ring ring-inset")}
          onClick={() => onRemove(image.id)}
          onKeyDown={(e) => {
            const to = e.key === "ArrowLeft" ? i - 1 : e.key === "ArrowRight" ? i + 1 : null
            if (to === null) return
            e.preventDefault()
            onMove(i, to)
          }}
          onDragStart={(e) => { drag.current = i; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", image.name) }}
          onDragOver={(e) => { if (drag.current === null) return; e.preventDefault(); setOver(i) }}
          onDragLeave={() => setOver(null)}
          onDragEnd={() => { drag.current = null; setOver(null) }}
          onDrop={(e) => { e.preventDefault(); if (drag.current !== null) onMove(drag.current, i); drag.current = null; setOver(null) }}>
          <img src={image.url} alt="" draggable={false} className={cn("size-9 rounded-sm object-cover object-top group-hover:opacity-50", over === i && "opacity-50")} />
          <X className="absolute hidden group-hover:block group-focus-visible:block" />
        </Button>
      </li>)}
    </ul> : <p className="min-w-0 flex-1 text-muted-foreground">넣을 이미지를 누르세요. {limit || "누른 순서대로 들어갑니다."}</p>}
    {images.length > 0 && limit && <span className="text-muted-foreground tabular-nums">{images.length}/{max}</span>}
    {images.length > 1 && max !== 1 && <SaveSet save={saveSet} />}
    <Button disabled={!images.length || !insertable} title={insertable ? undefined : "읽기 전용이라 넣을 수 없습니다."} onClick={onInsert}><Images />{images.length > 1 ? `${images.length}장 넣기` : "넣기"}</Button>
  </footer>
}

function SaveSet({ save }: { save: (name: string) => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  return <Popover open={open} onOpenChange={(next) => { setOpen(next); setError("") }}>
    <PopoverTrigger asChild><Button variant="outline"><Layers />세트로 저장</Button></PopoverTrigger>
    <PopoverContent align="end" className="w-72 p-3">
      <form className="grid gap-3" onSubmit={async (e) => {
        e.preventDefault()
        if (!name.trim()) return
        setBusy(true)
        setError("")
        try { await save(name.trim()); setOpen(false); setName("") } catch (err) { setError(reason(err)) } finally { setBusy(false) }
      }}>
        <Row label="세트 이름"><Input value={name} placeholder="예: 기본 배송·교환 안내" autoComplete="off" onChange={(e) => setName(e.target.value)} /></Row>
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <Button type="submit" disabled={busy || !name.trim()}>저장</Button>
      </form>
    </PopoverContent>
  </Popover>
}
