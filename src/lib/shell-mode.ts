import { useSyncExternalStore } from "react"

/** 새 화면 틀이 켜져 있는지(<html data-pa-ux-shell="on">). */
export const isShell = () => document.documentElement.getAttribute("data-pa-ux-shell") === "on"

function subscribe(cb: () => void) {
  const mo = new MutationObserver(cb)
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-pa-ux-shell"] })
  return () => mo.disconnect()
}

export function useShellMode(): boolean {
  return useSyncExternalStore(subscribe, isShell)
}
