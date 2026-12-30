/*
 * 상품에 쓰는 머리말·꼬리말 템플릿.
 * 드로어의 「본문」 위에는 고른 템플릿을 보이는 칸 하나만 두고, 고르기와 고치기는 이 칸에서 여는 창에서 한다.
 * 마스터 상품에서는 연결된 쇼핑몰 상품에 한꺼번에 적용한다. 상품 저장과 별개로 바로 바뀌므로 적용하기 전에 확인한다.
 * 템플릿은 여러 상품이 함께 쓰므로 저장하기 전에 함께 바뀌는 상품 수를 확인한다.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { ChevronRight, Loader2, Plus, RefreshCw, TriangleAlert, Undo2, X } from "@/components/icons"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { Input } from "@/components/ui/input"
import { ListButton } from "@/components/ui/list-button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { DetailBody } from "@/lib/detail-body"
import { findTemplates, linkedUse, othersUsing, TEMPLATE_TYPES, templatePart, templateParts, templateProblem,
  type DetailTemplate, type LinkedProduct, type TemplateDraft, type TemplateEditor, type TemplateEditorMount, type TemplateSource } from "@/lib/detail-template"
import type { LibraryContext, LibraryImage, LibrarySource } from "@/lib/image-library"
import { createImageUpload, type ImageUpload } from "@/lib/image-upload"
import { cn } from "@/lib/utils"
import { confirmFocus } from "./confirm-focus"
import { DialogFrame } from "./DialogFrame"
import { ImageDrawer } from "./ImageDrawer"
import { LayerFrame } from "./LayerFrame"

type Slot = "header" | "footer"
const SLOTS = ["header", "footer"] as const
const SLOT = { header: "머리말", footer: "꼬리말" }
const NEW: TemplateDraft = { name: "", type: "기타", header: "", footer: "" }
const summary = (t: DetailTemplate) => `${templateParts(t) || "내용 없음"} · 상품 ${t.applied.toLocaleString()}개`

function Thumb({ template }: { template?: DetailTemplate }) {
  const part = template && (templatePart(template.header) ?? templatePart(template.footer))
  if (part?.image) return <img src={part.image} alt="" loading="lazy" draggable={false} className="size-10 shrink-0 rounded-sm bg-muted object-cover object-top" />
  return <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-sm bg-muted text-label text-muted-foreground">{part ? "글" : "–"}</span>
}

const NONE = "적용된 템플릿 없음"
/** 마스터 상품의 칸에 보일 이름과 설명 */
function linkedSummary(linked: readonly LinkedProduct[], list: readonly DetailTemplate[]) {
  const { total, applied, counts } = linkedUse(linked)
  if (!total) return { name: "연결된 쇼핑몰 상품 없음", note: "템플릿은 쇼핑몰 상품에 적용합니다", template: undefined }
  if (!applied) return { name: NONE, note: `쇼핑몰 상품 ${total}개 · 눌러서 고르기`, template: undefined }
  const [first] = counts.keys()
  const template = counts.size === 1 ? list.find((t) => t.no === first) : undefined
  return {
    name: counts.size > 1 ? `템플릿 ${counts.size}개를 나눠 씀` : template?.name || linked.find((p) => p.template === first)!.name || "삭제된 템플릿",
    note: applied === total ? `쇼핑몰 상품 ${total}개에 적용됨` : `쇼핑몰 상품 ${total}개 중 ${applied}개에 적용됨`, template,
  }
}

/** 드로어 「본문」 맨 위의 칸. 없음 또는 고른 템플릿을 보이고, 누르면 템플릿 창을 연다. */
export function TemplateField({ source, locked, onOpen }: { source: TemplateSource; locked: boolean; onOpen: () => void }) {
  const { status, list, chosen, saved, linked } = useSyncExternalStore(source.subscribe, source.view)
  const shops = linked && status === "ready" ? linkedSummary(linked, list) : null
  const template = shops ? shops.template : list.find((t) => t.no === chosen)
  const missing = !linked && chosen !== null && !template
  const [name, note] = shops ? [shops.name, shops.note]
    : !linked && chosen === null ? [NONE, "눌러서 고르기"]
    : template ? [template.name, summary(template)]
    : status === "loading" ? ["불러오는 중", ""] : status === "error" ? ["불러오지 못함", "눌러서 다시 불러오기"] : ["삭제된 템플릿", "눌러서 다시 고르기"]
  return <section aria-label="머리말·꼬리말 템플릿" className="shrink-0 border-b border-table-line p-2">
    <h3 className="px-1 pb-1 text-label font-medium text-muted-foreground">머리말·꼬리말 템플릿</h3>
    <ListButton className="w-full gap-2 px-1 py-1" disabled={locked || !!shops && !linked!.length} aria-haspopup="dialog" title={locked || shops && !linked!.length ? name : `${name}\n누르면 템플릿을 고르거나 고칩니다.`} onClick={onOpen}>
      <Thumb template={template} />
      <span className="grid min-w-0 flex-1">
        <span className={cn("truncate font-medium", missing && status === "ready" && "text-destructive")}>{name}</span>
        {(note && !(locked && !linked && chosen === null)) && <span className="truncate text-label text-muted-foreground tabular-nums">{note}</span>}
      </span>
      {!locked && <ChevronRight className="text-muted-foreground" />}
    </ListButton>
    {chosen !== saved && <div className="flex items-start gap-2 px-1 pt-1">
      <p role="status" className="min-w-0 flex-1 text-label break-keep text-muted-foreground">{chosen !== null ? "상품을 저장하면 적용됩니다."
        : "상품을 저장하면 해제됩니다. 판매중 상품은 수정대기가 되고, 쇼핑몰에는 전송해야 반영됩니다."}</p>
      <Button variant="outline" size="xs" onClick={() => source.choose(saved)}><Undo2 />되돌리기</Button>
    </div>}
  </section>
}

type Ask = { title: string; text: string; action: string; run: () => void }

/** 템플릿을 고르고, 머리말과 꼬리말에 이미지를 넣고 빼며 고치는 창. */
export function TemplateDialog({ source, mount, send, library, context, body, onLibrary, onClose }: {
  source: TemplateSource
  mount: TemplateEditorMount
  /** 올린 이미지의 태그. 저장소가 연결되지 않으면 null */
  send: ((file: File) => Promise<string>) | null
  library: LibrarySource
  context: LibraryContext
  /** 상품의 본문. 이어서 볼 때만 쓴다. */
  body: DetailBody
  onLibrary: (context: LibraryContext, insert: (images: LibraryImage[]) => void) => void
  onClose: () => void
}) {
  const view = useSyncExternalStore(source.subscribe, source.view)
  const [picked, setPicked] = useState<number | "new" | null>(view.chosen)
  /** 새로 쓰기 시작할 때마다 편집기를 다시 만든다. */
  const [round, setRound] = useState(0)
  const [query, setQuery] = useState("")
  const [edited, setEdited] = useState(false)
  const [ask, setAsk] = useState<Ask | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const [preview, setPreview] = useState<TemplateDraft | null>(null)
  /** 내용을 다 불러와 편집기를 연 차례 */
  const [opened, setOpened] = useState(-1)
  const read = useRef<Reader>(() => ({ draft: NEW, base: null }))
  const template = view.list.find((t) => t.no === picked)
  const rows = useMemo(() => findTemplates(view.list, query), [view.list, query])
  const busy = saving || uploading
  const place = useMemo<LibraryContext>(() => ({ place: "template", brand: context.brand }), [context.brand])

  const discard = (run: () => void) => {
    if (busy) return
    if (!edited) return run()
    setAsk({ title: "저장하지 않은 내용이 있습니다", text: "버리고 넘어가면 고친 내용이 사라집니다.", action: "버리기", run })
  }
  const pick = (next: number | "new" | null) => {
    if (next === picked && next !== "new") return
    discard(() => { setPicked(next); setRound((n) => n + 1); setEdited(false); setAsk(null); setError("") })
  }
  const { linked } = view
  const use = linked && linkedUse(linked)
  /** 마스터 상품에서 이 템플릿으로 바뀌는 쇼핑몰 상품 수 */
  const changing = linked?.filter((p) => p.template !== picked).length ?? 0
  const finish = async (no: number | null) => {
    if (!source.apply) { source.choose(no); return onClose() }
    setAsk(null)
    setError("")
    setSaving(true)
    try { await source.apply(no); onClose() } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "템플릿을 적용하지 못했습니다. 다시 시도해 주세요.")
      setSaving(false)
    }
  }
  const AFTER = "판매중인 상품은 수정대기가 되고, 쇼핑몰에는 전송해야 반영됩니다."
  const applyLinked = () => {
    const replaced = linked!.filter((p) => p.template !== null && p.template !== picked).length
    setError("")
    setAsk(picked === null
      ? { title: `쇼핑몰 상품 ${changing}개에서 템플릿을 바로 뺍니다`, text: AFTER, action: `${changing}개에서 빼기`, run: () => void finish(null) }
      : { title: `쇼핑몰 상품 ${changing}개에 바로 적용합니다`, text: `${replaced ? `그중 ${replaced}개는 쓰던 템플릿이 바뀝니다. ` : ""}${AFTER}`, action: `${changing}개에 적용`, run: () => void finish(picked as number) })
  }
  const save = async (no: number | null, draft: TemplateDraft, base: TemplateDraft | null) => {
    setAsk(null)
    setError("")
    setSaving(true)
    let saved: number
    try { saved = await source.save(no, draft, base) } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "템플릿을 저장하지 못했습니다. 다시 시도해 주세요.")
      setSaving(false)
      return
    }
    // 적용하지 못해도 저장한 템플릿을 고른 채로 두어, 다시 저장하지 않고 적용만 다시 할 수 있게 한다.
    if (linked) { setPicked(saved); setEdited(false); setRound((n) => n + 1) }
    await finish(saved)
  }
  const submit = (asNew: boolean) => {
    const { draft, base } = read.current()
    const problem = templateProblem(draft)
    setError(problem)
    if (problem) return
    const others = !asNew && template ? othersUsing(template, linked ? null : view.saved) : 0
    const run = () => void (asNew || !template ? save(null, draft, null) : save(template.no, draft, base))
    if (linked) return setAsk({
      title: others ? `이 템플릿을 쓰는 상품 ${others.toLocaleString()}개가 함께 바뀝니다` : `연결된 쇼핑몰 상품 ${linked.length}개에 바로 적용합니다`,
      text: `${others ? `연결된 쇼핑몰 상품 ${linked.length}개에도 바로 적용합니다. ` : ""}${AFTER}`,
      action: `저장하고 ${linked.length}개에 적용`, run,
    })
    if (!others) return run()
    setAsk({ title: `이 템플릿을 쓰는 다른 상품 ${others.toLocaleString()}개도 함께 바뀝니다`, text: AFTER, action: "모두 바꾸고 적용", run })
  }

  return <LayerFrame label="머리말·꼬리말 템플릿" className="w-[1440px]" onClose={busy ? undefined : () => discard(onClose)}>
    <div className="flex h-[calc(100vh-64px)] flex-col">
      <header className="flex shrink-0 items-center gap-3 border-b border-table-line py-3 pr-3 pl-5">
        <h2 className="mr-auto text-title font-semibold">머리말·꼬리말 템플릿</h2>
        {(picked === "new" || template) && view.status === "ready" && <Button variant="outline" size="sm" disabled={opened !== round} onClick={() => setPreview(read.current().draft)}>본문과 이어서 보기</Button>}
        <Button variant="ghost" size="icon" aria-label="닫기" disabled={busy} onClick={() => discard(onClose)}><X /></Button>
      </header>
      {view.status !== "ready" ? <Middle>{view.status === "loading"
        ? <p role="status" className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 motion-safe:animate-spin" />템플릿을 불러오는 중…</p>
        : <><p role="alert">{view.message || "템플릿을 불러오지 못했습니다."}</p><Button variant="outline" onClick={source.reload}><RefreshCw />다시 불러오기</Button></>}</Middle>
      : <div className="flex min-h-0 flex-1">
        <nav aria-label="템플릿 고르기" className="face-panel flex w-60 shrink-0 flex-col bg-background">
          <div className="p-3 pb-2"><Input type="search" className="w-full" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="템플릿 찾기" aria-label="템플릿 찾기" autoComplete="off" spellCheck={false} /></div>
          <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            {!query.trim() && <li><Row name="없음" note="머리말·꼬리말을 쓰지 않음" current={use ? use.total > use.applied && `${use.total - use.applied}개` : view.chosen === null && "사용 중"} picked={picked === null} onClick={() => pick(null)} /></li>}
            {picked === "new" && <li><Row name="새 템플릿" note="저장하기 전" picked onClick={() => {}} /></li>}
            {rows.map((t) => <li key={t.no}><Row template={t} name={t.name} note={summary(t)} current={use ? count(use.counts.get(t.no) ?? 0) : t.no === view.chosen && "사용 중"} picked={t.no === picked} onClick={() => pick(t.no)} /></li>)}
            {!rows.length && <EmptyMessage>{query.trim() ? "맞는 템플릿이 없습니다." : "아직 만든 템플릿이 없습니다."}</EmptyMessage>}
          </ul>
          <div className="p-3 pt-2"><Button variant="outline" size="sm" className="w-full" disabled={busy} onClick={() => pick("new")}><Plus />새 템플릿</Button></div>
        </nav>
        {picked === null ? <Middle>{!(use ? use.applied : view.chosen !== null) ? <>
            <p className="font-medium">{NONE}</p>
            <p className="break-keep text-muted-foreground">{use ? `연결된 쇼핑몰 상품 ${use.total}개 모두 머리말·꼬리말을 쓰지 않습니다.` : "이 상품은 머리말·꼬리말을 쓰지 않습니다."}<br />{rows.length ? "왼쪽에서 템플릿을 고르세요." : "‘새 템플릿’을 눌러 만드세요."}</p>
          </> : <p className="break-keep text-muted-foreground">{use ? `쇼핑몰 상품 ${use.total}개 중 ${use.applied}개가 템플릿을 씁니다. 왼쪽에서 고르면 모두 같은 템플릿으로 바꿀 수 있습니다.` : "적용하면 이 상품에서 머리말·꼬리말을 뺍니다. 템플릿은 지우지 않습니다."}</p>}</Middle>
          : picked !== "new" && !template ? <Middle><p role="alert">삭제된 템플릿입니다. 왼쪽에서 다시 골라 주세요.</p></Middle>
          : <Opened key={round} source={source} no={template?.no ?? null}>{(start) => <Editor start={start} mount={mount} send={send} library={library} context={place} disabled={saving} read={read}
              onEdited={() => { setEdited(true); setAsk(null) }} onUploading={setUploading} onError={setError} onOpen={() => setOpened(round)} onLibrary={(insert) => onLibrary(place, insert)} />}</Opened>}
      </div>}
      {view.status === "ready" && <footer className="flex min-h-14 shrink-0 flex-wrap items-center justify-end gap-2 border-t border-table-line px-5 py-3">
        {ask ? <>
          <Alert variant="warning" role="alert"><TriangleAlert aria-hidden /><AlertTitle>{ask.title}</AlertTitle><AlertDescription>{ask.text}</AlertDescription></Alert>
          <Button variant="outline" onClick={() => setAsk(null)}>돌아가기</Button>
          <Button {...confirmFocus} onClick={ask.run}>{ask.action}</Button>
        </> : <>
          <p role={error ? "alert" : "status"} className={cn("min-w-0 flex-1 break-keep", error ? "text-destructive" : "text-muted-foreground")}>
            {error || (saving ? linked ? "템플릿을 적용하는 중입니다. 창을 닫지 마세요." : "템플릿을 저장하는 중입니다." : uploading ? "이미지를 올리는 중입니다." : edited ? "고친 내용은 저장해야 남습니다." : linked ? "적용하면 상품을 저장하지 않아도 연결된 쇼핑몰 상품이 바로 바뀝니다." : "고른 템플릿은 상품을 저장해야 반영됩니다.")}</p>
          <Button variant="outline" disabled={busy} onClick={() => discard(onClose)}>취소</Button>
          {edited && template && <Button variant="outline" disabled={busy} title="지금 템플릿과 다른 상품은 그대로 두고, 고친 내용으로 새 템플릿을 만듭니다." onClick={() => submit(true)}>새 템플릿으로 저장</Button>}
          {picked === "new" || edited ? <Button disabled={busy} aria-busy={saving || undefined} onClick={() => submit(false)}>{saving && <Loader2 className="motion-safe:animate-spin" />}저장하고 적용</Button>
            : linked ? (picked !== null || !!use!.applied) && <Button disabled={busy || !changing || (picked !== null && !template)} aria-busy={saving || undefined} onClick={applyLinked}>
              {saving && <Loader2 className="motion-safe:animate-spin" />}{picked === null ? "모두 빼기" : changing ? `쇼핑몰 상품 ${changing}개에 적용` : "모두 적용됨"}</Button>
            : (picked !== null || view.chosen !== null) && <Button disabled={busy || picked === view.chosen || (picked !== null && !template)} onClick={() => void finish(picked)}>{picked === null ? "이 상품에서 빼기" : "이 상품에 적용"}</Button>}
        </>}
      </footer>}
    </div>
    {preview && <DetailPreview template={preview} body={body.html()} onClose={() => setPreview(null)} />}
  </LayerFrame>
}

const count = (n: number) => n > 0 && `${n}개 적용`

function Row({ template, name, note, current, picked, onClick }: { template?: DetailTemplate; name: string; note: string; /** 지금 쓰고 있다는 표시 */ current?: string | false; picked: boolean; onClick: () => void }) {
  return <ListButton picked={picked} aria-current={picked || undefined} className="w-full gap-2 px-1 py-1" title={name} onClick={onClick}>
    <Thumb template={template} />
    <span className="grid min-w-0 flex-1"><span className="truncate font-medium">{name}</span><span className="truncate text-label text-muted-foreground tabular-nums">{note}</span></span>
    {current && <span className="shrink-0 pr-1 text-label font-medium tabular-nums">{current}</span>}
  </ListButton>
}
function Middle({ children }: { children: ReactNode }) {
  return <div className="grid min-h-0 flex-1 place-content-center justify-items-center gap-3 p-4 text-center">{children}</div>
}

/** 다른 직원이 고쳤을 수 있으므로 편집을 시작할 때 내용을 새로 읽는다. */
function Opened({ source, no, children }: { source: TemplateSource; no: number | null; children: (start: TemplateDraft | null) => ReactNode }) {
  const [state, setState] = useState<{ start: TemplateDraft | null } | { error: string } | null>(no === null ? { start: null } : null)
  const [round, setRound] = useState(0)
  useEffect(() => {
    if (no === null) return
    let live = true
    source.read(no).then((start) => { if (live) setState({ start }) },
      (err) => { if (live) setState({ error: err instanceof Error ? err.message : "템플릿을 불러오지 못했습니다." }) })
    return () => { live = false }
  }, [source, no, round])
  if (!state) return <Middle><p role="status" className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 motion-safe:animate-spin" />불러오는 중입니다.</p></Middle>
  if ("error" in state) return <Middle><p role="alert">{state.error}</p><Button variant="outline" onClick={() => { setState(null); setRound((n) => n + 1) }}><RefreshCw />다시 불러오기</Button></Middle>
  return children(state.start)
}

/** 편집기의 지금 내용과, 편집을 시작한 내용(새 템플릿이면 null) */
type Reader = () => { draft: TemplateDraft; base: TemplateDraft | null }

function Editor({ start: base, mount, send, library, context, disabled, read, onOpen, onEdited, onUploading, onError, onLibrary }: {
  start: TemplateDraft | null
  mount: TemplateEditorMount
  send: ((file: File) => Promise<string>) | null
  library: LibrarySource
  context: LibraryContext
  disabled: boolean
  read: { current: Reader }
  onOpen: () => void
  onEdited: () => void
  onUploading: (busy: boolean) => void
  onError: (message: string) => void
  onLibrary: (insert: (images: LibraryImage[]) => void) => void
}) {
  const start = base ?? NEW
  const [name, setName] = useState(start.name)
  const [type, setType] = useState(start.type)
  const [active, setActive] = useState<Slot>("header")
  const [editors, setEditors] = useState<Partial<Record<Slot, TemplateEditor>>>({})
  const hosts = useRef<Partial<Record<Slot, HTMLDivElement | null>>>({})
  const live = useRef<Partial<Record<Slot, TemplateEditor>>>({})
  const call = useRef({ onOpen, onEdited, onUploading, onError })
  useEffect(() => { call.current = { onOpen, onEdited, onUploading, onError } })
  useEffect(() => {
    read.current = () => ({ base, draft: { name: name.trim(), type, header: live.current.header?.html() ?? start.header, footer: live.current.footer?.html() ?? start.footer } })
  })
  const [uploads] = useState(() => send && Object.fromEntries(SLOTS.map((slot) => [slot, createImageUpload(send, (html) => live.current[slot]!.insertHtml(html))])) as Record<Slot, ImageUpload> | null)

  useEffect(() => {
    for (const slot of SLOTS) live.current[slot] = mount(hosts.current[slot]!, {
      label: SLOT[slot], html: start[slot],
      changed: () => call.current.onEdited(),
      focused: () => setActive(slot),
      files: (files) => void uploads?.[slot].add(files),
    })
    const watch = () => {
      const views = SLOTS.map((slot) => uploads![slot].view())
      call.current.onUploading(views.some((v) => v.busy))
      const failed = views.flatMap((v) => v.busy ? [] : v.failed)
      if (failed.length) call.current.onError(`${failed.length}장을 올리지 못했습니다. ${failed[0].message}`)
    }
    const off = uploads ? SLOTS.map((slot) => uploads[slot].subscribe(watch)) : []
    setEditors({ ...live.current })
    call.current.onOpen()
    return () => {
      for (const stop of off) stop()
      for (const slot of SLOTS) live.current[slot]?.dispose()
      live.current = {}
      setEditors({})
    }
  }, [mount, start, uploads])

  const body = editors[active]
  return <>
    <div className="flex min-w-0 flex-1 flex-col gap-3 p-4" inert={disabled}>
      <div className="flex shrink-0 items-center gap-2">
        <Input className="min-w-0 flex-1" value={name} onChange={(e) => { setName(e.target.value); onEdited() }} placeholder="템플릿 이름" aria-label="템플릿 이름" autoComplete="off" />
        <Select value={type} onValueChange={(next) => { setType(next); onEdited() }}>
          <SelectTrigger className="w-28" aria-label="템플릿 유형"><SelectValue /></SelectTrigger>
          <SelectContent>{TEMPLATE_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="flex min-h-0 flex-1 gap-3">{SLOTS.map((slot) => <section key={slot} aria-label={SLOT[slot]} className="flex min-w-0 flex-1 flex-col">
        <h3 className="flex shrink-0 items-center gap-2 pb-1 font-medium">{SLOT[slot]}{slot === active && <span className="text-label font-normal text-muted-foreground">이미지가 여기에 들어갑니다</span>}</h3>
        <div ref={(node) => { hosts.current[slot] = node }} onFocusCapture={() => setActive(slot)} onPointerDownCapture={() => setActive(slot)}
          className={cn("relative min-h-0 flex-1 overflow-hidden rounded-lg border border-border", slot === active && "border-foreground")} />
      </section>)}</div>
    </div>
    <div className="shrink-0 py-4 pr-4" inert={disabled}>
      {body && <ImageDrawer key={active} name={SLOT[active]} source={library} upload={uploads?.[active] ?? null} body={body} context={context}
        onLibrary={() => onLibrary((images) => {
          try { body.insert(images) } catch (err) { onError(err instanceof Error ? err.message : "이미지를 넣지 못했습니다.") }
        })} />}
    </div>
  </>
}

const WIDTH = 860
/** 스크립트를 막은 틀에 상세설명 HTML을 그린다. 폭을 정하지 않으면 쇼핑몰과 비슷한 폭으로 그린다. */
export function HtmlFrame({ html, title, width = WIDTH }: { html: string; title: string; width?: number | string }) {
  const [height, setHeight] = useState(0)
  // allow-same-origin은 높이를 재는 데만 쓴다. allow-scripts가 없어 안의 스크립트는 실행되지 않는다.
  return <iframe title={title} tabIndex={-1} sandbox="allow-same-origin" className="pointer-events-none block shrink-0 border-0 bg-card" style={{ width, height }}
    srcDoc={`<!doctype html><style>body{margin:0;display:flow-root;font:14px/24px sans-serif;color:#18181b}img{max-width:100%}</style>${html}`}
    onLoad={(e) => setHeight(e.currentTarget.contentDocument?.body.offsetHeight ?? 0)} />
}

/** 머리말, 본문, 꼬리말을 쇼핑몰에 나가는 순서로 이어 본다. */
function DetailPreview({ template, body, onClose }: { template: TemplateDraft; body: string; onClose: () => void }) {
  const parts = [["머리말", template.header], ["본문", body], ["꼬리말", template.footer]] as const
  return <DialogFrame label="본문과 이어서 보기" className="w-[984px]" outside onClose={onClose}>
    <div className="flex h-[calc(100vh-64px)] flex-col">
      <header className="flex shrink-0 items-center gap-3 py-3 pr-3 pl-5">
        <div className="min-w-0 flex-1"><h2 className="text-title font-semibold">본문과 이어서 보기</h2><p className="truncate text-muted-foreground">쇼핑몰에서는 글꼴과 폭이 다를 수 있습니다.</p></div>
        <Button variant="ghost" size="icon" aria-label="닫기" onClick={onClose}><X /></Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto bg-muted px-5 py-4">
        {parts.map(([label, html]) => <section key={label} aria-label={label} className="flex gap-3">
          <h3 className="w-12 shrink-0 pt-1 text-right text-label font-medium text-muted-foreground">{label}</h3>
          {templatePart(html) ? <HtmlFrame html={html} title={label} /> : <p className="py-1 text-label text-muted-foreground">없음</p>}
        </section>)}
      </div>
    </div>
  </DialogFrame>
}
