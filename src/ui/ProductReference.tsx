/**
 * 상품을 등록할 때 옆에 두고 보는 참고 상품 패널.
 * 같은 브랜드의 상품명 형식과, 참고 상품에서 값을 채운 항목을 지금 단계에 맞춰 보여 준다.
 * 상품을 찾고 양식에 넣는 일은 ReferenceSource(bridge/product-reference.ts)가 한다.
 */
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react"
import { ArrowLeft, Check, Loader2, PanelRightClose, Search } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { Input } from "@/components/ui/input"
import { ListButton } from "@/components/ui/list-button"
import { NAME, splitFields, type Reference, type ReferenceField, type ReferenceItem, type ReferenceSource } from "@/lib/product-reference"
import { HtmlFrame } from "./DetailTemplate"

const CATEGORY_TAB = 1
const INFO = 2
const IMAGE = 3
const DETAIL = 4
const SEARCH_DELAY = 300

function Thumb({ src }: { src: string }) {
  return src ? <img src={src} alt="" className="size-10 shrink-0 rounded-sm object-cover" /> : <span aria-hidden className="size-10 shrink-0 rounded-sm bg-field" />
}

function Heading({ id, children }: { id: string; children: string }) {
  return <h3 id={id} className="min-w-0 flex-1 text-table font-semibold">{children}</h3>
}

function Loading() {
  return <p role="status" className="flex items-center justify-center gap-2 py-6 text-muted-foreground"><Loader2 className="size-4 motion-safe:animate-spin" />상품을 불러오는 중…</p>
}

function Failed({ retry }: { retry: () => void }) {
  return <div role="alert" className="flex flex-col items-center gap-2 px-4 py-6 text-center">
    <p>참고 상품을 불러오지 못했습니다. 입력한 내용은 그대로 있습니다.</p>
    <Button variant="outline" size="sm" onClick={retry}>다시 불러오기</Button>
  </div>
}

function Finder({ source, onPick, onBack }: { source: ReferenceSource; onPick: (item: ReferenceItem) => void; onBack?: () => void }) {
  const [word, setWord] = useState("")
  const [recent] = useState(() => source.recent())
  const [found, setFound] = useState<ReferenceItem[] | "failed" | null>(null)
  const [turn, setTurn] = useState(0)
  const title = useId()
  const key = word.trim()
  const known = !key && recent.length > 0
  useEffect(() => {
    if (known) return
    let live = true
    setFound(null)
    const timer = window.setTimeout(() => {
      source.search(key).then((items) => { if (live) setFound(items) }, () => { if (live) setFound("failed") })
    }, key ? SEARCH_DELAY : 0)
    return () => { live = false; window.clearTimeout(timer) }
  }, [source, key, known, turn])
  const items = known ? recent : found
  return <>
    <div className="flex shrink-0 gap-2 px-4 pb-3">
      {onBack && <Button variant="ghost" size="icon" aria-label="참고 상품으로 돌아가기" onClick={onBack}><ArrowLeft /></Button>}
      <label className="relative min-w-0 flex-1">
        <Search aria-hidden className="pointer-events-none absolute top-2 left-3 size-4 text-muted-foreground" />
        <Input aria-label="참고 상품 찾기" placeholder="상품명, 상품코드, 브랜드" className="pl-9" value={word} onChange={(e) => setWord(e.target.value)} />
      </label>
    </div>
    <section aria-labelledby={title} className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
      <div className="mb-2 flex"><Heading id={title}>{key ? "찾은 상품" : known ? "최근에 참고한 상품" : "최근에 등록한 상품"}</Heading></div>
      {items === "failed" ? <Failed retry={() => setTurn(turn + 1)} />
        : !items ? <Loading />
        : !items.length ? <EmptyMessage>{key ? `‘${key}’에 맞는 상품이 없습니다.` : "등록한 상품이 없습니다."}</EmptyMessage>
        : <div className="flex flex-col gap-1">{items.map((item) =>
            <ListButton key={item.id} className="gap-3" onClick={() => onPick(item)}>
              <Thumb src={item.image} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-table font-medium">{item.name}</span>
                <span className="block truncate text-label text-muted-foreground">{[item.shop, item.code].filter(Boolean).join(" · ")}</span>
              </span>
            </ListButton>)}
          </div>}
    </section>
  </>
}

/** 방금 넣은 결과. after는 넣은 직후의 값이라, 그 뒤에 고치면 되돌리기를 거둔다. */
type Result = { text: string; undo?: () => void; after: Record<string, string> }

export function ProductReference({ source, tab, disabled, onJump, onOpen, onCollapse }: {
  source: ReferenceSource
  /** 지금 등록 단계(플토 탭 번호) */
  tab: number
  /** 등록하는 중이라 값을 바꿀 수 없음 */
  disabled?: boolean
  onJump: (id: string) => void
  onOpen: () => void
  onCollapse: () => void
}) {
  const values = useSyncExternalStore(source.subscribe, source.view)
  const [reference, setReference] = useState<Reference | null>(null)
  const [picked, setPicked] = useState<{ item: ReferenceItem; failed?: boolean } | null>(null)
  const [finding, setFinding] = useState(false)
  const [working, setWorking] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const turn = useRef(0)
  const id = useId()

  const pick = (item: ReferenceItem) => {
    const mine = ++turn.current
    setPicked({ item })
    setFinding(false)
    setResult(null)
    source.load(item).then((next) => {
      if (mine !== turn.current) return
      setReference(next)
      setPicked(null)
    }, () => { if (mine === turn.current) setPicked({ item, failed: true }) })
  }
  const latest = useRef({ pick, onOpen })
  latest.current = { pick, onOpen }
  useEffect(() => source.onRequest((item) => { latest.current.onOpen(); latest.current.pick(item) }), [source])
  useEffect(() => () => { turn.current++ }, [])

  const blocked = disabled || working
  const done = (ids: string[], text: string, undo?: () => void) =>
    setResult({ text, undo, after: Object.fromEntries(ids.map((key) => [key, source.view()[key]])) })
  const fill = async (ids: string[], text: string) => {
    if (!reference || blocked) return
    setWorking(true)
    try {
      const filled = await source.fill(reference, ids)
      if (filled) done(ids, text, filled.undo)
      else done([], "값을 넣지 못했습니다. 입력칸에서 직접 골라 주세요.")
    } catch { done([], "값을 넣지 못했습니다. 입력칸에서 직접 골라 주세요.") } finally { setWorking(false) }
  }
  const rename = (name: string) => done([NAME], "상품명을 넣었습니다. 다른 부분만 고쳐 주세요.", source.rename(name).undo)
  const undoable = result?.undo && !blocked && Object.entries(result.after).every(([key, value]) => source.view()[key] === value)

  const row = (field: ReferenceField) => {
    const mine = values[field.id]
    return <li key={field.id} className="flex items-center gap-2">
      <ListButton className="h-8 flex-1 py-1" title={`${field.label}: ${field.value}`} aria-label={`${field.label} 입력칸으로 이동, 참고 값 ${field.value}`} onClick={() => onJump(field.id)}>
        <span className="w-24 shrink-0 truncate text-muted-foreground">{field.label}</span>
        <span className="min-w-0 flex-1 truncate">{field.value}</span>
      </ListButton>
      {!field.fixed && (!mine
        ? <Button variant="outline" size="xs" disabled={blocked} aria-label={`${field.label} 넣기`} onClick={() => fill([field.id], `${field.label} 항목을 넣었습니다.`)}>넣기</Button>
        : <span className="flex w-10 shrink-0 justify-center text-label text-muted-foreground">{mine === field.value ? <Check role="img" aria-label="참고 상품과 같음" className="size-4" /> : "다름"}</span>)}
    </li>
  }
  const group = (key: string, title: string, items: ReferenceField[], note?: string) => items.length > 0 &&
    <section aria-labelledby={id + key}>
      <div className="mb-2 flex min-h-6 items-center gap-2">
        <Heading id={id + key}>{title}</Heading>
        {key === "blank" && items.length > 1 && <Button variant="outline" size="xs" disabled={blocked}
          onClick={() => fill(items.map((f) => f.id), `빈 항목 ${items.length}개를 넣었습니다.`)}>빈 항목 {items.length}개 넣기</Button>}
      </div>
      {note && <p className="mb-2 text-label text-muted-foreground">{note}</p>}
      <ul className="-mx-2 flex flex-col">{items.map(row)}</ul>
    </section>

  const body = () => {
    if (!reference) return null
    const { blank, done: same, fixed } = splitFields(reference.fields, tab, values)
    const none = !blank.length && !same.length && !fixed.length
    return <>
      {tab === INFO && <section aria-labelledby={id + "names"}>
        <div className="mb-2 flex min-h-6 items-center"><Heading id={id + "names"}>{reference.brand ? `${reference.brand} 상품명` : "상품명"}</Heading></div>
        <ul className="-mx-2 flex flex-col">{reference.names.map((name) => <li key={name} className="flex items-start gap-2 py-1 pl-2">
          <span className="min-w-0 flex-1 break-words">{name}</span>
          {values[NAME] === name
            ? <span className="flex h-6 w-10 shrink-0 items-center justify-center text-muted-foreground"><Check role="img" aria-label="넣은 상품명" className="size-4" /></span>
            : <Button variant="outline" size="xs" disabled={blocked} aria-label={`상품명에 ${name} 넣기`} onClick={() => rename(name)}>넣기</Button>}
        </li>)}</ul>
      </section>}
      {tab === IMAGE && (reference.images.length ? <section aria-labelledby={id + "images"}>
        <div className="mb-2 flex"><Heading id={id + "images"}>{`이미지 ${reference.images.length}장`}</Heading></div>
        <ol className="grid grid-cols-2 gap-2">{reference.images.map((src, i) => <li key={src + i}>
          <img src={src} alt={`참고 상품 이미지 ${i + 1}`} loading="lazy" className="w-full rounded-sm" />
          <p className="mt-1 text-label text-muted-foreground">{i ? `추가 이미지 ${i}` : "대표 이미지"}</p>
        </li>)}</ol>
      </section> : <EmptyMessage>등록한 이미지가 없습니다.</EmptyMessage>)}
      {tab === DETAIL && (reference.detail ? <section aria-labelledby={id + "detail"}>
        <div className="mb-2 flex"><Heading id={id + "detail"}>상세설명</Heading></div>
        <div className="overflow-hidden rounded-md"><HtmlFrame key={reference.id} html={reference.detail} title="참고 상품의 상세설명" width="100%" /></div>
      </section> : <EmptyMessage>등록한 상세설명이 없습니다.</EmptyMessage>)}
      {group("blank", "아직 비어 있는 항목", blank)}
      {group("done", "채운 항목", same)}
      {group("fixed", "직접 적을 항목", fixed, "상품마다 다르거나 따로 골라야 해서 넣을 수 없습니다.")}
      {none && tab === CATEGORY_TAB && <EmptyMessage>참고 상품에 카테고리 템플릿이 없습니다.</EmptyMessage>}
      {none && tab > DETAIL && <EmptyMessage>고른 쇼핑몰에 맞는 템플릿이 참고 상품에 없습니다.</EmptyMessage>}
    </>
  }

  return <aside aria-label="참고 상품" className="face-panel flex h-full min-h-0 flex-col bg-background text-table text-foreground">
    <header className="flex shrink-0 items-center gap-2 py-3 pr-3 pl-4">
      <h2 className="flex-1 text-body font-semibold">참고 상품</h2>
      <Button variant="ghost" size="icon-sm" aria-label="참고 상품 접기" title="참고 상품 접기" onClick={onCollapse}><PanelRightClose /></Button>
    </header>
    {finding || !reference && !picked
      ? <Finder source={source} onBack={reference || picked ? () => setFinding(false) : undefined} onPick={pick} />
      : <>
        <div className="flex shrink-0 items-center gap-3 px-4 pb-4">
          <Thumb src={(picked?.item ?? reference!).image} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium" title={(picked?.item ?? reference!).name}>{(picked?.item ?? reference!).name}</p>
            <p className="truncate text-label text-muted-foreground">{[(picked?.item ?? reference!).shop, (picked?.item ?? reference!).code].filter(Boolean).join(" · ")}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setFinding(true)}>바꾸기</Button>
        </div>
        {picked ? picked.failed ? <Failed retry={() => pick(picked.item)} /> : <Loading />
          : <div key={tab} className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4">{body()}</div>}
        {result && !picked && <footer role="status" className="flex shrink-0 items-center gap-2 border-t border-border py-2 pr-3 pl-4">
          <span className="min-w-0 flex-1">{result.text}</span>
          {undoable && <Button variant="outline" size="sm" onClick={() => { result.undo!(); setResult(null) }}>되돌리기</Button>}
        </footer>}
      </>}
  </aside>
}
