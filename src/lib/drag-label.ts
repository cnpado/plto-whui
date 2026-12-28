/** 끄는 동안 마우스 옆에 개수를 보이고, 끝나면 정리한다. 줄이 스크롤로 사라지면 dragend가 오지 않아 다음 마우스 움직임으로도 끝낸다. */
export function trackDrag(data: DataTransfer | null, row: Element, text: string, onEnd: () => void) {
  if (data) {
    data.effectAllowed = "move"
    data.setData("text/plain", text)
    const chip = document.createElement("span")
    chip.textContent = text
    chip.className = "fixed -left-96 top-0 rounded-md bg-primary px-3 py-1 text-table font-semibold text-primary-foreground"
    row.closest('[role="grid"]')?.append(chip)
    data.setDragImage(chip, -12, -8)
    setTimeout(() => chip.remove())
  }
  const events = ["dragend", "drop", "pointermove", "pointerdown"]
  const end = () => {
    events.forEach((name) => window.removeEventListener(name, end))
    onEnd()
  }
  setTimeout(() => events.forEach((name) => window.addEventListener(name, end)))
}
