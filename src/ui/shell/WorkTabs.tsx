import { ListButton } from "@/components/ui/list-button"
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, Ellipsis, X, Star, Settings, ArrowLeft, MessagesSquare, AtSign, WifiOff, Import, Plus } from "lucide-react"
import { MemoDot } from "../MemoImportant"
import { SellerCenter } from "../SellerCenter"
import { ClaimCenter } from "./ClaimCenter"
import { PinButton } from "./PinButton"
import { setMemoLauncher, useMemoLauncher } from "../memo-launcher"
import { go, type MenuItem, type MenuSection } from "@/bridge/erp-shell"
import { orderNavigation } from "@/bridge/order-navigation"
import { tabMessages } from "./TabNotice"
import { screenTiming } from "@/lib/diag"
import { dialogOpen, isCollectKey, readQuick, runQuick } from "@/bridge/quick-actions"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "@/components/ui/context-menu"
import { cn } from "@/lib/utils"
import { tabCountLabel, moveTab, openTabs, returnTab, parseTabs, staleTabs, type Preferences } from "./work-tabs"

function read(key: string | null) {
  try { return parseTabs(key && localStorage.getItem(key)) }
  catch { return parseTabs(null) }
}

export function useTabs(key: string | null, state: string, close: () => void) {
  const [prefs, setPrefs] = useState(() => read(key))
  const [notice, notify] = useState("")
  const timer = useRef<number | undefined>(undefined)
  function message(text: string, duration = 1600) {
    window.clearTimeout(timer.current)
    notify(text)
    timer.current = window.setTimeout(() => notify(""), duration)
  }
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (e.key === key || !e.key) setPrefs(read(key))
    }
    window.addEventListener("storage", sync)
    return () => {
      orderNavigation.cancel()
      window.removeEventListener("storage", sync)
      window.clearTimeout(timer.current)
    }
  }, [key])
  useLayoutEffect(() => {
    const style = document.documentElement.style
    style.setProperty("--whui-tab-height", "40px")
    return () => { style.removeProperty("--whui-tab-height") }
  }, [])
  function save(next: Preferences) {
    setPrefs(next)
    try {
      if (key) return localStorage.setItem(key, JSON.stringify(next))
    } catch { /* 저장이 막혀 있어도 현재 화면에서는 사용 가능 */ }
    message(tabMessages.session)
  }
  function toggle(id: string) {
    const pins = prefs.pins.includes(id) ? prefs.pins.filter(p => p !== id) : [...prefs.pins, id]
    save({ ...prefs, pins })
  }
  // 새 셸에서 닫아도 ERP는 탭을 잠시 보관한다. 다시 열 때 한 번만 메뉴 경로를 쓴다.
  const closed = useRef(new Set<string>())
  useEffect(() => { closed.current.delete(state) }, [state])
  function visit(item: MenuItem) {
    close()
    if (item.state && item.state === state) {
      orderNavigation.cancel()
      message(tabMessages.current(item.label))
    } else {
      orderNavigation.select(item.state, () => message(tabMessages.failed, 4000))
      if (item.state) screenTiming.click(item.state)
      go(item, !!item.state && closed.current.has(item.state))
    }
  }
  return { ...prefs, notice, visit, toggle,
    markClosed: (id: string) => closed.current.add(id),
    move: (from: string, to: string) => save({ ...prefs, pins: moveTab(prefs.pins, from, to) }) }
}

type Tabs = ReturnType<typeof useTabs>
function WorkTab({ item, current, list, index, visit, move, hitTest, start, over }: {
  item: MenuItem
  current: boolean
  list: string[]
  index: number
  visit: (item: MenuItem) => void
  move: (from: string, to: string) => void
  hitTest: (x: number, y: number) => string
  start: (id: string) => void
  over: (id: string) => void
}) {
  const id = list[index]
  const origin = useRef<number | null>(null)
  const suppressClick = useRef(false)
  function cancelDrag() {
    origin.current = null
    start("")
    over("")
  }
  return (
    <button type="button" className="h-8 min-w-0 flex-1 cursor-pointer truncate text-left text-label tracking-tight rounded-md pl-2 pr-1 select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      aria-current={current ? "page" : undefined}
      title={item.label + (item.tabCount != null ? " · " + Number(item.tabCount).toLocaleString("ko-KR") + "건" : "") + " · 드래그 또는 Alt + 방향키로 이동"}
      onClick={e => { if (!e.detail || !suppressClick.current) visit(item) }}
      onKeyDown={e => {
        if (e.key === "Escape") cancelDrag()
        if (!e.altKey || !["ArrowLeft", "ArrowRight"].includes(e.key)) return
        e.preventDefault()
        const to = list[index + (e.key === "ArrowLeft" ? -1 : 1)]
        if (to && list.includes(to)) move(id, to)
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
        const hit = hitTest(e.clientX, e.clientY)
        over(list.includes(hit) ? hit : "")
      }}
      onPointerUp={e => {
        if (origin.current !== null && Math.abs(e.clientX - origin.current) >= 6) {
          suppressClick.current = true
          const to = hitTest(e.clientX, e.clientY)
          if (to && list.includes(to)) move(id, to)
        }
        cancelDrag()
      }}
      onLostPointerCapture={cancelDrag}>
      {item.label}
    </button>
  )
}

const CLAIM_LIST = "main.order_shipment_claim_list"

export function WorkTabs({ tabs, menu, state, title, account }: { tabs: Tabs; menu: MenuSection[]; state: string; title: string; account: string | null }) {
  const [panel, show] = useState<"add" | "list" | null>(null)
  const closePanel = useCallback(() => show(null), [])
  const [query, search] = useState("")
  const [drag, start] = useState("")
  const [target, over] = useState("")
  const root = useRef<HTMLElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = useState(false)
  const regularStrip = useRef<HTMLDivElement>(null)
  // 누른 탭을 바로 활성으로 보인다. ERP 라우터는 새 화면 데이터를 다 불러온 뒤에야 전환을 확정하므로($state.current·주소가
  // 그때 바뀐다) state만 따르면 로딩 내내 예전 탭이 활성으로 남는다. ERP가 전환을 마치면(state가 바뀌면) 지우고,
  // 전환이 막히거나 실패해도 남지 않게 10초 뒤에는 지운다.
  const [pending, setPending] = useState<string | null>(null)
  useEffect(() => { setPending(null) }, [state])
  useEffect(() => {
    if (!pending) return
    const t = window.setTimeout(() => setPending(null), 10000)
    return () => window.clearTimeout(t)
  }, [pending])
  const shown = pending ?? state
  function hitTest(x: number, y: number) {
    const hit = Array.from(root.current?.querySelectorAll("[data-tab-id]") ?? []).find(el => {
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
  const keyword = query.replace(/\s/g, "").toLowerCase()
  const matches = panel === "add" ? menu.map(group => ({
    group,
    rows: (group.direct ? [group.direct] : group.items).filter(it => it.state &&
      (group.title + it.label).replace(/\s/g, "").toLowerCase().includes(keyword)),
  })).filter(({ rows }) => rows.length > 0) : []
  // 일반 탭과 방문 순서는 현재 계정의 셸이 살아 있는 동안에만 유지한다.
  const [ids, setIds] = useState<string[]>([])
  const previousPins = useRef(tabs.pins)
  const history = useRef<string[]>([])
  const current = items.has(state) ? state : ""
  useLayoutEffect(() => {
    const before = previousPins.current
    previousPins.current = tabs.pins
    if (current) history.current = [current, ...history.current.filter(id => id !== current)]
    setIds(old => {
      const next = openTabs(old, before, tabs.pins, current)
      const stale = staleTabs(next, history.current)
      stale.forEach(tabs.markClosed)
      return next.filter(id => !stale.includes(id))
    })
  }, [current, tabs.pins])
  const regular = ids.filter(id => items.has(id) && !pins.includes(id))
  const fallback = !current && !!title
  const order = JSON.stringify([pins, regular])
  function dismiss(remove: string[]) {
    const remaining = [...pins, ...regular.filter(id => !remove.includes(id))]
    if (remove.includes(state)) {
      const next = returnTab(history.current, remaining)
      if (next) tabs.visit(items.get(next)!)
      else {
        const home = document.querySelector<HTMLElement>('[test-id="navi-dropdown-main_home"]')
        if (home) home.click()
        else remove = remove.filter(id => id !== state)
      }
    }
    remove.forEach(tabs.markClosed)
    history.current = history.current.filter(id => !remove.includes(id))
    setIds(old => old.filter(id => !remove.includes(id)))
    show(null)
  }
  function move(from: string, to: string) {
    if (pins.includes(from)) tabs.move(from, to)
    else setIds(old => moveTab(old, from, to))
  }
  function closeButton(id: string, compact = false) {
    const name = items.get(id)!.label + " 탭 닫기"
    return <Button variant="ghost" size="icon-xs" title={name} aria-label={name} onClick={() => dismiss([id])}
      className={cn("text-inherit hover:bg-field-hover hover:text-foreground focus-visible:ring-inset", compact && "w-5")}>
      <X className="size-4" />
    </Button>
  }
  useLayoutEffect(() => {
    function reveal() {
      const el = regularStrip.current
      if (el) {
        setOverflow(el.scrollWidth > (el.parentElement?.clientWidth ?? el.clientWidth))
      }
      root.current?.querySelector('[data-tab-id]:has([aria-current="page"])')?.scrollIntoView({ block: "nearest", inline: "nearest" })
    }
    reveal()
    const observer = new ResizeObserver(reveal)
    if (strip.current) observer.observe(strip.current)
    if (regularStrip.current?.parentElement) observer.observe(regularStrip.current.parentElement)
    const el = regularStrip.current
    function wheel(e: WheelEvent) {
      if (!el || e.ctrlKey || e.deltaX || !e.deltaY || el.scrollWidth <= el.clientWidth) return
      e.preventDefault()
      el.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 16 : 1)
    }
    el?.addEventListener("wheel", wheel, { passive: false })
    return () => {
      observer.disconnect()
      el?.removeEventListener("wheel", wheel)
    }
  }, [shown, order, overflow])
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
  const visit = (item: MenuItem) => {
    show(null)
    if (item.state && item.state !== state) setPending(item.state)
    tabs.visit(item)
  }
  const icon = "text-inherit hover:bg-background hover:text-foreground aria-expanded:bg-background"
  const active = "bg-background font-semibold text-foreground"
  function renderTabs(list: string[], fixed: boolean) {
    return list.map((id, i) => {
      const item = items.get(id)!
      const pinned = pins.includes(id)
      return <ContextMenu key={id} modal={false}>
        <ContextMenuTrigger asChild>
          <div data-tab-id={id}
            onMouseDown={e => {
              if (e.button !== 1) return
              e.preventDefault()
              if (!fixed) dismiss([id])
            }}
            className={cn("flex h-8 w-36 shrink-0 items-center rounded-md hover:text-foreground", fixed && "pr-2",
              id === shown && active, drag === id && "opacity-50", target === id && "ring-2 ring-ring")}>
            <WorkTab item={item} current={id === shown} list={list} index={i} visit={visit}
              move={move} hitTest={hitTest} start={start} over={over} />
            {item.tabCount != null && <span className="work-tab-count grid h-7 w-9 shrink-0 place-items-center text-caption font-medium tabular-nums text-muted-foreground">
              {tabCountLabel(item.tabCount)}
            </span>}
            {!fixed && closeButton(id, true)}
          </div>
        </ContextMenuTrigger>
        {/* 고정은 우클릭으로. 마우스를 올릴 때마다 핀이 튀어나오던 것은 거슬려서 뺐다. */}
        <ContextMenuContent className="w-44">
          <ContextMenuItem className="text-table" onSelect={() => tabs.toggle(id)}>
            <Star className={cn("size-4", pinned && "fill-current")} />
            {pinned ? "고정 해제" : "탭 고정"}
          </ContextMenuItem>
          {!fixed && <ContextMenuItem className="text-table" onSelect={() => dismiss([id])}>
            <X className="size-4" />
            탭 닫기
          </ContextMenuItem>}
        </ContextMenuContent>
      </ContextMenu>
    })
  }
  const scrollClass = "flex min-w-0 items-center gap-1 overflow-x-auto p-1 [scrollbar-width:none]"
  return <nav ref={root} aria-label="업무 탭" className="fixed right-0 top-0 left-16 flex h-10 items-center gap-1 bg-muted px-3 text-table text-muted-foreground [container-type:inline-size]">
    <div className="relative flex h-full min-w-0 items-center gap-1">
    {pins.length > 0 && <div ref={strip} className={cn(scrollClass, regular.length > 0 && "max-w-[min(60cqw,calc(100cqw-480px))] shrink-0")}>
      {renderTabs(pins, true)}
    </div>}
    {pins.length > 0 && (regular.length > 0 || fallback) && <span className="mx-1" />}
    {regular.length > 0 && <div className="flex min-w-0 items-center">
      <div ref={regularStrip} className={scrollClass}>{renderTabs(regular, false)}</div>
      {overflow && <>
        <Button variant="ghost" size="icon-xs" title="이전 탭 보기" className={cn(icon, "rounded")}
          onClick={() => regularStrip.current?.scrollBy({ left: -148 })}><ChevronLeft className="size-4" /></Button>
        <Button variant="ghost" size="icon-xs" title="다음 탭 보기" className={cn(icon, "rounded")}
          onClick={() => regularStrip.current?.scrollBy({ left: 148 })}><ChevronRight className="size-4" /></Button>
      </>}
    </div>}
    {fallback && <span className={cn("max-w-[30vw] truncate rounded-md px-3 py-1", active)}>{title}</span>}
    <Button variant="ghost" size="icon" className={icon} title="업무 탭 더보기" aria-expanded={!!panel}
      onClick={() => { setMemoLauncher({ open: false }); show(panel ? null : "list") }}><Ellipsis className="size-4" /></Button>
    {panel && <div className="enter-pop origin-top absolute top-full left-[max(0px,calc(100%-18rem))] flex max-h-[75vh] w-72 max-w-[calc(100vw-6rem)] flex-col gap-2 rounded-lg bg-background p-2 text-foreground shadow-elev-2">
      {panel === "add" && <Button variant="ghost" size="sm" className="h-auto justify-start gap-2 py-1 font-semibold" onClick={() => show("list")}>
        <ArrowLeft className="size-4" />업무 탭 관리
      </Button>}
      {panel === "add" ? <Input autoFocus placeholder="업무 메뉴 검색" aria-label="업무 메뉴 검색" value={query}
        onChange={e => search(e.target.value)} className="shrink-0" /> :
        <strong className="px-2 pt-1 font-semibold">고정한 업무 <span className="text-muted-foreground tabular-nums">{pins.length}</span></strong>}
      <div className="overflow-y-auto">
        {panel === "list" && !pins.length && <EmptyMessage>업무 탭 관리에서 자주 쓰는 업무를 고정하세요.</EmptyMessage>}
        {panel === "add" && !matches.length && <EmptyMessage>{items.size ? "일치하는 업무가 없습니다." : "고정할 수 있는 업무가 없습니다."}</EmptyMessage>}
        {panel === "add" ? matches.map(({ group, rows }) => (
          <section key={group.key}>
            <p className="px-2 py-1 text-caption text-muted-foreground">{group.title}</p>
            {rows.map(it => <label key={it.state} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 hover:bg-muted">
              <Checkbox checked={pins.includes(it.state!)} onCheckedChange={() => tabs.toggle(it.state!)} />{it.label}
            </label>)}
          </section>
        )) : pins.map(id => <div key={id} className="flex items-center rounded-md px-2 hover:bg-muted">
          <ListButton className="flex-1 px-0 whitespace-normal" onClick={() => visit(items.get(id)!)}>{items.get(id)!.label}</ListButton>
          <PinButton tabs={tabs} id={id} label={items.get(id)!.label} />
        </div>)}
        {panel === "list" && regular.length > 0 && <>
          <p className="mt-3 px-2 pb-2 font-semibold">열린 업무 <span className="text-muted-foreground tabular-nums">{regular.length}</span></p>
          {regular.map(id => <div key={id} className="flex items-center rounded-md px-2 hover:bg-muted">
            <ListButton selected={state === id} aria-current={state === id ? "page" : undefined} className="block flex-1 truncate px-0"
              onClick={() => visit(items.get(id)!)}>{items.get(id)!.label}</ListButton>
            <PinButton tabs={tabs} id={id} label={items.get(id)!.label} />
            {closeButton(id)}
          </div>)}
        </>}
      </div>
      {panel === "list" && <div className="face-panel -mx-2 -mb-2 shrink-0 rounded-b-lg bg-background p-2">
        {regular.length > 0 && <Button variant="ghost" size="sm" className="h-auto w-full justify-start gap-2 py-2 font-normal"
          onClick={() => dismiss(regular)}><X className="size-4" />일반 탭 모두 닫기</Button>}
        <Button variant="ghost" size="sm" className="h-auto w-full justify-start gap-2 py-2 font-normal" onClick={() => { search(""); show("add") }}>
          <Settings className="size-4" />업무 탭 관리
        </Button>
      </div>}
    </div>}
    </div>
    {/* 누르면 일을 시작하는 바로가기(한 상자)와 오른쪽 패널을 여닫는 메모(줄 끝 탭)를 모양으로 나눈다. */}
    <div className="ml-auto flex h-full shrink-0 items-center gap-3 pl-2">
      <div role="group" aria-label="바로가기" className="flex h-7 overflow-hidden rounded-md bg-background text-foreground">
        <QuickActions onRun={() => show(null)} />
        <SellerCenter className={shortcutItem} onOpen={() => show(null)} />
      </div>
      <div className="flex h-full">
        {/* 클레임 화면을 볼 권한이 없으면 플토 메뉴에도 없으므로 조회하지 않는다. */}
        {account && items.has(CLAIM_LIST) && <ClaimCenter account={account} onOpen={closePanel} onScreen={() => visit(items.get(CLAIM_LIST)!)} />}
        <MemoLauncherButton onOpen={() => show(null)} />
      </div>
    </div>
  </nav>
}

const QUICK = [
  { action: "add", label: "퀵등록", icon: Plus, key: null },
  { action: "collect", label: "퀵수집", icon: Import, key: "F10" },
] as const

const shortcutItem = "h-full rounded-none focus-visible:ring-inset"

/** ERP 위쪽 헤더의 퀵등록·퀵수집. 표시와 사용 가능 여부는 ERP 버튼을 따른다. 퀵수집은 F10으로도 실행한다. */
function QuickActions({ onRun }: { onRun: () => void }) {
  const read = () => QUICK.map(({ action }) => readQuick(action))
  const [states, setStates] = useState(read)
  // ERP가 버튼 상태를 늦게 채우거나 바꾼다. 바뀌었을 때만 다시 그린다.
  useEffect(() => {
    const on = () => setStates(old => { const next = read(); return next.some((s, i) => s !== old[i]) ? next : old })
    const t = window.setInterval(on, 1500)
    return () => window.clearInterval(t)
  }, [])
  const run = useRef(onRun)
  useEffect(() => { run.current = onRun })
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!isCollectKey(e) || !readQuick("collect")) return
      // 브라우저가 F10으로 메뉴에 초점을 옮기지 않게 한다. 누르고 있거나 창이 떠 있으면 실행하지 않는다.
      e.preventDefault()
      e.stopPropagation()
      if (e.repeat || e.isComposing || dialogOpen()) return
      run.current()
      runQuick("collect")
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [])
  return QUICK.map(({ action, label, icon: I, key }, i) => states[i] && (
    <Button key={action} variant="ghost" size="sm" disabled={states[i] === "disabled"}
      title={key ? `${label} (${key})` : undefined} aria-keyshortcuts={key ?? undefined}
      className={cn(shortcutItem, states[i] === "off" && "text-subtle-foreground")}
      onClick={() => { onRun(); runQuick(action) }}>
      <I />{label}
      {key && <kbd className="hidden font-sans text-caption text-muted-foreground @[1100px]:inline">{key}</kbd>}
    </Button>
  ))
}

/** 공동 메모 시트를 여닫는 버튼. 시트(TeamMemos)는 이 줄 바로 아래 오른쪽에 펼쳐진다. */
function MemoLauncherButton({ onOpen }: { onOpen: () => void }) {
  const memo = useMemoLauncher()
  if (!memo.available) return null
  return (
    <Button variant="ghost" size="sm" aria-expanded={memo.open}
      className="-mr-3 h-full rounded-none px-4 text-inherit hover:bg-field-hover hover:text-foreground focus-visible:ring-inset aria-expanded:bg-background aria-expanded:text-foreground has-[>svg]:px-4" aria-label={["메모", memo.pinned && "중요 메모 있음", memo.count ? `확인 요청 ${memo.count}건` : memo.attention && "미완료 또는 연결 대기 있음"].filter(Boolean).join(", ")}
      onClick={() => { if (!memo.open) onOpen(); setMemoLauncher({ open: !memo.open }) }}>
      <MessagesSquare className="size-4" />메모
      {/* 알림 자리는 하나다. 태그가 있으면 점 대신 @를 같은 색(중요 메모가 있으면 빨강)으로 보인다. */}
      {memo.count > 0 ? <AtSign role="img" aria-label={`나에게 확인 요청 ${memo.count}건`} strokeWidth={3}
        className={cn("memo-mention-count size-4", memo.pinned ? "text-danger" : "text-memo-open")}><title>{`나에게 확인 요청 ${memo.count}건`}</title></AtSign>
        : memo.pinned ? <MemoDot level="pinned" label="중요 메모 있음"/>
        : memo.attention && <MemoDot level="open" label="미완료 일반 메모 또는 주문 연결 대기"/>}
      {memo.alert && <WifiOff className="size-4 text-warning-fg" aria-label="메모 서버 연결 문제" />}
    </Button>
  )
}
