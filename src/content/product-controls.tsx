import { useLayoutEffect, useRef, type ReactElement } from "react"
import { createPortal } from "react-dom"
import {
  ChevronDown, ChevronsDown, ChevronsUp, ChevronUp, ExternalLink, CircleHelp, Image, Loader2, Pencil, RefreshCw, Search, X,
} from "@/components/icons"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tooltip } from "@/components/ui/tooltip"
import { injector } from "@/bridge/erp-shell"

/*
 * 상품 양식의 버튼·링크·도움말·드롭다운을 공통 컴포넌트로 대체한다. 값과 검사, 실행은 원본이 맡는다.
 * 글자 입력칸과 체크·라디오는 Angular가 입력 중인 값을 직접 다루고 여러 행 선택 같은 원본 동작이 붙어 있어 모양만 맞춘다(overlays.ts).
 */
const BUTTON = "button.btn[type=button][ng-click]"
const ACTION = "span.defalut-btn[ng-click], .label[ng-click]:not(button), [ng-click]:has(> .pui-sync), [ng-click]:has(> .icon-pencil5)"
const LINK = 'a[href^="http"]'
const HELP = ".icon-help"
// 옵션 행은 수백 개까지 늘어나므로 원본 select를 쓴다.
const SELECT = "select.form-control:not([multiple],.select2-hidden-accessible,.table-gmp > tbody *)"
const OWNED = ".cke,.note-editor,.imgbox,.dropdown,.btn-group,[contenteditable=true]"

const disabled = (el: HTMLElement) => el.matches(":disabled,.disabled,[aria-disabled=true]")
const visible = (el: Element) => !el.matches(".ng-hide,.hide,[hidden],[aria-hidden=true]") &&
  (!(el instanceof HTMLElement) || el.style.display !== "none")

const ICONS = [
  ["i.fa-search", Search, "검색"], ["i.fa-remove", X, "선택 해제"], ["i.ico-image-hosting", Image, ""],
  ["i.fa-angle-double-up", ChevronsUp, "맨 위로"], ["i.fa-angle-up", ChevronUp, "위로"],
  ["i.fa-angle-down", ChevronDown, "아래로"], ["i.fa-angle-double-down", ChevronsDown, "맨 아래로"],
] as const

/** 원본 도움말 문구. 부트스트랩과 Angular 툴팁이 섞여 있고, 일부는 HTML로 적혀 있다. */
function tipOf(el: Element) {
  const raw = el.getAttribute("uib-tooltip") || el.getAttribute("data-original-title") || ""
  if (!raw || raw.includes("{{")) return ""
  if (el.getAttribute("data-html") !== "true" || !raw.includes("<")) return raw.trim()
  return new DOMParser().parseFromString(raw.replace(/<br\s*\/?>/gi, "\n"), "text/html").body.textContent?.trim() ?? ""
}

const tipOwner = (el: Element) => el.closest("[uib-tooltip],[data-original-title]") ?? el

const rowLabel = (el: Element) => el.closest("tr")?.querySelector(":scope > th")?.textContent?.replace(/\s+/g, " ").trim()

function describeButton(button: HTMLElement) {
  if (button.matches("[data-toggle],[ngf-select],[uib-popover]")) return
  const children = [...button.children].filter(el => !el.matches(HELP))
  if (button.matches(".btn-link")) {
    const arrows = children.filter(visible)
    if (arrows.length !== 1 || !arrows[0].matches("i.icon-arrow-up32,i.icon-arrow-down32")) return
    const expanded = arrows[0].matches(".icon-arrow-up32")
    return { text: "", Icon: expanded ? ChevronUp : ChevronDown, expanded, busy: false, label: (rowLabel(button) || "옵션") + (expanded ? " 접기" : " 펼치기") }
  }
  const text = button.textContent?.trim()
  const icon = children[0]
  const known = icon && ICONS.find(([match]) => icon.matches(match))
  if (children.length > 1 || (icon && !known && !icon.matches("i.fa-spinner,strong:only-child"))) return
  const busy = !!icon?.matches(".fa-spinner") && visible(icon)
  const Icon = busy ? Loader2 : known?.[1] ?? (text === "도움말" ? CircleHelp : undefined)
  const label = text || button.getAttribute("aria-label") || button.title || known?.[2]
  if (!label) return
  return { text, label, Icon, busy, expanded: undefined }
}

type Control = { el: HTMLElement; kind: "button" | "action" | "link" | "help" | "select" }

function kindOf(el: HTMLElement): Control["kind"] | undefined {
  if (!visible(el) || el.closest(OWNED)) return
  if (el instanceof HTMLSelectElement) return el.matches(SELECT) && !el.querySelector("optgroup") ? "select" : undefined
  if (el.matches(BUTTON)) return describeButton(el) && "button"
  if (el.matches(ACTION)) return "action"
  if (el.matches(LINK)) return !el.children.length && el.textContent?.trim() ? "link" : undefined
  return el.matches(HELP) || el.querySelector(HELP) ? tipOf(tipOwner(el)) && "help" || undefined : undefined
}

function find(panel: HTMLElement) {
  const found = new Map<HTMLElement, Control["kind"]>()
  const add = (el: HTMLElement | null) => {
    const kind = el && !found.has(el) && kindOf(el)
    if (el && kind) found.set(el, kind)
  }
  for (const form of panel.querySelectorAll(".prodform_add")) {
    form.querySelectorAll<HTMLElement>([BUTTON, ACTION, LINK, SELECT].join()).forEach(add)
    // 문구를 가진 요소에 글자가 함께 있으면 아이콘만 바꾼다. 버튼 안의 아이콘은 버튼이 함께 처리한다.
    for (const icon of form.querySelectorAll<HTMLElement>(HELP)) {
      if (icon.closest("button")) continue
      const owner = tipOwner(icon) as HTMLElement
      add(owner.textContent?.trim() || owner.childElementCount > 1 ? icon : owner)
    }
  }
  return found
}

function useHidden(el: HTMLElement, attribute = "data-whui-replaced") {
  useLayoutEffect(() => {
    el.setAttribute(attribute, "")
    return () => el.removeAttribute(attribute)
  }, [el, attribute])
}

const withTip = (tip: string, node: ReactElement, off: boolean) => !tip ? node :
  // 비활성 버튼은 마우스 이벤트를 받지 않으므로 감싼 요소에서 설명을 띄운다.
  <Tooltip content={tip}>{off ? <span className="inline-flex">{node}</span> : node}</Tooltip>

function ProductButton({ el }: { el: HTMLElement }) {
  useHidden(el)
  const description = describeButton(el)
  if (!description) return null
  const { text, label, Icon, expanded, busy } = description
  const off = disabled(el) || busy
  const tip = tipOf(el)
  // 구역으로 묶은 창에서는 저장만 강조하고 양식 안의 버튼은 같은 높이로 맞춘다. 표 안은 칸이 좁아 그대로 둔다.
  const plain = !!el.closest("[data-whui-product]")
  return withTip(tip, <Button aria-label={label} title={tip ? undefined : el.title || (!text ? label : undefined)}
    aria-expanded={expanded} aria-busy={busy || undefined} disabled={off}
    variant={!plain && el.matches(".btn-primary,.btn-success,.btn-info") ? "default" : el.matches(".btn-danger") ? "destructive" : "outline"}
    size={expanded !== undefined ? "icon-sm" : !text ? "icon" : el.matches(".btn-xs,.btn-sm") && !(plain && !el.closest(".table-gmp")) ? "sm" : "default"}
    onClick={event => {
      event.stopPropagation()
      const current = describeButton(el)
      if (el.isConnected && !disabled(el) && current && !current.busy) el.click()
    }}>
    {Icon && <Icon className={busy ? "motion-safe:animate-spin" : undefined}/>}{text}
  </Button>, off)
}

/** 원본이 span·div에 붙인 동작. 글자가 있으면 버튼이나 링크, 없으면 아이콘 버튼으로 그린다. */
function ProductAction({ el }: { el: HTMLElement }) {
  useHidden(el)
  const text = el.textContent?.trim()
  const sync = !!el.querySelector(".pui-sync")
  const label = text || (sync ? "판매가능재고를 판매수량에 입력" : "옵션명 수정")
  const run = (event: React.MouseEvent) => {
    event.stopPropagation()
    if (el.isConnected && !disabled(el)) el.click()
  }
  if (text) return el.matches(".label")
    ? <Button variant="link" size="sm" className="h-5 px-0" disabled={disabled(el)} onClick={run}>{text}</Button>
    : <Button variant="outline" disabled={disabled(el)} onClick={run}>{text}</Button>
  return withTip(tipOf(el) || label, <Button variant="ghost" size="icon-xs" className="text-muted-foreground" aria-label={label}
    disabled={disabled(el)} onClick={run}>{sync ? <RefreshCw/> : <Pencil/>}</Button>, disabled(el))
}

function ProductLink({ el }: { el: HTMLElement }) {
  useHidden(el)
  const { href, target } = el as HTMLAnchorElement
  return <Button asChild variant="link" size="sm" className="h-5 gap-1 px-0 has-[>svg]:px-0">
    <a href={href} target={target || undefined} rel="noopener noreferrer">{el.textContent?.trim()}<ExternalLink className="size-3"/></a>
  </Button>
}

/** 도움말은 입력 순서(Tab)에 끼지 않는다. 원본도 포커스를 받지 않았다. */
function ProductHelp({ el }: { el: HTMLElement }) {
  useHidden(el)
  const tip = tipOf(tipOwner(el))
  return <Tooltip content={tip}>
    <Button variant="ghost" size="icon-xs" tabIndex={-1} aria-label={"도움말: " + tip}
      className="cursor-help rounded-full text-subtle-foreground hover:text-foreground"
      onClick={event => { event.preventDefault(); event.stopPropagation() }}><CircleHelp/></Button>
  </Tooltip>
}

function ProductSelect({ el }: { el: HTMLSelectElement }) {
  const trigger = useRef<HTMLButtonElement>(null)
  // 원본은 투명하게 남긴다. 필수 항목 검사가 원본에 포커스를 주면 보이는 드롭다운으로 넘긴다.
  useHidden(el, "data-whui-proxied")
  useLayoutEffect(() => {
    const before = el.getAttribute("tabindex")
    const focus = () => trigger.current?.focus()
    el.tabIndex = -1
    el.addEventListener("focus", focus)
    return () => {
      el.removeEventListener("focus", focus)
      if (before === null) el.removeAttribute("tabindex")
      else el.setAttribute("tabindex", before)
    }
  }, [el])
  // 값이 비었거나 겹치는 항목이 있어 순번으로 고른다.
  const options = [...el.options].map((option, index) => ({ option, index })).filter(({ option }) => !option.hidden && !option.value.startsWith("?"))
  const selected = options.some(({ index }) => index === el.selectedIndex) ? String(el.selectedIndex) : ""
  return <Select value={selected} disabled={el.disabled} onValueChange={value => {
    if (!value || !el.isConnected || el.disabled || Number(value) === el.selectedIndex) return
    el.selectedIndex = Number(value)
    el.dispatchEvent(new Event("change", { bubbles: true }))
  }}>
    <SelectTrigger ref={trigger} className="w-full" aria-label={el.getAttribute("aria-label") || rowLabel(el) || "선택"}
      aria-invalid={el.matches(".ng-invalid.ng-dirty") || undefined}>
      <SelectValue placeholder="선택"/>
    </SelectTrigger>
    <SelectContent className="max-h-[min(320px,var(--radix-select-content-available-height))]">
      {options.map(({ option, index }) => <SelectItem key={index} value={String(index)} disabled={option.disabled}>
        {option.text.trim() || "선택"}
      </SelectItem>)}
    </SelectContent>
  </Select>
}

function ProductControl({ el, kind }: Control) {
  switch (kind) {
    case "button": return <ProductButton el={el}/>
    case "action": return <ProductAction el={el}/>
    case "link": return <ProductLink el={el}/>
    case "help": return <ProductHelp el={el}/>
    case "select": return <ProductSelect el={el as HTMLSelectElement}/>
  }
}

function placeHost(host: HTMLElement, el: HTMLElement, kind: Control["kind"]) {
  const { style } = host
  if (kind === "select") {
    // 원본의 폭·여백 클래스를 물려받는다.
    host.className = [...el.classList].filter(name => /^(?:full|half|third)-width$|^m[lrtb]?-\d+$/.test(name)).join(" ")
    style.display = "block"
    style.width = el.style.width || (host.className.includes("-width") ? "" : "100%")
    // 원본 폭에 맞춰 줄어들던 표 칸(일괄입력)이 고른 글자에 따라 움직이지 않게 한다.
    if (el.parentElement?.matches(".input-group-btn")) style.minWidth = "112px"
    return
  }
  style.display = "inline-flex"
  style.verticalAlign = "middle"
  if (el.matches(".ml-10,.ml-5")) style.marginLeft = el.matches(".ml-10") ? "8px" : "4px"
  if (el.matches(".mb-5")) style.marginBottom = "4px"
  // 입력칸 바로 아래에 오는 안내 링크
  if (kind === "link" || kind === "action" && el.matches(".label")) style.marginTop = "4px"
  if (kind === "help") {
    // 24px 버튼이 20px 줄 높이를 늘리지 않게 한다. 양식 라벨에서는 모두 오른쪽 끝에 맞춘다.
    style.marginBlock = "-2px"
    if (el.matches(".fl-r") || el.parentElement?.matches(".table-p:not([data-whui-rows]) > tbody > tr > th")) style.float = "right"
  }
  if (kind === "action" && !el.textContent?.trim() && el.style.position === "absolute") {
    Object.assign(style, { position: "absolute", right: "4px", top: "50%", transform: "translateY(-50%)" })
  }
}

/** Angular가 모델 값을 바꾸면 DOM 이벤트 없이 select가 바뀐다. 갱신 주기가 끝날 때마다 다시 읽는다. */
function onDigest(update: () => void): () => void {
  try {
    return injector().get("$rootScope").$watch(update)
  } catch {
    return () => {}
  }
}

// Angular가 탭의 양식을 다시 만들 때도 원본 옆에만 붙인다. 같은 창의 스타일 시트를 공유한다.
export function productControls(panel: HTMLElement, container: HTMLElement, changed: () => void) {
  const hosts = new Map<HTMLElement, { host: HTMLElement; key: string; kind: Control["kind"] }>()
  const css = (container.getRootNode() as ShadowRoot).querySelector("style")
  let sheet: CSSStyleSheet | undefined
  if (css && typeof CSSStyleSheet !== "undefined" && "replaceSync" in CSSStyleSheet.prototype) {
    sheet = new CSSStyleSheet()
    sheet.replaceSync(css.textContent ?? "")
  }
  let frame = 0
  let seq = 0
  let state = ""
  const schedule = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0
      // 나머지 변화는 DOM 감시가 알린다. 글자를 넣을 때마다 다시 그리지 않도록 드롭다운이 달라졌을 때만 알린다.
      const next = [...hosts.keys()].map(el => el instanceof HTMLSelectElement
        ? [el.selectedIndex, el.options.length, el.disabled].join() : "").join("|")
      if (next === state) return
      state = next
      changed()
    })
  }
  const unwatch = onDigest(schedule)
  panel.addEventListener("change", schedule)
  return {
    render() {
      const found = find(panel)
      for (const [el, { host, kind }] of hosts) {
        if (found.get(el) === kind && host.previousElementSibling === el) continue
        host.remove()
        hosts.delete(el)
      }
      for (const [el, kind] of found) {
        if (hosts.has(el)) continue
        const host = document.createElement("span")
        placeHost(host, el, kind)
        const root = host.attachShadow({ mode: "open" })
        if (sheet) root.adoptedStyleSheets = [sheet]
        else if (css) root.append(css.cloneNode(true))
        el.after(host)
        hosts.set(el, { host, kind, key: String(++seq) })
      }
      return Array.from(hosts, ([el, { host, key, kind }]) =>
        createPortal(<ProductControl el={el} kind={kind}/>, host.shadowRoot!, key))
    },
    dispose() {
      cancelAnimationFrame(frame)
      unwatch()
      panel.removeEventListener("change", schedule)
      for (const { host } of hosts.values()) host.remove()
      hosts.clear()
    },
  }
}
