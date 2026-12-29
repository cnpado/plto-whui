import { Button } from "@/components/ui/button"
import { useMemo, useState, useSyncExternalStore } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { EmptyMessage } from "@/components/ui/empty-message"
import { Input } from "@/components/ui/input"
import { GripVertical, Pin } from "@/components/icons"
import { workTabKey } from "@/bridge/erp-shell"
import type { ErpColumn, ErpRow } from "@/bridge/erp-grid"
import { arrange, defaults, productDefaults, skuDefaults, parseLayout, relocate, type Layout } from "@/lib/order-layout"
import { cn } from "@/lib/utils"

const event = "whui:order-layout"
const memory = new Map<string,string>()
function subscribe(fn: () => void) {
  window.addEventListener(event, fn)
  window.addEventListener("storage", fn)
  return () => {
    window.removeEventListener(event, fn)
    window.removeEventListener("storage", fn)
  }
}

export function useOrderLayout(enabled: boolean, source: ErpColumn[], product: "products" | "sku" | null, rows: ErpRow[]) {
  const account = enabled ? workTabKey("columns") : undefined
  const key = product && account ? account + ":" + product : account
  const session = key ?? product ?? "session"
  const base = product === "sku" ? skuDefaults : product ? productDefaults : defaults
  const raw = useSyncExternalStore(subscribe, () => {
    if (memory.has(session)) return memory.get(session)!
    try { return key ? localStorage.getItem(key) : null } catch { return null }
  })
  const layout = useMemo(() => parseLayout(raw, base), [raw, base])
  const active = enabled && !layout.native
  const columns = useMemo(() => enabled ? arrange(source, layout, base, rows) : source,
    [enabled, source, layout, base, rows])
  const hidden = source.filter(c => !columns.some(v => v.key === c.key))
  function save(next: Layout) {
    const value = JSON.stringify(next)
    try {
      if (key) {
        localStorage.setItem(key, value)
        memory.delete(session)
      } else memory.set(session, value)
    } catch { memory.set(session, value) }
    window.dispatchEvent(new Event(event))
  }
  function move(id: string, fixed: boolean, target?: string, after?: boolean) {
    const next = relocate(layout, [...columns, ...hidden], id, fixed, target, after)
    save({ ...next, visibility: { ...layout.visibility, [id]: true } })
  }
  function resize(id: string, width: number) {
    save({ ...layout, widths: { ...layout.widths, [id]: width } })
  }
  return { base, product, layout, columns, hidden, active, save, move, resize }
}

export function OrderLayoutSettings({ model }: { model: ReturnType<typeof useOrderLayout> }) {
  const { active, layout, columns, hidden, save, move } = model
  const title = model.product === "sku" ? "SKU상품 열 설정" : model.product ? "상품 공통 열 설정" : "주문 공통 열 설정"
  const [query, setQuery] = useState("")
  const match = (c: ErpColumn) => c.title.replace(/\s/g, "").includes(query.replace(/\s/g, ""))
  const [drag, setDrag] = useState("")
  const [hint, setHint] = useState("")
  function clear() { setDrag(""); setHint("") }
  return <div className="min-w-0">
    <div className="flex items-center justify-between">
      <label className="flex items-center gap-2 font-semibold">
        <Checkbox aria-label={title} checked={active} onCheckedChange={() => save({ ...layout, native: active })} />
        {title}
      </label>
      <Button variant="ghost" size="xs" className="-mr-2 text-muted-foreground" onClick={() => { save(model.base); setQuery("") }}>열 초기화</Button>
    </div>
    {!active ? <p className="mt-2 text-caption text-muted-foreground">플레이오토의 기존 노출 설정을 사용합니다.</p> : <>
      <p className="my-2 text-label text-muted-foreground break-keep">열을 끌어 순서를 바꾸고 핀으로 왼쪽에 고정하세요.</p>
      <Input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="열 이름 검색" aria-label="열 이름 검색" className="mb-2 h-8" />
      <div className="max-h-[clamp(120px,calc(var(--radix-popover-content-available-height)-176px),360px)] overflow-y-auto overscroll-contain [scroll-padding-top:24px]">
        {(["고정", "미고정", "숨김"] as const).map(label => {
          const fixed = label === "고정"
          const off = label === "숨김"
          const list = (off ? hidden : columns.filter(c => c.pinned === fixed)).filter(match)
          if (query && !list.length) return null
          return <section key={label} aria-label={label + " 열"}
            onDragOver={e => { if (drag && !off) e.preventDefault() }}
            onDrop={e => { if (drag && !off) { e.preventDefault(); move(drag, fixed); clear() } }}>
            <p className="sticky top-0 z-10 rounded-md bg-muted px-2 py-1 text-label font-medium text-muted-foreground tabular-nums">{label} · {list.length}</p>
            {!list.length && !off && <p className="p-2 text-caption text-muted-foreground">여기에 열을 놓으세요</p>}
            {list.map(c => <div key={c.key} draggable className={cn("group/column flex cursor-grab items-center gap-2 rounded-md px-1 focus-within:bg-row-hover hover:bg-row-hover",
              hint === c.key && "ring-1 ring-inset ring-ring", drag === c.key && "opacity-50")}
              onDragStart={e => { e.dataTransfer.setData("text/plain", c.key); setDrag(c.key) }}
              onDragEnd={clear}
              onDragOver={e => { if (drag && !off) { e.preventDefault(); setHint(c.key) } }}
              onDrop={e => {
                if (!drag || off) return
                e.stopPropagation()
                e.preventDefault()
                const rect = e.currentTarget.getBoundingClientRect()
                move(drag, fixed, c.key, e.clientY > rect.top + rect.height / 2)
                clear()
              }}>
              <GripVertical className="size-4 text-subtle-foreground opacity-0 group-hover/column:opacity-100 group-focus-within/column:opacity-100" />
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                <Checkbox checked={!off} disabled={!off && columns.length === 1} aria-label={c.title + " 표시"}
                  onCheckedChange={() => save({ ...layout, visibility: { ...layout.visibility, [c.key]: off } })} />
                <span className="truncate">{c.title}</span>
              </label>
              <Button variant="ghost" size="icon" className="hover:bg-field-hover"
                title={c.title + (off ? " 표시하고 고정" : fixed ? " 고정 해제" : " 고정")}
                onClick={() => move(c.key, !fixed)}>
                <Pin className={cn("size-4", fixed ? "fill-current text-foreground" : "text-muted-foreground opacity-0 group-hover/column:opacity-100 group-focus-within/column:opacity-100")} />
              </Button>
            </div>)}
          </section>
        })}
        {![...columns, ...hidden].some(match) && <EmptyMessage className="p-3">일치하는 열이 없습니다.</EmptyMessage>}
      </div>
    </>}
  </div>
}
