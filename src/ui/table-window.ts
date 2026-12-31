type Item = { index: number; start: number; end: number }
type Position = { top: number; height: number }

/** 화면 밖의 활성 행 한 줄만 더 그린다. 앞뒤 빈 줄 높이에 입력 행이 중복으로 포함되지 않게 한다. */
export function visibleRows(items: Item[], active: number, positions: Position[]) {
  const pos = positions[active]
  if (!pos || !items.length || (items[0].index <= active && active <= items[items.length - 1].index)) return items
  const row = { index: active, start: pos.top, end: pos.top + pos.height }
  return active < items[0].index ? [row, ...items] : [...items, row]
}

/** 열 제목은 1행이다. 펼친 합포장 상세도 표에서 별도 행을 차지한다. */
export function rowPositions(count: number, height: number, gap: number, extraHeight: number,
  groupOf: number[], expanded: (i: number) => boolean) {
  let top = gap
  let row = 1
  const positions = Array.from({ length: count }, (_, i) => {
    const more = expanded(i)
    const size = height + (more ? extraHeight : 0) + (groupOf[i + 1] !== groupOf[i] ? gap : 0)
    const position = { top, height: size, row: ++row }
    if (more) row++
    top += size
    return position
  })
  return { positions, rowCount: row }
}
