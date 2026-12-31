import { labelOf, toneOf, type TNode } from "./template"
import type { Tone } from "@/lib/display"

/**
 * 공용 표가 그대로 옮길 수 있는 셀 템플릿인지. 입력칸, 플토 전용 부품, 조건부 표시, 바탕색으로 뜻을 나타내는 칸,
 * 따로 붙은 처리기에 기대는 링크는 옮기면 기능이나 뜻을 잃으므로 원본 표를 쓴다.
 */
const UNSUPPORTED = /<(?:input|select|textarea|table|iframe|svg)\b|<[a-z]+-[a-z]|\bng-(?:model|change|if|show|hide|repeat|bind-html|dblclick)\b|style\s*=\s*["'][^"']*background|<a\b(?![^>]*ng-click)/i
export const drawable = (template: string) => !UNSUPPORTED.test(template)

/** 버튼이 든 칸이 잘리지 않을 폭. 글자 12px, 버튼 좌우 여백과 사이 간격을 더한다. */
export function buttonsWidth(nodes: TNode[]): number {
  return nodes.reduce((sum, n) => n.t === "text" ? sum
    : sum + (n.tag === "button" ? labelOf(n.children).length * 12 + 24 : buttonsWidth(n.children)), 0)
}

/** 플토의 읽기 전용 목록 표에서 읽은 내용 */
export type NativeItem =
  | { kind: "text" | "status"; text: string; tone: Tone }
  | { kind: "image"; src: string }
  | { kind: "button" | "link"; text: string; disabled: boolean; pressed: boolean; click: () => void }
export interface NativeList {
  columns: { title: string; width?: number | string }[]
  /** marked: 원본이 색으로 짚은 줄 */
  rows: { marked: boolean; cells: NativeItem[][] }[]
  /** 「내역이 없습니다」처럼 한 칸으로 합친 안내 줄의 글자 */
  message?: string
}

const shown = (el: Element) => !el.matches(".ng-hide,.hide,[hidden]")
const clean = (text: string) => text.replace(/\s+/g, " ")
const text = (el: Element) => clean(el.textContent ?? "").trim()

function itemTone(el: Element, inherited: Tone): Tone {
  if (el.matches(".validation-valid-label")) return "success"
  if (el.matches("[class*=validation-error]")) return "danger"
  return toneOf([...el.classList].filter(name => /^(text|bg|label|badge)-/.test(name))) ?? inherited
}

/** 칸 내용을 글자, 배지, 이미지, 버튼으로 나눈다. 모르는 동작이 붙어 있으면 false. */
function readItems(el: Element, tone: Tone, out: NativeItem[]): boolean {
  for (const node of el.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      const value = clean(node.textContent ?? "")
      const last = out.at(-1)
      if (last?.kind === "text" && (last.tone === tone || !value.trim())) last.text += value
      else if (value.trim()) out.push({ kind: "text", text: value, tone })
      continue
    }
    if (!(node instanceof HTMLElement) || !shown(node)) continue
    const own = itemTone(node, tone)
    if (node instanceof HTMLImageElement) out.push({ kind: "image", src: node.src })
    else if (node.matches("button,a")) {
      if (!node.hasAttribute("ng-click")) return false
      const disabled = node.hasAttribute("disabled")
      out.push({
        kind: node.tagName === "A" ? "link" : "button", text: text(node), disabled,
        // 고른 항목을 색으로 나타내는 버튼(ng-class로 btn-primary를 켜고 끈다)
        pressed: !!node.getAttribute("ng-class")?.includes("btn-primary") && node.classList.contains("btn-primary"),
        click: () => { if (node.isConnected && !node.hasAttribute("disabled")) node.click() },
      })
    } else if (node.hasAttribute("ng-click")) return false
    else if (node.matches(".label,.badge,[class*=validation-]")) {
      if (text(node)) out.push({ kind: "status", text: text(node), tone: own })
    } else if (node.matches(".spinner")) out.push({ kind: "text", text: "확인 중…", tone })
    else if (!readItems(node, own, out)) return false
  }
  return true
}

const widthOf = (el?: Element | null) => {
  const value = el?.getAttribute("width") || (el as HTMLElement | undefined)?.style?.width
  return value ? /^\d+$/.test(value) ? Number(value) : value : undefined
}

/** 구조가 예상과 다르면 null. 이때는 원본 표를 그대로 보인다. */
export function readNativeList(table: HTMLTableElement): NativeList | null {
  if (table.querySelector("input,select,textarea,table,[contenteditable],[ng-dblclick],tr[ng-click],td[ng-click],th [ng-click],th button")) return null
  for (const el of table.querySelectorAll("*")) if (el.tagName.includes("-")) return null
  const rows = [...table.rows].filter(shown).map(row => ({
    marked: row.matches(".blue-bg,.selected,.table-selected"), cells: [...row.cells].filter(shown),
  }))
  const heads = rows.filter(({ cells }) => cells.length && cells.every(cell => cell.tagName === "TH"))
  if (heads.length !== 1 || rows.find(({ cells }) => cells.length) !== heads[0]) return null
  const head = heads[0].cells
  if ([...table.rows].some(row => [...row.cells].some(cell => cell.rowSpan > 1)) || head.some(cell => cell.colSpan > 1)) return null
  const cols = [...table.querySelectorAll(":scope > colgroup > col")].filter(shown)
  const list: NativeList = {
    columns: head.map((cell, i) => ({ title: text(cell), width: widthOf(cols.length === head.length ? cols[i] : cell) ?? widthOf(cell) })),
    rows: [],
  }
  for (const { marked, cells } of rows) {
    if (cells === head || !cells.length) continue
    if (cells.length === 1 && cells[0].colSpan > 1) {
      if (cells[0].querySelector("[ng-click],button,a")) return null
      list.message = text(cells[0])
      continue
    }
    if (cells.length !== head.length || cells.some(cell => cell.tagName !== "TD" || cell.colSpan > 1)) return null
    const items: NativeItem[][] = []
    for (const cell of cells) {
      const found: NativeItem[] = []
      if (!readItems(cell, itemTone(cell, null), found)) return null
      items.push(found)
    }
    list.rows.push({ marked, cells: items })
  }
  return list
}
