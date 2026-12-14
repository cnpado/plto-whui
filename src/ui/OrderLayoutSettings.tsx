import { useState, useSyncExternalStore } from "react"
import { GripVertical, Pin, PinOff } from "lucide-react"
import { workTabKey } from "@/bridge/erp-shell"
import type { ErpColumn } from "@/bridge/erp-grid"
import { arrange, defaults, parseLayout, relocate, type Layout } from "@/lib/order-layout"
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

export function useOrderLayout(enabled: boolean, source: ErpColumn[]) {
  const key = enabled ? workTabKey("columns") : undefined
  const session = key ?? "session"
  const raw = useSyncExternalStore(subscribe, () => {
    if (memory.has(session)) return memory.get(session)!
    try { return key ? localStorage.getItem(key) : null } catch { return null }
  })
  const layout = parseLayout(raw)
  const active = enabled && !layout.native
  const columns = active ? arrange(source, layout) : source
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
    save(relocate(layout, columns, id, fixed, target, after))
  }
  function resize(id: string, width: number) {
    save({ ...layout, widths: { ...layout.widths, [id]: width } })
  }
  return { layout, columns, active, save, move, resize }
}

export function OrderLayoutSettings({ model }: { model: ReturnType<typeof useOrderLayout> }) {
  const { active, layout, columns, save, move } = model
  const [drag, setDrag] = useState("")
  const [hint, setHint] = useState("")
  function clear() { setDrag(""); setHint("") }
  return <details className="rounded-md border p-2">
    <summary className="cursor-pointer font-medium">주문 공통 열 배치 · {active ? "사용 중" : "플레이오토 기본"}</summary>
    <div className="mt-2 flex items-center justify-between">
      <label className="flex items-center gap-2"><input type="checkbox" checked={active}
        onChange={() => save({ ...layout, native: active })} />공통 배치 사용</label>
      <button type="button" className="text-caption underline" onClick={() => save(defaults)}>배치 초기화</button>
    </div>
    {active && <>
      <p className="my-2 text-caption text-muted-foreground">열을 끌거나 핀을 눌러 이동하세요. 순서와 너비는 주문 화면에 공유됩니다.</p>
      {[true, false].map(fixed => {
        const label = fixed ? "고정" : "미고정"
        const list = columns.filter(c => c.pinned === fixed)
        return <section key={label} aria-label={label + " 열"} className="mb-1 rounded bg-muted p-1"
          onDragOver={e => { if (drag) e.preventDefault() }}
          onDrop={e => { if (drag) { e.preventDefault(); move(drag, fixed); clear() } }}>
          <p className="px-1 py-1 text-caption font-semibold">{label} · {list.length}</p>
          <div className="max-h-40 overflow-y-auto">
            {!list.length && <p className="p-2 text-caption">여기에 열을 놓으세요</p>}
            {list.map(c => <div key={c.key} draggable className={cn("flex cursor-grab items-center gap-2 rounded px-1 hover:bg-background",
              hint === c.key && "bg-background ring-1 ring-inset ring-brand", drag === c.key && "opacity-50")}
              onDragStart={e => { e.dataTransfer.setData("text/plain", c.key); setDrag(c.key) }}
              onDragEnd={clear}
              onDragOver={e => { if (drag) { e.preventDefault(); setHint(c.key) } }}
              onDrop={e => {
                if (!drag) return
                e.stopPropagation()
                e.preventDefault()
                const rect = e.currentTarget.getBoundingClientRect()
                move(drag, fixed, c.key, e.clientY > rect.top + rect.height / 2)
                clear()
              }}>
              <GripVertical className="size-3.5 text-muted-foreground" />
              <span className="flex-1 truncate">{c.title}</span>
              <button type="button" className="grid size-7 place-items-center" title={c.title + (fixed ? " 고정 해제" : " 고정")}
                onClick={() => move(c.key, !fixed)}>
                {fixed ? <PinOff className="size-4" /> : <Pin className="size-4" />}
              </button>
            </div>)}
          </div>
        </section>
      })}
    </>}
  </details>
}
