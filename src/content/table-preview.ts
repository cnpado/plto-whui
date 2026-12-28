import { LAYER } from "@/lib/layers"
import { RecentViews } from "@/lib/recent-views"

interface Preview {
  columns: { x: number; width: number; title: string; index: number }[]
  rows: string[][]
}

/** 뷰포트에 걸친 셀만 복사한다. 선택 상태, 편집기, 상세 패널, 이벤트는 복제하지 않는다. */
export function captureTable(grid: HTMLElement): Preview | null {
  if (grid.dataset.loading !== "false" || grid.querySelector('input,textarea,[contenteditable="true"]')) return null
  const bounds = grid.getBoundingClientRect()
  if (!bounds.width) return null
  const headers = Array.from(grid.querySelectorAll<HTMLElement>("thead th"))
  let edge = 0
  const columns: Preview["columns"] = []
  headers.forEach((th, index) => {
    const box = th.getBoundingClientRect()
    const x = Math.max(edge, box.left - bounds.left)
    const right = Math.min(bounds.width, box.right - bounds.left)
    if (right <= x) return
    edge = right
    const title = th.textContent?.trim()
    if (title) columns.push({ x, width: right - x, title: title.slice(0, 80), index })
  })
  const rows: string[][] = []
  for (const tr of grid.querySelectorAll<HTMLTableRowElement>("tbody tr")) {
    if (!tr.hasAttribute("data-group") || !tr.querySelector("[data-cell]")) continue
    const box = tr.getBoundingClientRect()
    if (box.bottom <= bounds.top + 36 || box.top >= bounds.bottom) continue
    // 가로 가상화로 빈 칸이 여러 열을 차지할 수 있다. 머리칸과 같은 열 번호로 찾는다.
    const cells = new Map(Array.from(tr.cells, cell => [Number(cell.getAttribute("aria-colindex")) - 1, cell]))
    if (columns.some(c => !cells.has(c.index))) return null
    rows.push(columns.map(c => (cells.get(c.index)?.textContent ?? "").trim().slice(0, 160)))
    if (rows.length === 40) break
  }
  return rows.length && columns.length ? { columns, rows } : null
}

function paint(root: ShadowRoot, title: string, preview: Preview, time: number) {
  const box = document.createElement("div")
  box.className = "h-full overflow-hidden bg-background px-5 py-3 text-table text-foreground"
  const heading = document.createElement("div")
  heading.className = "mb-3 flex h-10 items-center gap-4 border-b"
  const label = document.createElement("strong")
  label.className = "text-title"
  label.textContent = title
  const status = document.createElement("span")
  status.setAttribute("role", "status")
  status.className = "text-label font-medium text-info-fg"
  status.textContent = "화면 전환 중…"
  const stamp = document.createElement("span")
  stamp.className = "text-caption text-muted-foreground"
  stamp.textContent = new Date(time).toLocaleTimeString("ko-KR") + " 화면 · 읽기 전용"
  heading.append(label, status, stamp)
  box.append(heading)
  const table = document.createElement("div")
  table.inert = true
  table.className = "overflow-hidden rounded-lg border"
  for (let i = -1; i < preview.rows.length; i++) {
    const row = document.createElement("div")
    row.className = i < 0 ? "relative h-9 border-b font-semibold" : "relative h-9 text-muted-foreground"
    preview.columns.forEach((col, j) => {
      const cell = document.createElement("span")
      cell.className = "absolute inset-y-0 truncate px-2 leading-9"
      cell.style.left = col.x + "px"
      cell.style.width = col.width + "px"
      cell.textContent = i < 0 ? col.title : preview.rows[i][j]
      row.append(cell)
    })
    table.append(row)
  }
  box.append(table)
  root.append(box)
  return status
}

export function createTablePreview(css: string, owner: () => string, live: (id: string, view?: HTMLElement | null) => HTMLElement | null) {
  const cache = new RecentViews<Preview>()
  let cancel = () => {}
  let expiry = 0
  function clear() {
    cancel()
    cache.prune("")
    window.clearTimeout(expiry)
  }
  window.addEventListener("pagehide", clear)
  document.addEventListener("click", e => {
    if (e.composedPath().some(el => el instanceof Element && el.matches('[test-id="navi-dropdown-logout"],[test-id="navi-dropdown-lock_screen"]'))) clear()
  }, true)
  let lastOwner = ""
  function start(from: string, to: string, title: () => string, view: HTMLElement | null) {
    cancel()
    const account = owner()
    if (!account || !to.startsWith("main.")) return clear()
    const changed = lastOwner && lastOwner !== account
    lastOwner = account
    if (changed) return clear()
    if (from === to) return
    const source = live(from, view)
    if (source) cache.save(account, from, captureTable(source))
    window.clearTimeout(expiry)
    expiry = window.setTimeout(clear, 120_000)
    const entry = cache.get(account, to)
    if (!entry) return
    const host = document.createElement("div")
    host.style.cssText = `position:fixed;inset:var(--whui-tab-height,0px) 0 0 64px;z-index:${LAYER.preview};overflow:hidden`
    const root = host.attachShadow({mode:"closed"})
    const style = document.createElement("style")
    style.textContent = css
    root.append(style)
    const status = paint(root, title(), entry.value, entry.time)
    const wrap = document.querySelector<HTMLElement>(".content-wrapper.content-wrapper-main")
    const previous = wrap?.inert
    if (wrap) wrap.inert = true
    document.body.append(host)
    let poll = 0
    let confirm = 0
    let ready = 0
    const timeout = window.setTimeout(() => stop(), 8000)
    function stop() {
      window.clearTimeout(poll)
      cancelAnimationFrame(confirm)
      window.clearTimeout(timeout)
      host.remove()
      if (wrap && !previous) wrap.inert = false
      cancel = () => {}
    }
    cancel = stop
    function check() {
      if (owner() !== account || !wrap?.isConnected || Date.now() - entry!.time >= 120_000) return stop()
      const grid = live(to)
      if (grid?.dataset.loading === "true" && status.textContent !== "갱신 중…") status.textContent = "갱신 중…"
      ready = grid?.dataset.loading === "false" && grid.getClientRects().length ? ready + 1 : 0
      if (ready >= 2) return stop()
      // 첫 준비 신호 뒤에는 다음 그리기에서 확인해, 이미 뜬 표를 추가로 50ms 덮지 않는다.
      if (ready) confirm = requestAnimationFrame(check)
      else poll = window.setTimeout(check, 50)
    }
    check()
  }
  return { start, clear, stop: () => cancel() }
}
