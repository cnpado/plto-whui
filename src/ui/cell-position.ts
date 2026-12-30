/** 칸에서 4px, 화면 가장자리에서 8px. 실제 줄바꿈으로 높이가 달라지면 다시 맞춘다. */
export type CellRect = { left: number; top: number; bottom: number }
export function cellPosition(anchor: CellRect, width: number, height: number, viewWidth: number, viewHeight: number) {
  const below = anchor.bottom + 4
  const above = anchor.top - height - 4
  const preferBelow = below + height <= viewHeight - 8 || (above < 8 && viewHeight - anchor.bottom >= anchor.top)
  return {
    left: Math.max(8, Math.min(anchor.left, viewWidth - width - 8)),
    top: Math.max(8, Math.min(preferBelow ? below : above, viewHeight - height - 8)),
  }
}
