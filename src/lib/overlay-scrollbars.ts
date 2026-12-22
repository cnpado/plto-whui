import { OverlayScrollbars } from "overlayscrollbars"

// 업무 탭과 아이콘 레일은 의도적으로 막대를 숨긴다. 표 내부 래퍼는 바깥 표가 스크롤한다.
const selector = ":is(.overflow-auto,.overflow-x-auto,.overflow-y-auto):not([data-slot=table-container])"

export function installScrollbars(root: ShadowRoot) {
  const active = new Map<HTMLElement, OverlayScrollbars>()

  function sync(el: HTMLElement) {
    const enabled = el.matches(selector) && !el.classList.contains("[scrollbar-width:none]")
    if (!enabled) {
      active.get(el)?.destroy()
      active.delete(el)
    } else if (!active.has(el)) {
      // 가상 목록과 고정 열이 참조하는 스크롤 요소를 유지한다.
      active.set(el, OverlayScrollbars(
        { target: el, elements: { viewport: el } },
        {
          overflow: { x: el.classList.contains("overflow-x-hidden") ? "hidden" : "scroll" },
          scrollbars: { theme: "os-theme-app", clickScroll: "instant" },
        },
      ))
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
