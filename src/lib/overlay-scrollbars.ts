import { OverlayScrollbars } from "overlayscrollbars"

// 업무 탭과 아이콘 레일은 의도적으로 막대를 숨긴다. 표 내부 래퍼는 바깥 표가 스크롤한다.
const selector = ":is(.overflow-auto,.overflow-x-auto,.overflow-y-auto):not([data-slot=table-container])"

// OverlayScrollbars는 자식을 다시 붙인 뒤 document.activeElement로 복구한다.
// Shadow DOM에서는 호스트만 보이므로, 같은 영역에서 사라진 확인 버튼과 입력칸의 초점만 돌려준다.
export function restoreScrollFocus(root: ShadowRoot, viewport: HTMLElement, previous: Element | null) {
  if (!previous || root.activeElement || !viewport.contains(previous)) return
  if (!previous.matches("[data-confirm-focus]:enabled") && !previous.matches("input:enabled, textarea:enabled, select:enabled")) return
  const doc = root.ownerDocument
  if (doc.activeElement && doc.activeElement !== doc.body && doc.activeElement !== root.host) return
  ;(previous as HTMLElement).focus({ preventScroll: true })
}

export function installScrollbars(root: ShadowRoot) {
  const active = new Map<HTMLElement, OverlayScrollbars>()

  function sync(el: HTMLElement) {
    const enabled = el.matches(selector) && !el.classList.contains("[scrollbar-width:none]")
    if (!enabled) {
      active.get(el)?.destroy()
      active.delete(el)
    } else if (!active.has(el)) {
      // 가상 목록과 고정 열이 참조하는 스크롤 요소를 유지한다.
      const table = el.matches('[role="grid"]') ? el.querySelector("table") : null
      const focused = root.activeElement
      const instance = OverlayScrollbars(
        { target: el, elements: { viewport: el } },
        {
          overflow: { x: el.classList.contains("overflow-x-hidden") ? "hidden" : "scroll" },
          scrollbars: { theme: "os-theme-app", clickScroll: "instant" },
          // 가상 행 교체마다 scrollHeight를 다시 읽지 않는다. 표의 실제 크기 변화만 아래에서 알린다.
          ...(table && { update: { elementEvents: null, ignoreMutation: (change: MutationRecord) => table.contains(change.target) } }),
        },
      )
      active.set(el, instance)
      restoreScrollFocus(root, el, focused)
      if (table) {
        const size = new ResizeObserver(() => instance.update(true))
        size.observe(table)
        instance.on("destroyed", () => size.disconnect())
      }
    }
  }

  const observer = new MutationObserver(records => {
    for (const [el, instance] of active) {
      if (!root.contains(el)) {
        instance.destroy()
        active.delete(el)
      }
    }
    for (const record of records) {
      if (record.type === "attributes" && record.target instanceof HTMLElement) {
        sync(record.target)
      }
      for (const node of record.addedNodes) {
        if (!(node instanceof HTMLElement) || !root.contains(node)) continue
        sync(node)
        node.querySelectorAll<HTMLElement>(selector).forEach(sync)
      }
    }
  })
  observer.observe(root, { subtree: true, childList: true, attributeFilter: ["class"] })
}
