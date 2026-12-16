import { useLayoutEffect, type RefObject } from "react"
import { flushSync } from "react-dom"

// 표와 상세 패널의 편집기만 등록한다. 검색·메모 입력에는 개입하지 않는다.
const editors = new WeakMap<Element, () => boolean>()

export function useSheetEditor(ref: RefObject<HTMLElement | null>, commit: () => boolean) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    editors.set(el, commit)
    return () => { editors.delete(el) }
  })
}

/** 현재 표의 '저장…' 버튼까지만 연결한다. 최종 저장은 확인창에서 직접 수행한다. */
export function useSheetSave(
  scope: RefObject<HTMLElement | null>,
  review: RefObject<HTMLButtonElement | null>,
  enabled: boolean,
  reviewing: boolean,
) {
  useLayoutEffect(() => {
    if (!enabled) return
    function onKey(event: KeyboardEvent) {
      if (!event.ctrlKey || event.altKey || event.shiftKey || event.metaKey ||
          (event.code !== "KeyS" && event.key.toLowerCase() !== "s") || event.defaultPrevented) return
      const sheet = scope.current
      const path = event.composedPath()
      const target = path[0]
      if (!sheet || !(target instanceof Element) || !sheet.getClientRects().length ||
          sheet.closest("[inert]") || !sheet.checkVisibility({ checkVisibilityCSS: true })) return
      if (target !== document.body && target.getRootNode() !== sheet.getRootNode()) return
      const editor = path.find(node => node instanceof Element && editors.has(node))
      if (!reviewing && !editor) {
        if (target.closest("input, textarea, select, [contenteditable], [role=dialog], [role=menu]")) return
        if (!review.current && !target.closest("[role=grid]")) return
      }
      event.preventDefault()
      event.stopPropagation()
      if (reviewing || event.repeat || event.isComposing || event.keyCode === 229) return
      if (editor instanceof Element) {
        // 첫 칸을 고치는 도중이면 초안을 먼저 반영해야 저장 버튼이 생긴다.
        let valid = false
        flushSync(() => { valid = editors.get(editor)?.() ?? false })
        if (!valid) return
      }
      review.current?.click()
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [scope, review, enabled, reviewing])
}
