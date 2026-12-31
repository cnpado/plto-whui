export type DropHint = {key:string; side:"before"|"after"}

// 가장 가까운 구간에 맞추면 실제 위치와의 차이는 반 구간 이하다.
// 양쪽 한 구간만 더 그려도 빠른 이동을 위한 여유가 남는다.
const STEP = 320
export const columnOrigin = (left: number) => Math.round(Math.max(0, left) / STEP) * STEP

export function bodyColumns<T extends { id: string; width: number; pinned: boolean }>(
  columns: T[], origin: number, viewport: number, keep?: string,
) {
  const cells: ({ column: T; index: number } | { span: number; index: number })[] = []
  let x = 0
  let fixed = 0
  for (const [index, column] of columns.entries()) {
    const right = x + column.width
    if (column.pinned) fixed += column.width
    if (column.pinned || column.id === keep || viewport <= 0 ||
        (right > origin + fixed - STEP && x < origin + viewport + STEP)) {
      cells.push({ column, index })
    } else {
      const last = cells.at(-1)
      if (last && "span" in last) last.span++
      else cells.push({ span: 1, index })
    }
    x = right
  }
  return cells
}

// 실제 열 순서는 드롭할 때만 바꾼다. 사이에 있는 열은 원본 폭만큼 밀어낸다.
export function previewOffsets(columns:{id:string; width:number}[], source:string|null, hint:DropHint|null) {
  const offsets = new Map<string,number>()
  if (!source || !hint || source===hint.key) return offsets
  const from = columns.findIndex(c=>c.id===source)
  const target = columns.findIndex(c=>c.id===hint.key)
  if (from<0 || target<0) return offsets
  const end = target + Number(hint.side==="after")
  const direction = end>from ? 1 : -1
  let distance = 0
  for (let i=Math.min(from,end); i<Math.max(from,end); i++) {
    if (i===from) continue
    distance += columns[i].width * direction
    offsets.set(columns[i].id,-direction * columns[from].width)
  }
  if (distance) offsets.set(source,distance)
  return offsets
}

// 플토의 최소·최대 폭은 그대로 존중한다. 자동 맞춤은 잘리지 않도록 올린다.
export function columnWidth(width: number, min: number, max: number, mode: "drag" | "fit") {
  if (width <= min) return min
  if (width >= max) return max
  const units = mode === "fit" ? Math.ceil(width / 4) : Math.round(width / 4)
  return Math.max(min, Math.min(max, units * 4))
}

export function widthByKey(width: number, min: number, max: number, direction: "ArrowLeft" | "ArrowRight", large: boolean) {
  const delta = (direction === "ArrowLeft" ? -1 : 1) * (large ? 48 : 8)
  return columnWidth(width + delta, min, max, "drag")
}

// 가상 스크롤 밖의 값은 글꼴로 재고, 실제 렌더링된 칸은 아이콘·배지·여백까지 잰다.
export function contentWidth(header:HTMLTableCellElement, values:Iterable<string>, min:number, max:number) {
  const table = header.closest("table")!
  const cells = Array.from(table.querySelectorAll<HTMLTableCellElement>(
    `tbody td[data-cell][aria-colindex="${header.cellIndex+1}"]`))
  const probe = document.createElement("div")
  probe.inert = true
  probe.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;width:max-content;pointer-events:none"
  for (const cell of [header,...cells]) {
    const clone = cell.cloneNode(true) as HTMLElement
    clone.style.cssText = "display:block;position:static;width:max-content;max-width:none"
    clone.querySelector('[role="separator"]')?.remove()
    probe.append(clone)
  }
  table.parentElement!.append(probe)
  try {
    let width = probe.getBoundingClientRect().width + 8
    const ctx = document.createElement("canvas").getContext("2d")
    if (ctx) {
      const style = getComputedStyle(cells[0] ?? table)
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      for (const value of values) {
        if (width>=max) break
        width = Math.max(width,ctx.measureText(value).width+20)
      }
    }
    return columnWidth(width, min, max, "fit")
  } finally { probe.remove() }
}
