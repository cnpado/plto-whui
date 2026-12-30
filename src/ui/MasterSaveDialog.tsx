/*
 * 마스터상품을 저장할 때 연결된 쇼핑몰 상품에도 저장할지 정하는 창. ERP의 「마스터 상품 수정」 창 대신 뜬다(bridge/modal-takeover).
 * 이번에 수정한 항목만 골라 두어, 손대지 않은 쇼핑몰별 상품명이나 가격이 함께 덮이지 않게 한다.
 */
import { useEffect, useId, useState } from "react"
import { Loader2 } from "@/components/icons"
import { masterItems, type MasterChanges, type MasterItem, type MasterShop } from "@/bridge/master-save"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { RadioGroup, RadioItem } from "@/components/ui/radio-item"
import { parseNick } from "@/lib/corp"
import { formatCount } from "@/lib/utils"
import { CorpChip } from "./CorpChip"
import { DialogFrame } from "./DialogFrame"
import { DialogTitle } from "./DialogTitle"

const toggled = (set: Set<string>, id: string) => {
  const next = new Set(set)
  if (!next.delete(id)) next.add(id)
  return next
}

function ItemList({ items, picked, toggle }: { items: MasterItem[]; picked: Set<string>; toggle: (value: string) => void }) {
  return <div className="grid grid-cols-3 gap-x-4">
    {items.map((i) => <label key={i.value} className="flex min-h-8 cursor-pointer items-center gap-2">
      <Checkbox checked={picked.has(i.value)} onCheckedChange={() => toggle(i.value)} />
      <span className="min-w-0 break-keep">{i.label}</span>
    </label>)}
  </div>
}

export function MasterSaveDialog({ name, changes, depot, load, finish, close }: {
  /** 저장할 마스터 상품명 */
  name: string
  changes: MasterChanges
  depot: boolean
  load: () => Promise<MasterShop[]>
  /** 고른 쇼핑몰이 없으면 마스터상품만 저장한다. */
  finish: (choice: { shops: MasterShop[]; items: string[] } | null) => void
  close: () => void
}) {
  const id = useId()
  const [together, setTogether] = useState(false)
  const [items, setItems] = useState(() => new Set(changes.items))
  const [more, setMore] = useState(changes.unsure || !changes.items.length)
  const [shops, setShops] = useState<MasterShop[] | "loading" | "failed">("loading")
  const [picked, setPicked] = useState(new Set<string>())
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let live = true
    load().then((list) => {
      if (!live) return
      setShops(list)
      setPicked(new Set(list.map((s) => s.id)))
    }, () => { if (live) setShops("failed") })
    return () => { live = false }
    // 다시 시도할 때만 다시 부른다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt])

  const groups = masterItems(depot)
  const all = groups.flatMap((g) => g.items)
  const mine = all.filter((i) => changes.items.includes(i.value))
  const rest = groups.map((g) => ({ ...g, items: g.items.filter((i) => !changes.items.includes(i.value)) })).filter((g) => g.items.length)
  const restCount = rest.reduce((n, g) => n + g.items.length, 0)
  const list = Array.isArray(shops) ? shops : []
  const chosen = list.filter((s) => picked.has(s.id))
  const missing = !together ? "" : !items.size ? "함께 저장할 항목을 골라 주세요." : Array.isArray(shops) && !chosen.length ? "저장할 쇼핑몰을 골라 주세요." : ""
  const ready = !together || (chosen.length > 0 && items.size > 0)
  const toggleItem = (value: string) => setItems((prev) => toggled(prev, value))
  const optionByCategory = items.has("opt") && chosen.some((s) => s.categoryOption)
  const optionSkipped = items.has("opt") ? chosen.filter((s) => s.fixedOption).length : 0

  return <DialogFrame label="마스터상품 저장" onClose={close} className="w-[600px]">
    <form className="flex max-h-[80vh] flex-col" onSubmit={(e) => {
      e.preventDefault()
      if (ready) finish(together ? { shops: chosen, items: all.map((i) => i.value).filter((v) => items.has(v)) } : null)
    }}>
      <DialogTitle title="마스터상품 저장" onClose={close} />
      <div className="flex min-h-0 flex-col gap-6 overflow-y-auto px-5 pb-5">
        <RadioGroup aria-label="저장할 범위">
          <RadioItem checked={!together} onSelect={() => setTogether(false)}>마스터상품만 저장합니다</RadioItem>
          <RadioItem checked={together} onSelect={() => setTogether(true)}>연결된 쇼핑몰 상품에도 함께 저장합니다</RadioItem>
        </RadioGroup>

        {together && <>
          <section aria-labelledby={id + "items"} className="flex flex-col gap-2">
            <h3 id={id + "items"} className="font-semibold">함께 저장할 항목</h3>
            {mine.length > 0 && <>
              <p className="text-label text-muted-foreground">이번에 수정한 항목</p>
              <ItemList items={mine} picked={items} toggle={toggleItem} />
            </>}
            {changes.unsure
              ? <p className="text-label text-muted-foreground">버튼으로 바꾼 내용은 자동으로 고르지 못합니다. 아래에서 수정한 항목을 확인해 주세요.</p>
              : !mine.length && <p className="text-label text-muted-foreground">골라 둔 항목이 없습니다. 쇼핑몰 상품에도 저장할 항목을 골라 주세요.</p>}
            {changes.other.length > 0 && <p className="text-label text-muted-foreground">고를 수 없는 수정 항목: {changes.other.join(", ")}</p>}
            {more ? rest.map((g) => <div key={g.title}>
              <p className="text-label text-muted-foreground">{g.title}</p>
              <ItemList items={g.items} picked={items} toggle={toggleItem} />
            </div>) : <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setMore(true)}>다른 항목 {restCount}개 보기</Button>}
          </section>

          <section aria-labelledby={id + "shops"} className="flex flex-col gap-2">
            <h3 id={id + "shops"} className="font-semibold">쇼핑몰 상품</h3>
            {shops === "loading" && <p role="status" className="flex h-8 items-center gap-2 text-muted-foreground">
              <Loader2 className="size-4 motion-safe:animate-spin" />쇼핑몰 상품을 불러오는 중…
            </p>}
            {shops === "failed" && <div className="flex items-center gap-3">
              <p role="alert" className="text-danger-fg">쇼핑몰 상품을 불러오지 못했습니다.</p>
              <Button type="button" variant="outline" size="sm" onClick={() => { setShops("loading"); setAttempt((n) => n + 1) }}>다시 시도</Button>
            </div>}
            {Array.isArray(shops) && !list.length && <p className="text-muted-foreground">연결된 쇼핑몰 상품이 없습니다.</p>}
            {list.length > 0 && <>
              <label className="flex h-8 cursor-pointer items-center gap-2 self-start">
                <Checkbox checked={chosen.length === list.length ? true : chosen.length ? "indeterminate" : false}
                  onCheckedChange={() => setPicked(new Set(chosen.length === list.length ? [] : list.map((s) => s.id)))} />
                모두 선택 <span className="text-muted-foreground tabular-nums">{formatCount(chosen.length)} / {formatCount(list.length)}</span>
              </label>
              <div className="grid grid-cols-2 gap-x-4 border-t border-table-line pt-2">
                {list.map((s) => {
                  const { corp, alias } = parseNick(s.nick)
                  return <label key={s.id} className="flex h-8 min-w-0 cursor-pointer items-center gap-2">
                    <Checkbox checked={picked.has(s.id)} onCheckedChange={() => setPicked((prev) => toggled(prev, s.id))} />
                    {corp && <CorpChip corp={corp} />}
                    <span className="shrink-0">{s.shop}{s.type && ` ${s.type}`}</span>
                    <span className="min-w-0 flex-1 truncate text-muted-foreground" title={alias}>{alias}</span>
                    {s.fixedOption && items.has("opt") && <span className="shrink-0 text-label text-muted-foreground">옵션 제외</span>}
                  </label>
                })}
              </div>
            </>}
          </section>
        </>}
      </div>
      <footer className="face-panel flex shrink-0 flex-col gap-3 rounded-b-lg bg-background px-5 py-3">
        {together && items.has("shop_sale_name") && <Alert variant="warning"><AlertDescription>
          고른 쇼핑몰의 상품명이 모두 「{name}」(으)로 바뀝니다. 쇼핑몰마다 다르게 적은 상품명은 남지 않습니다.
        </AlertDescription></Alert>}
        {together && optionSkipped > 0 && <p className="text-label text-muted-foreground">
          「옵션 제외」로 표시한 {formatCount(optionSkipped)}개는 옵션이 바뀌지 않습니다. 스마트스토어 간편옵션과 해외 상품의 옵션도 바뀌지 않습니다.
        </p>}
        {together && optionByCategory && <p className="text-label text-muted-foreground">
          옥션·지마켓은 옵션명을 직접 입력할 수 없는 카테고리이면 옵션이 바뀌지 않습니다. 저장한 뒤 확인해 주세요.
        </p>}
        {changes.category && <p className="text-label text-muted-foreground">수정한 카테고리는 연결된 쇼핑몰 상품에도 적용됩니다. 단일·해외 상품과 카테고리를 따로 정한 상품은 제외됩니다.</p>}
        <div className="flex items-center justify-end gap-2">
          {missing && <p className="mr-auto text-label text-muted-foreground">{missing}</p>}
          <Button type="button" variant="outline" onClick={close}>취소</Button>
          <Button type="submit" disabled={!ready}>{together && chosen.length > 0 ? `쇼핑몰 상품 ${formatCount(chosen.length)}개 함께 저장` : "마스터상품 저장"}</Button>
        </div>
      </footer>
    </form>
  </DialogFrame>
}
