/*
 * 상품 양식에서 CSS가 골라야 하는 줄과 묶음에 표시를 붙인다.
 * 같은 조건을 :has()로 쓰면 브라우저가 창 안의 어떤 변화에도 전체 스타일을 다시 계산한다. 옵션이 많은 상품은 그때마다 0.1초 가까이 멈춘다.
 */
const CONTROL = ".form-control, button, .bootstrap-tagsinput, .radio-inline, .checkbox-inline, .checkbox"

export type Mark = [attribute: string, value: string | null]

function set(el: Element, [name, value]: Mark) {
  if (el.getAttribute(name) === value) return
  if (value === null) el.removeAttribute(name)
  else el.setAttribute(name, value)
}

/** 이름과 입력 칸이 나란한 줄은 "text", 그 안에 누르거나 적는 것이 있으면 "control". */
export function labelMark(row: Element): string | null {
  const cells = [...row.children]
  if (!cells.some((el) => el.tagName === "TH") || !cells.some((el) => el.tagName === "TD")) return null
  return cells.some((el) => el.tagName === "TD" && el.querySelector(CONTROL)) ? "control" : "text"
}

/** 다음 줄이 이름과 한 칸뿐이면 윗줄이 남는 칸의 아래 선을 그린다. */
export function shortNext(row: Element): boolean {
  const next = row.nextElementSibling
  const cell = next?.children[1]
  return next?.tagName === "TR" && next.children.length === 2 && cell?.tagName === "TD" && cell.getAttribute("colspan") === "1"
}

export function markForm(panel: Element) {
  for (const row of panel.querySelectorAll(":is(.table-p, .table-gmp) > tbody > tr")) {
    set(row, ["data-whui-labelled", row.parentElement!.parentElement!.matches(".table-p") ? labelMark(row) : null])
    set(row, ["data-whui-short-next", shortNext(row) ? "" : null])
  }
  for (const group of panel.querySelectorAll(".input-group")) {
    const suffixed = [...group.children].some((el) => el.matches(".form-control + .input-group-addon"))
    set(group, ["data-whui-suffixed", suffixed ? "" : null])
  }
  for (const table of panel.querySelectorAll("#testRows")) {
    set(table, ["data-whui-names", table.querySelector('col[ng-if="attr1"]')?.getAttribute("width") ?? ""])
  }
}
