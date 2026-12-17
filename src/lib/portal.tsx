import { createContext, useContext } from "react"

/**
 * Radix 팝업(메뉴 등)을 그릴 자리. 기본값(document.body)에 그리면 Shadow DOM 밖이라 Tailwind 스타일이 닿지 않는다.
 * main.tsx가 Shadow root 안의 요소를 넣어 준다.
 */
export const PortalContainerContext = createContext<HTMLElement | null>(null)

export function usePortalContainer(): HTMLElement | undefined {
  return useContext(PortalContainerContext) ?? undefined
}

/**
 * Shadow root 안에서 포커스가 옮겨 가면(예: 메뉴 항목 → 다른 항목) 브라우저는 focusin을 document까지 올려 보내지 않는다.
 * 재지정된 target과 relatedTarget이 둘 다 같은 호스트가 되기 때문이다. Radix 하위 메뉴는 document의 focusin으로
 * 「포커스가 밖으로 나갔다」를 알아 닫히므로, 그대로 두면 다른 항목에 마우스를 올려도 하위 메뉴가 남는다.
 * root 안의 focusin마다 document에 focusin을 한 번 더 알린다. 포커스가 그 층 안에 있으면 Radix가 스스로 무시한다.
 */
export function bridgeShadowFocus(root: ShadowRoot): () => void {
  const relay = () => document.dispatchEvent(new FocusEvent("focusin"))
  root.addEventListener("focusin", relay)
  return () => root.removeEventListener("focusin", relay)
}
