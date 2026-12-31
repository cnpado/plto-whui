import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import type { ProductFormSource } from "@/bridge/product-form"
import type { DetailTarget } from "@/bridge/detail-target"
import type { SkuGap, SkuSource } from "@/bridge/sku-check"
import { PortalContainerContext } from "@/lib/portal"
import { MemoDot } from "@/ui/MemoImportant"
import { MEMO_LEVEL_LABEL, targetLevel, useMemoFlags } from "@/ui/memo-flags"
import { PanelRightOpen, TriangleAlert } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { ChangeSummary, OptionLimits, ProductHeader, ProductNav, ProductSteps, SkuGapAlert, type NavItem } from "@/ui/ProductForm"
import { ProductReference } from "@/ui/ProductReference"
import { Activity, useReplacement } from "./detail-dialog"

const find = (panel: Element, id: string) => panel.querySelector<HTMLElement>(`[data-whui-section="${id}"]`)
const shown = (el: Element) => el.getClientRects().length > 0

const ERRORS = ".validation-error-label, .validation-error-label2, .validation-error-label-fix"
/** 구역 안에서 가려지지 않은 요소. 구역이 다른 탭에 있어 통째로 보이지 않을 때도 가려낸다. */
function visibleIn(section: Element, el: Element) {
  for (let at: Element | null = el; at && at !== section; at = at.parentElement) {
    if (at.matches(".ng-hide, .hide, .collapse:not(.in)") || (at as HTMLElement).style.display === "none") return false
  }
  return true
}
/** 플토가 문제라고 한 탭 안에서 실제로 고칠 자리. */
function problemIn(section: HTMLElement) {
  return [...section.querySelectorAll<HTMLElement>(ERRORS)].find((el) => visibleIn(section, el) && el.textContent?.trim()) ??
    [...section.querySelectorAll<HTMLElement>("input.ng-invalid, select.ng-invalid, textarea.ng-invalid")].find((el) => visibleIn(section, el.parentElement!))
}

export type Change = { section: string; label: string }
/** 달라진 입력칸이 속한 구역과 항목 이름. 겹치면 한 번만 적는다. */
export function describeChanges(elements: Element[]): Change[] {
  const found = new Map<string, Change>()
  for (const el of elements) {
    const section = el.closest<HTMLElement>("[data-whui-section]")
    if (!section) continue
    const cell = el.closest<HTMLElement>("[data-whui-span] > td")
    const name = (cell?.dataset.whuiName ?? cell?.previousElementSibling?.textContent)?.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim()
    const label = name || section.querySelector(":scope > h2")?.textContent || ""
    if (label) found.set(label, { section: section.dataset.whuiSection!, label })
  }
  return [...found.values()]
}

/** 본문만 움직인다. scrollIntoView는 바깥 창까지 밀 수 있다. */
function reveal(body: HTMLElement, el: Element, middle = false) {
  const top = el.getBoundingClientRect().top - body.getBoundingClientRect().top
  // 구역 사이의 선 1px은 머리말 선과 겹치지 않게 넘긴다.
  body.scrollTop += top + (middle ? -body.clientHeight / 2 : 1)
}

/** 항목의 입력칸에서 실제로 누를 수 있는 것. 태그 입력칸과 드롭다운은 원본을 감추고 옆에 새로 그린다. */
function focusField(el: HTMLElement) {
  const cell = el.closest("td") ?? el.parentElement!
  const own = [el, ...cell.querySelectorAll<HTMLElement>("*")].flatMap((node) => [node, ...node.shadowRoot?.querySelectorAll<HTMLElement>("*") ?? []])
  own.find((node) => node.matches("input, select, textarea, button") && !node.matches(":disabled, [data-whui-proxied]") && shown(node))?.focus({ preventScroll: true })
}

const noGaps: readonly SkuGap[] = []
const noSkus: SkuSource = { subscribe: () => () => {}, view: () => noGaps }

const OPEN_KEY = "whui:product-reference-open"
const savedOpen = () => { try { return localStorage.getItem(OPEN_KEY) !== "0" } catch { return true } }

type Props = {
  form: ProductFormSource
  modal: HTMLElement
  nav: HTMLElement
  panel: HTMLElement
  header: HTMLElement
  activity: { container: HTMLElement; portal: HTMLElement }
  summary: HTMLElement
  /** 마스터상품과 다른 SKU상품 안내를 두는 자리. 옵션·SKU 구역의 맨 위다. */
  skuGaps?: HTMLElement
  /** 참고 상품을 두는 자리. 등록 화면에만 있다. */
  aside?: { container: HTMLElement; portal: HTMLElement }
  target?: DetailTarget
  changes: Change[]
}

export function ProductDialog({ form, modal, nav, panel, header, activity, summary, skuGaps, aside, target, changes }: Props) {
  const view = useSyncExternalStore(form.subscribe, form.view)
  const skus = form.skus ?? noSkus
  const gaps = useSyncExternalStore(skus.subscribe, skus.view)
  const flags = useMemoFlags()
  const [page, setPage] = useState<"form" | "memo" | "log">("form")
  const [visited, setVisited] = useState(false)
  const [current, setCurrent] = useState<string>("")
  // 구역을 눌러 옮긴 뒤에는 사용자가 직접 스크롤할 때까지 누른 구역을 그대로 표시한다.
  const pinned = useRef(false)
  const back = useRef(0)
  const body = panel.parentElement!
  const title = modal.querySelector<HTMLElement>(".modal-header > .modal-title")
  useReplacement(nav)
  useReplacement(title ?? nav)

  const shared = !!target && page !== "form"
  useReplacement(panel, shared)
  const host = (activity.container.getRootNode() as ShadowRoot).host as HTMLElement
  useEffect(() => { host.hidden = !shared }, [host, shared])

  const onForm = !shared && view.tab < 6
  const sections = form.sections.filter(({ id }) => find(panel, id))
  const problems = new Set(sections.filter(({ id, tab }) => view.invalid.includes(tab) && problemIn(find(panel, id)!)).map((s) => s.id))
  const changed = new Set(changes.map((c) => c.section))

  useEffect(() => {
    if (!onForm) return
    const track = () => {
      if (pinned.current) return
      const top = body.getBoundingClientRect().top + 96
      const seen = form.sections.filter(({ id }) => { const el = find(panel, id); return el && shown(el) })
      const passed = seen.filter(({ id }) => find(panel, id)!.getBoundingClientRect().top <= top)
      const last = body.scrollTop + body.clientHeight >= body.scrollHeight - 2 && body.scrollTop > 0
      const found = last ? seen.at(-1) : passed.at(-1)
      setCurrent(found?.id ?? seen[0]?.id ?? "")
    }
    const release = () => { pinned.current = false }
    track()
    body.addEventListener("scroll", track, { passive: true })
    for (const type of ["wheel", "pointerdown", "keydown"]) body.addEventListener(type, release, { passive: true })
    return () => {
      body.removeEventListener("scroll", track)
      for (const type of ["wheel", "pointerdown", "keydown"]) body.removeEventListener(type, release)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [body, panel, onForm, form.steps && view.tab])

  const open = (next: "form" | "memo" | "log", then?: () => void, tab = 2) => {
    if (onForm) back.current = body.scrollTop
    if (target) {
      setPage(next)
      if (next !== "form") setVisited(true)
    } else form.show(next === "form" ? tab : next === "memo" ? 6 : 7)
    // 화면이 바뀐 다음에 자리를 옮긴다.
    setTimeout(() => { if (then) then(); else body.scrollTop = next === "form" ? back.current : 0 }, 0)
  }
  const go = (id: string) => open("form", () => {
    pinned.current = true
    setCurrent(id)
    const el = find(panel, id)
    if (el) reveal(body, el)
  }, form.sections.find((s) => s.id === id)?.tab)

  const latest = useRef(open)
  latest.current = open
  useEffect(() => form.onJump((tab) => {
    const own = () => form.sections.filter((s) => !tab || s.tab === tab).flatMap(({ id }) => find(panel, id) ?? [])
    const move = () => {
      const spot = own().map(problemIn).find(Boolean)
      const to = spot ?? own()[0]
      if (!to) return
      pinned.current = true
      setCurrent(to.closest<HTMLElement>("[data-whui-section]")!.dataset.whuiSection!)
      reveal(body, to, !!spot)
    }
    // 플토가 안내 글을 그린 뒤 그 자리로 간다. 어느 탭인지 모르면(0) 고칠 곳이 있을 때만 옮긴다.
    if (tab) latest.current("form", () => { setTimeout(move, 60) }, tab)
    else setTimeout(() => { if (own().some(problemIn)) latest.current("form", move) }, 60)
  }), [form, panel])

  const [referring, setReferring] = useState(savedOpen)
  const refer = (value: boolean) => {
    setReferring(value)
    try { localStorage.setItem(OPEN_KEY, value ? "1" : "0") } catch { /* 저장하지 못하면 다음에 다시 펼쳐진다 */ }
  }
  useLayoutEffect(() => {
    if (!aside) return
    const place = (aside.container.getRootNode() as ShadowRoot).host as HTMLElement
    place.hidden = !referring
    place.parentElement?.toggleAttribute("data-whui-reference", referring)
  }, [aside, referring])
  const jump = (id: string) => {
    const el = form.reference?.control(id)
    const row = el?.closest("[data-whui-span]") ?? el
    const tab = form.sections.find((s) => s.id === el?.closest<HTMLElement>("[data-whui-section]")?.dataset.whuiSection)?.tab
    if (el && row && tab) open("form", () => { reveal(body, row, true); focusField(el) }, tab)
  }

  const level = target && targetLevel(flags, target.code, target.id, Number(target.row.entity.memo_yn) > 0,
    Number(target.row.entity.memo_complete_yn) > 0)
  const extra: NavItem[] = form.plain ? [] : [
    { id: "memo", label: "메모", mark: level ? <MemoDot level={level} label={"메모 · " + MEMO_LEVEL_LABEL[level]} /> : undefined },
    { id: "log", label: "로그" },
  ]
  const selected = shared ? page : view.tab === 6 ? "memo" : view.tab === 7 ? "log" : current
  return <>
    {form.steps ? <ProductSteps steps={form.steps} tab={view.tab} invalid={view.invalid} locked={!!view.locked} onSelect={(tab) => open("form", () => { body.scrollTop = 0 }, tab)}>
      {aside && !referring && <Button variant="outline" size="sm" onClick={() => refer(true)}><PanelRightOpen />참고 상품</Button>}
    </ProductSteps> : <ProductNav current={selected} onSelect={(id) => id === "memo" || id === "log" ? open(id) : go(id)}
      groups={[sections.map(({ id, title, tab }) => ({ id, label: title, problem: problems.has(id), changed: !form.plain && changed.has(id),
        mark: id === "option" && gaps.length > 0 ? <TriangleAlert role="img" aria-label="마스터상품과 SKU상품이 다름" className="text-warning-fg" /> : undefined,
        disabled: !!view.locked && tab !== view.tab })), extra].filter((items) => items.length > 0)} />}
    {aside && form.reference && createPortal(<ProductReference source={form.reference} tab={view.tab} disabled={!!view.busy} onJump={jump}
      onOpen={() => refer(true)} onCollapse={() => refer(false)} />, aside.container)}
    {skuGaps && createPortal(<><OptionLimits limits={view.limits ?? []} /><SkuGapAlert gaps={gaps} /></>, skuGaps)}
    {createPortal(<ProductHeader view={view} image={find(panel, "image")?.querySelector<HTMLImageElement>(".is-added img")?.src ?? ""} />, header)}
    {createPortal(<ChangeSummary note={view.busy ? "상품을 등록하고 있습니다." : view.locked} labels={form.plain ? [] : changes.map((c) => c.label)} />, summary)}
    {target && visited && createPortal(<PortalContainerContext.Provider value={activity.portal}>
      <Activity target={target} log={page === "log"} />
    </PortalContainerContext.Provider>, activity.container)}
  </>
}
