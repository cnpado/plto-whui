/*
 * 편집기 오른쪽에 드로어 자리를 낸다. 편집기를 다른 요소 안으로 옮기면 본문 iframe이 다시 열려 내용이 사라지므로,
 * 편집기는 그 자리에 두고 앞에 둔 요소를 오른쪽으로 띄운 다음 편집기 폭만 줄인다.
 */
type Any = any
const DRAWER = 256
const GAP = 16
const WIDTH = `calc(100% - ${DRAWER + GAP}px)`
// 창의 머리말, 아래 버튼, 구역 제목과 이미지 줄을 뺀 높이. 구역 전체가 한 화면에 들어온다.
const AROUND = 336
const LEAST = 400

export function besideEditor(editor: Any, box: HTMLElement) {
  const host = document.createElement("div")
  host.setAttribute("data-whui-images", "")
  host.style.cssText = `display: none; float: right; width: ${DRAWER}px`
  box.before(host)
  const { width: original, boxSizing } = box.style
  let shown = false
  /** 드로어를 열며 키운 높이. 사용자가 편집기 높이를 바꾸면 닫을 때 되돌리지 않는다. */
  let grown: { from: number; to: number } | null = null

  function fit() {
    if (!shown) return
    // 전체 화면으로 키운 편집기는 드로어를 덮는다. 원래 크기로 돌아오면 다시 맞춘다.
    if (box.querySelector(":scope > .cke_maximized")) return
    if (box.style.width !== WIDTH) box.style.width = WIDTH
    const height = box.offsetHeight + "px"
    if (box.offsetHeight && host.style.height !== height) host.style.height = height
  }
  function grow() {
    if (!shown || grown || editor.status !== "ready" || !box.offsetHeight) return
    const from = box.offsetHeight
    const to = Math.max(from, LEAST, window.innerHeight - AROUND)
    if (to > from) editor.resize(null, to)
    grown = { from, to: box.offsetHeight }
    fit()
  }
  const observer = new ResizeObserver(() => { grow(); fit() })
  observer.observe(box)
  const ready = editor.on("instanceReady", grow)

  function show(next: boolean) {
    if (next === shown) return
    shown = next
    host.style.display = next ? "block" : "none"
    if (next) {
      box.style.boxSizing = "border-box"
      fit()
      grow()
      return
    }
    box.style.width = original
    box.style.boxSizing = boxSizing
    if (grown && grown.to > grown.from && box.offsetHeight === grown.to && editor.status === "ready") editor.resize(null, grown.from)
    grown = null
  }
  return {
    host,
    show,
    dispose() {
      observer.disconnect()
      ready?.removeListener()
      if (box.isConnected) show(false)
      host.remove()
    },
  }
}
