/** 같은 높이의 Bootstrap 창은 뒤에 붙은 창이 위에 그려진다. */
export function topDialog(modal: HTMLElement) {
  let top: HTMLElement | undefined
  let highest = -Infinity
  for (const el of modal.ownerDocument.querySelectorAll<HTMLElement>(".modal")) {
    if (!el.getClientRects().length) continue
    const style = modal.ownerDocument.defaultView!.getComputedStyle(el)
    if (style.visibility === "hidden") continue
    const z = Number(style.zIndex) || 0
    if (z >= highest) {
      top = el
      highest = z
    }
  }
  return top === modal
}

/** 바깥 클릭은 원본의 배경 처리와 상세 창의 닫기 버튼 중 한 경로로만 전달한다. */
export function watchOutside(modal: HTMLElement, blocked: () => boolean, leave: () => void) {
  const win = modal.ownerDocument.defaultView!
  let armed = false
  const down = (event: PointerEvent) => {
    armed = event.target === modal && event.button === 0 && event.offsetX < modal.clientWidth &&
      topDialog(modal) && !blocked()
  }
  const click = (event: MouseEvent) => {
    const outside = armed
    armed = false
    if (event.target !== modal) return
    // 원본은 같은 클릭으로 그 시점의 최상단 창을 닫을 수 있다. 먼저 배경 클릭을 소비한다.
    event.preventDefault()
    event.stopImmediatePropagation()
    if (outside && topDialog(modal) && !blocked()) leave()
  }
  const escape = (event: KeyboardEvent) => {
    // 첫 Esc는 원본에 맡기고, 키를 누른 채 위 창이 사라져도 뒤 창으로 반복 전달하지 않는다.
    if (event.key !== "Escape" || !event.repeat || !topDialog(modal)) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  const capture = { capture: true }
  win.addEventListener("pointerdown", down, capture)
  win.addEventListener("keydown", escape, capture)
  modal.addEventListener("click", click, capture)
  return () => {
    win.removeEventListener("pointerdown", down, capture)
    win.removeEventListener("keydown", escape, capture)
    modal.removeEventListener("click", click, capture)
  }
}
