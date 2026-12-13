import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { Ellipsis, Pin, Settings, ArrowLeft, PanelTopClose } from "lucide-react"
import { go, type MenuItem, type MenuSection } from "@/bridge/erp-shell"
import { cn } from "@/lib/utils"
import { moveTab, parseTabs, type Preferences } from "./work-tabs"

function read(key: string | null) {
  try { return parseTabs(key && localStorage.getItem(key)) }
  catch { return parseTabs(null) }
}

export function useTabs(key: string | null, state: string, close: () => void) {
  const [prefs, setPrefs] = useState(() => read(key))
  const [notice, notify] = useState("")
  const timer = useRef<number | undefined>(undefined)
  function message(text: string) {
    window.clearTimeout(timer.current)
    notify(text)
    timer.current = window.setTimeout(() => notify(""), 1600)
  }
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (e.key === key || !e.key) setPrefs(read(key))
    }
    window.addEventListener("storage", sync)
    return () => {
      window.removeEventListener("storage", sync)
      window.clearTimeout(timer.current)
    }
  }, [key])
  useLayoutEffect(() => {
    const style = document.documentElement.style
    style.setProperty("--whui-tab-height", prefs.hidden ? "0px" : "40px")
    return () => { style.removeProperty("--whui-tab-height") }
  }, [prefs.hidden])
  function save(next: Preferences) {
    setPrefs(next)
    try {
      if (key) return localStorage.setItem(key, JSON.stringify(next))
    } catch { /* 저장이 막혀 있어도 현재 화면에서는 사용 가능 */ }
    message("업무 탭 설정을 현재 화면에서만 유지합니다")
  }
  function toggle(id: string) {
    const pins = prefs.pins.includes(id) ? prefs.pins.filter(p => p !== id) : [...prefs.pins, id]
    save({ ...prefs, pins })
  }
  function visit(item: MenuItem) {
    close()
    if (item.state && item.state === state) message("현재 " + item.label + " 화면입니다")
    else go(item)
  }
  return { ...prefs, notice, visit, toggle, visibility: () => save({ ...prefs, hidden: !prefs.hidden }),
    move: (from: string, to: string) => save({ ...prefs, pins: moveTab(prefs.pins, from, to) }) }
}

type Tabs = ReturnType<typeof useTabs>
export function PinButton({ tabs, id, label }: { tabs: Tabs; id: string; label: string }) {
  const on = tabs.pins.includes(id)
  return <button type="button" title={label + (on ? " 고정 해제" : " 업무 탭에 고정")} aria-pressed={on}
    className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-md hover:bg-current/10"
    onClick={() => tabs.toggle(id)}>
    <Pin className={cn("size-3.5", on && "fill-current")} />
  </button>
}

export function WorkTabs({ tabs, menu, state, title }: { tabs: Tabs; menu: MenuSection[]; state: string; title: string }) {
  const [panel, show] = useState<"add" | "list" | null>(null)
  const [query, search] = useState("")
  const [drag, start] = useState("")
  const [target, over] = useState("")
  const origin = useRef<number | null>(null)
  const suppressClick = useRef(false)
  function cancelDrag() {
    origin.current = null
    start("")
    over("")
  }
  const root = useRef<HTMLElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  function hitTest(x: number, y: number) {
    const hit = Array.from(strip.current?.children ?? []).find(el => {
      const box = el.getBoundingClientRect()
      return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom
    })
    return hit?.getAttribute("data-tab-id") ?? ""
  }
  const items = new Map<string, MenuItem>()
  for (const group of menu) {
    for (const item of group.direct ? [group.direct] : group.items) {
      if (item.state && !items.has(item.state)) items.set(item.state, item)
    }
  }
  const pins = tabs.pins.filter(id => items.has(id))
  // 마지막 미고정 화면의 ID만 기억한다. 링크는 항상 현재 권한의 메뉴에서 찾는다.
  const [recent, remember] = useState("")
  const visiting = !tabs.pins.includes(state) && items.has(state)
  const temporary = visiting ? state : tabs.pins.includes(recent) ? "" : recent
  useLayoutEffect(() => { remember(temporary) }, [temporary])
  const fallback = !items.has(state) && !!title
  const item = fallback ? undefined : items.get(temporary)
  const isCurrent = fallback || temporary === state
  const order = JSON.stringify(pins)
  useLayoutEffect(() => {
    function reveal() {
      strip.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest" })
    }
    reveal()
    const observer = new ResizeObserver(reveal)
    if (strip.current) observer.observe(strip.current)
    return () => observer.disconnect()
  }, [state, order])
  useEffect(() => {
    if (!panel) return
    const outside = (e: PointerEvent) => { if (root.current && !e.composedPath().includes(root.current)) show(null) }
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") show(null) }
    window.addEventListener("pointerdown", outside, true)
    window.addEventListener("keydown", escape, true)
    return () => {
      window.removeEventListener("pointerdown", outside, true)
      window.removeEventListener("keydown", escape, true)
    }
  }, [panel])
  const visit = (item: MenuItem) => { show(null); tabs.visit(item) }
  const icon = "grid size-8 shrink-0 cursor-pointer place-items-center rounded-md hover:bg-background"
  const active = "bg-background font-semibold text-foreground ring-1 ring-border"
  return <nav ref={root} aria-label="업무 탭" className="fixed right-0 top-0 left-16 flex h-10 items-center gap-1 border-b bg-muted px-3 text-table text-muted-foreground">
    <div ref={strip} className="flex min-w-0 items-center gap-1 overflow-x-auto p-1 [scrollbar-width:none]">
      {pins.map((id, i) => {
        const item = items.get(id)!
        return <div key={id} data-tab-id={id}
          className={cn("flex h-8 shrink-0 items-center rounded-md pr-1 hover:text-foreground",
            !drag && "group",
            id === state && active, drag === id && "opacity-50", target === id && "ring-2 ring-brand")}>
          <button type="button" aria-current={id === state ? "page" : undefined}
            title={item.label + " · 드래그 또는 Alt + 방향키로 이동"}
            onClick={e => { if (!e.detail || !suppressClick.current) visit(item) }}
            onKeyDown={e => {
              if (e.key === "Escape") cancelDrag()
              if (!e.altKey || !["ArrowLeft", "ArrowRight"].includes(e.key)) return
              e.preventDefault()
              const to = pins[i + (e.key === "ArrowLeft" ? -1 : 1)]
              if (to) tabs.move(id, to)
            }}
            onPointerDown={e => {
              if (e.button !== 0) return
              suppressClick.current = false
              origin.current = e.clientX
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={e => {
              if (origin.current === null || !e.currentTarget.hasPointerCapture(e.pointerId)) return
              if (!suppressClick.current && Math.abs(e.clientX - origin.current) < 6) return
              suppressClick.current = true
              start(id)
              over(hitTest(e.clientX, e.clientY))
            }}
            onPointerUp={e => {
              if (origin.current !== null && Math.abs(e.clientX - origin.current) >= 6) {
                suppressClick.current = true
                const to = hitTest(e.clientX, e.clientY)
                if (to) tabs.move(id, to)
              }
              cancelDrag()
            }}
            onLostPointerCapture={cancelDrag}
            className="h-8 max-w-48 cursor-pointer truncate pl-3 pr-1 select-none">
            {item.label}
          </button>
          <div className={cn(
            "pointer-events-none w-1 shrink-0 overflow-hidden opacity-0",
            "motion-safe:transition-[width,opacity] motion-safe:duration-200 motion-safe:ease-out",
            "group-hover:pointer-events-auto group-hover:w-7 group-hover:opacity-100",
            "group-has-[:focus-visible]:pointer-events-auto group-has-[:focus-visible]:w-7 group-has-[:focus-visible]:opacity-100",
            drag && "transition-none",
          )}>
            <PinButton tabs={tabs} id={id} label={item.label} />
          </div>
        </div>
      })}
    </div>
    {pins.length > 0 && (item || fallback) && <span className="mx-1 h-5 border-l" />}
    {(item || fallback) && <div className={cn("flex h-8 shrink-0 items-center rounded-md pl-3 pr-1",
      isCurrent ? active : "hover:text-foreground")}>
      <button type="button" aria-current={isCurrent ? "page" : undefined}
        className="flex cursor-pointer items-center gap-2 disabled:cursor-default" disabled={!item}
        onClick={() => item && visit(item)}>
        <span className="max-w-[30vw] truncate">{item?.label || title}</span>
      </button>
      {item && <PinButton tabs={tabs} id={temporary} label={item.label} />}
    </div>}
    <button type="button" className={cn(icon, "ml-auto")} title="업무 탭 더보기" aria-expanded={!!panel}
      onClick={() => show(panel ? null : "list")}><Ellipsis className="size-4" /></button>
    {panel && <div className="absolute top-full right-2 flex max-h-[75vh] w-72 max-w-full flex-col gap-2 rounded-lg border bg-background p-2 text-foreground">
      {panel === "add" && <button type="button" className="flex items-center gap-2 px-2 py-1 font-semibold" onClick={() => show("list")}>
        <ArrowLeft className="size-4" />업무 탭 관리
      </button>}
      {panel === "add" ? <input autoFocus placeholder="업무 메뉴 검색" aria-label="업무 메뉴 검색" value={query}
        onChange={e => search(e.target.value)} className="h-9 shrink-0 rounded-md border px-3" /> :
        <strong className="px-2 pt-1">고정한 업무 {pins.length}</strong>}
      <div className="overflow-y-auto">
        {panel === "add" ? menu.map(group => {
          const rows = (group.direct ? [group.direct] : group.items).filter(it => it.state &&
            (group.title + it.label).replace(/\s/g, "").toLowerCase().includes(query.replace(/\s/g, "").toLowerCase()))
          return rows.length > 0 && <section key={group.key}>
            <p className="px-2 py-1 text-caption text-muted-foreground">{group.title}</p>
            {rows.map(it => <label key={it.state} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 hover:bg-muted">
              <input type="checkbox" checked={pins.includes(it.state!)} onChange={() => tabs.toggle(it.state!)} />{it.label}
            </label>)}
          </section>
        }) : pins.map(id => <div key={id} className="flex items-center rounded-md px-2 hover:bg-muted">
          <button type="button" className="flex-1 py-2 text-left" onClick={() => visit(items.get(id)!)}>{items.get(id)!.label}</button>
          <PinButton tabs={tabs} id={id} label={items.get(id)!.label} />
        </div>)}
      </div>
      {panel === "list" && <div className="border-t pt-1">
        <button type="button" className="flex w-full items-center gap-2 rounded-md px-2 py-2 hover:bg-muted" onClick={() => { search(""); show("add") }}>
          <Settings className="size-4" />업무 탭 관리
        </button>
        <button type="button" className="flex w-full items-center gap-2 rounded-md px-2 py-2 hover:bg-muted" onClick={tabs.visibility}>
          <PanelTopClose className="size-4" />업무 탭 숨기기</button>
      </div>}
    </div>}
  </nav>
}
