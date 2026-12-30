/**
 * 상품을 등록할 때 옆에 두고 보는 참고 상품 패널.
 * 같은 브랜드의 상품명 형식과, 참고 상품에서 값을 채운 항목을 지금 단계에 맞춰 보여 준다.
 * 시안(previews/product-reference-frame.jsx)에서만 쓴다. 아직 플토 화면에 연결하지 않았다.
 */
import { useId, useState } from "react"
import { ArrowLeft, Check, Loader2, PanelRightClose, Search } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { Input } from "@/components/ui/input"
import { ListButton } from "@/components/ui/list-button"

export type ReferenceItem = { id: string; name: string; shop: string; code: string; image: string }
export type ReferenceField = {
  id: string
  label: string
  step: string
  value: string
  /** 상품마다 달라야 해서 보여 주기만 하는 값(판매자관리코드, 바코드, SKU 매칭) */
  fixed?: boolean
}
export type Reference = ReferenceItem & { brand: string; fields: ReferenceField[]; names: string[]; images: string[]; detail: string[] }

type Values = Record<string, string>
const NAME = "name"

function Thumb({ src }: { src: string }) {
  return <img src={src} alt="" className="size-10 shrink-0 rounded-sm object-cover" />
}

function Heading({ id, children }: { id: string; children: string }) {
  return <h3 id={id} className="min-w-0 flex-1 text-table font-semibold">{children}</h3>
}

function Finder({ recent, search, failed, onPick, onBack }: {
  recent: ReferenceItem[]
  /** null이면 찾는 중 */
  search: (word: string) => ReferenceItem[] | null
  failed?: () => void
  onPick: (id: string) => void
  onBack?: () => void
}) {
  const [word, setWord] = useState("")
  const title = useId()
  const items = word.trim() ? search(word.trim()) : recent
  return <>
    <div className="flex shrink-0 gap-2 px-4 pb-3">
      {onBack && <Button variant="ghost" size="icon" aria-label="참고 상품으로 돌아가기" onClick={onBack}><ArrowLeft /></Button>}
      <label className="relative min-w-0 flex-1">
        <Search aria-hidden className="pointer-events-none absolute top-2 left-3 size-4 text-muted-foreground" />
        <Input aria-label="참고 상품 찾기" placeholder="상품명, 상품코드, 브랜드" className="pl-9" value={word} onChange={e => setWord(e.target.value)} />
      </label>
    </div>
    <section aria-labelledby={title} className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
      <div className="mb-2 flex"><Heading id={title}>{word.trim() ? "찾은 상품" : "최근에 참고한 상품"}</Heading></div>
      {failed
        ? <div role="alert" className="flex flex-col items-center gap-2 py-6 text-center">
            <p>참고 상품을 불러오지 못했습니다. 입력한 내용은 그대로 있습니다.</p>
            <Button variant="outline" size="sm" onClick={failed}>다시 불러오기</Button>
          </div>
        : !items ? <p role="status" className="flex items-center justify-center gap-2 py-6 text-muted-foreground"><Loader2 className="size-4 motion-safe:animate-spin" />상품을 불러오는 중…</p>
        : !items.length ? <EmptyMessage>{word.trim() ? `‘${word.trim()}’에 맞는 상품이 없습니다.` : "상품명이나 코드로 참고할 상품을 찾아 주세요."}</EmptyMessage>
        : <div className="flex flex-col gap-1">{items.map(item =>
            <ListButton key={item.id} className="gap-3" onClick={() => onPick(item.id)}>
              <Thumb src={item.image} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-table font-medium">{item.name}</span>
                <span className="block truncate text-label text-muted-foreground">{item.shop} · {item.code}</span>
              </span>
            </ListButton>)}
          </div>}
    </section>
  </>
}

export function ProductReference({ reference, recent, search, failed, step, values, message, onPick, onFill, onJump, onUndo, onCollapse }: {
  reference: Reference | null
  recent: ReferenceItem[]
  search: (word: string) => ReferenceItem[] | null
  /** 불러오지 못했을 때 다시 부르기 */
  failed?: () => void
  step: string
  values: Values
  /** 방금 넣은 결과. 되돌리기와 함께 아래에 보인다. */
  message?: string
  onPick: (id: string) => void
  onFill: (values: Values, message: string) => void
  onJump: (id: string) => void
  onUndo: () => void
  onCollapse: () => void
}) {
  const [finding, setFinding] = useState(false)
  const id = useId()
  const fields = reference?.fields.filter(f => f.step === step) ?? []
  const open = fields.filter(f => !f.fixed)
  const blank = open.filter(f => !values[f.id])
  const done = open.filter(f => values[f.id])
  const fixed = fields.filter(f => f.fixed)
  const row = (field: ReferenceField) => {
    const mine = values[field.id]
    return <li key={field.id} className="flex items-center gap-2">
      <ListButton className="h-8 flex-1 py-1" title={`${field.label}: ${field.value}`} aria-label={`${field.label} 입력칸으로 이동, 참고 값 ${field.value}`} onClick={() => onJump(field.id)}>
        <span className="w-24 shrink-0 truncate text-muted-foreground">{field.label}</span>
        <span className="min-w-0 flex-1 truncate">{field.value}</span>
      </ListButton>
      {!field.fixed && (!mine
        ? <Button variant="outline" size="xs" aria-label={`${field.label} 넣기`} onClick={() => onFill({ [field.id]: field.value }, `${field.label} 항목을 넣었습니다.`)}>넣기</Button>
        : <span className="flex w-10 shrink-0 justify-center text-label text-muted-foreground">{mine === field.value ? <Check role="img" aria-label="참고 상품과 같음" className="size-4" /> : "다름"}</span>)}
    </li>
  }
  const group = (key: string, title: string, items: ReferenceField[], note?: string) => items.length > 0 &&
    <section aria-labelledby={id + key}>
      <div className="mb-2 flex min-h-6 items-center gap-2">
        <Heading id={id + key}>{title}</Heading>
        {key === "blank" && items.length > 1 && <Button variant="outline" size="xs"
          onClick={() => onFill(Object.fromEntries(items.map(f => [f.id, f.value])), `빈 항목 ${items.length}개를 넣었습니다.`)}>빈 항목 {items.length}개 넣기</Button>}
      </div>
      {note && <p className="mb-2 text-label text-muted-foreground">{note}</p>}
      <ul className="-mx-2 flex flex-col">{items.map(row)}</ul>
    </section>

  return <aside aria-label="참고 상품" className="face-panel flex h-full min-h-0 flex-col bg-background text-table text-foreground">
    <header className="flex shrink-0 items-center gap-2 py-3 pr-3 pl-4">
      <h2 className="flex-1 text-body font-semibold">참고 상품</h2>
      <Button variant="ghost" size="icon-sm" aria-label="참고 상품 접기" title="참고 상품 접기" onClick={onCollapse}><PanelRightClose /></Button>
    </header>
    {!reference || finding
      ? <Finder recent={recent} search={search} failed={failed} onBack={reference ? () => setFinding(false) : undefined} onPick={next => { onPick(next); setFinding(false) }} />
      : <>
        <div className="flex shrink-0 items-center gap-3 px-4 pb-4">
          <Thumb src={reference.image} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium" title={reference.name}>{reference.name}</p>
            <p className="truncate text-label text-muted-foreground">{reference.shop} · {reference.code}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setFinding(true)}>바꾸기</Button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4">
          {step === "info" && <section aria-labelledby={id + "names"}>
            <div className="mb-2 flex min-h-6 items-center"><Heading id={id + "names"}>{`${reference.brand} 상품명`}</Heading></div>
            <ul className="-mx-2 flex flex-col">{reference.names.map(name => <li key={name} className="flex items-start gap-2 px-2 py-1">
              <span className="min-w-0 flex-1 break-words">{name}</span>
              {values[NAME] === name
                ? <span className="flex h-6 w-10 shrink-0 items-center justify-center text-muted-foreground"><Check role="img" aria-label="넣은 상품명" className="size-4" /></span>
                : <Button variant="outline" size="xs" aria-label={`상품명에 ${name} 넣기`} onClick={() => onFill({ [NAME]: name }, "상품명을 넣었습니다. 다른 부분만 고쳐 주세요.")}>넣기</Button>}
            </li>)}</ul>
          </section>}
          {step === "image" && <section aria-labelledby={id + "images"}>
            <div className="mb-2 flex"><Heading id={id + "images"}>{`이미지 ${reference.images.length}장`}</Heading></div>
            <ol className="grid grid-cols-2 gap-2">{reference.images.map((src, i) => <li key={i}>
              <img src={src} alt={`참고 상품 이미지 ${i + 1}`} className="w-full rounded-sm" />
              <p className="mt-1 text-label text-muted-foreground">{i ? `추가 이미지 ${i}` : "대표 이미지"}</p>
            </li>)}</ol>
          </section>}
          {step === "detail" && <section aria-labelledby={id + "detail"}>
            <div className="mb-2 flex"><Heading id={id + "detail"}>상세설명</Heading></div>
            <div className="overflow-hidden rounded-md">{reference.detail.map((src, i) => <img key={i} src={src} alt={`상세설명 ${i + 1}번째 부분`} className="block w-full" />)}</div>
          </section>}
          {group("blank", "아직 비어 있는 항목", blank)}
          {group("done", "채운 항목", done)}
          {group("fixed", "직접 적을 항목", fixed, "상품마다 달라야 해서 넣을 수 없습니다.")}
        </div>
        {message && <footer role="status" className="flex shrink-0 items-center gap-2 border-t border-border py-2 pr-3 pl-4">
          <span className="min-w-0 flex-1">{message}</span>
          <Button variant="outline" size="sm" onClick={onUndo}>되돌리기</Button>
        </footer>}
      </>}
  </aside>
}
