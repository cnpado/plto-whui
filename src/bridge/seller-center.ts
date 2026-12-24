import { parseNick } from "@/lib/corp"
import { workTabKey } from "./erp-shell"

type Channel = {
  shop_cd: string
  pa_shop_cd: string
  shop_id: string
  seller_nick?: string
  shop_name?: string
}

export function sellerKey(code: unknown, id: unknown) {
  return JSON.stringify([code, id])
}

// 판매자 메뉴 한 번을 읽을 때 계정 목록도 한 번만 돈다. 중복이면 어느 쪽에도 연결하지 않는다.
export function sellerLookup(channels: Channel[]) {
  const index = new Map<string, Channel | undefined>()
  for (const channel of channels) {
    const key = JSON.stringify([channel.pa_shop_cd, channel.shop_id, (channel.seller_nick ?? "").trim()])
    index.set(key, index.has(key) ? undefined : channel)
  }
  return (logo: string, id: string, nick: string) =>
    id && logo ? index.get(JSON.stringify([logo, id, nick])) : undefined
}

export function readSellers() {
  const owner = workTabKey("sellers")
  const ng = (window as any).angular
  const channels: Channel[] = ng?.element(document.body).injector?.()?.get("$rootScope")?.use_channel_list
  if (!Array.isArray(channels)) return []
  const lookup = sellerLookup(channels)
  const items = document.querySelectorAll<HTMLElement>('#navbarHeight .a-scm-menu > li[ng-click="sellerCenter_login(list)"]')
  return Array.from(items).flatMap(el => {
    if (el.closest(".ng-hide,.disabled,[hidden],[aria-disabled=true]")) return []
    const img = el.querySelector("img")
    const code = img?.getAttribute("src")?.match(/\/sitelogo\/([\w-]+)\.png$/)?.[1]
    const id = el.querySelector(".scm-text")?.textContent?.trim()
    if (!img || !code || !id) return []
    const nick = el.querySelector(".a-nick")?.textContent?.trim() ?? ""
    const channel = lookup(code, id, nick)
    const name = img.alt || channel?.shop_name || code
    const key = channel ? sellerKey(channel.shop_cd, id) : JSON.stringify([code, id, nick])
    return [{ owner, key, id, name, nick, logo: img.src, el, matched: !!channel, ...parseNick(nick) }]
  })
}

export type Seller = ReturnType<typeof readSellers>[number]

// 사용자 클릭 안에서 원본 항목을 다시 확인하고 실행해야 새 창이 허용된다.
export function openSeller(target: Seller) {
  const current = readSellers().filter(s => s.owner === target.owner && s.key === target.key &&
    s.id === target.id && s.nick === target.nick && s.logo === target.logo)
  if (current.length !== 1) return false
  current[0].el.click()
  return true
}
