/*
 * ERP 오른쪽 아래에 떠 있는 도움말 버튼 묶음(.fixedBtn .helpWrap): 도움말 동영상·채팅 문의·쇼핑몰 주의사항·전화 문의·1:1 문의·AI 채팅.
 * 새 화면에서는 이 묶음을 숨기고(표의 페이지당 선택 상자를 가림) 레일 아래 「도움말」 메뉴로 옮긴다.
 * 항목은 실행할 때 ERP에서 읽고, 누르면 ERP 원래 링크를 누른다. ERP가 숨긴 항목(ng-hide)은 빼고, 전화 문의는 번호만 보인다.
 */

export type HelpKind = "video" | "chat" | "shop" | "call" | "question" | "ai" | "other"

export interface HelpItem {
  kind: HelpKind
  label: string
  /** 전화 문의 번호 같은 보조 글자 */
  sub?: string
  /** 읽지 않은 채팅 수 */
  badge?: string
  /** 누르면 ERP 원래 링크를 누른다. 없으면 보기만 하는 항목(전화 문의). */
  run?: () => void
}

const KIND: [string, HelpKind][] = [
  ["help-a", "video"],
  ["chat-a", "chat"],
  ["shop-a", "shop"],
  ["affi-a", "call"],
  ["question-a", "question"],
  ["ai-chat-a", "ai"],
]

const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim()
const shown = (el: Element) => !el.closest(".ng-hide")

export function readHelp(): HelpItem[] {
  const links = document.querySelectorAll<HTMLElement>(".fixedBtn .helpWrap > a.fixedBtn-a")
  const out: HelpItem[] = []
  for (const a of links) {
    if (a.classList.contains("ng-hide")) continue
    const kind = KIND.find(([c]) => a.classList.contains(c))?.[1] ?? "other"
    const label = text(a.querySelector(".btn-label"))
    if (!label) continue
    if (kind === "call") {
      // 번호는 마우스를 올려야 보이는 숨은 글자에 있다(예: 1666-0000 (사용법 문의)).
      const num = text(a).match(/\d{2,4}-\d{3,4}(-\d{4})?/)?.[0]
      out.push({ kind, label, sub: num ? `${num} · 사용법 문의` : undefined })
      continue
    }
    const badgeEl = a.querySelector(".badge")
    const badge = badgeEl && shown(badgeEl) ? text(badgeEl) : ""
    out.push({ kind, label, badge: badge && badge !== "0" ? badge : undefined, run: a.hasAttribute("ng-click") ? () => a.click() : undefined })
  }
  return out
}
