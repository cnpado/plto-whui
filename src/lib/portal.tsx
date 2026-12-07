import { createContext, useContext } from "react"

/**
 * Radix 팝업(메뉴 등)을 그릴 자리. 기본값(document.body)에 그리면 Shadow DOM 밖이라 Tailwind 스타일이 닿지 않는다.
 * main.tsx가 Shadow root 안의 요소를 넣어 준다.
 */
export const PortalContainerContext = createContext<HTMLElement | null>(null)

export function usePortalContainer(): HTMLElement | undefined {
  return useContext(PortalContainerContext) ?? undefined
}
