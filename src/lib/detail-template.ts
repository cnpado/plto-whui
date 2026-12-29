/** 플토의 상세설명 머리말/꼬리말 템플릿. 머리말과 꼬리말은 한 템플릿이라 함께 바뀐다. */
export type DetailTemplate = {
  no: number
  name: string
  /** 플토의 템플릿 유형: 공지사항, 배송지연, 이벤트, 기타 */
  type: string
  header: string
  footer: string
  /** 이 템플릿을 쓰는 상품 수 */
  applied: number
}
export type TemplateView = {
  status: "loading" | "ready" | "error"
  message?: string
  list: DetailTemplate[]
  /** 상품에 골라 둔 템플릿 번호. 상품을 저장해야 반영된다. */
  chosen: number | null
  /** 상품에 저장되어 있는 템플릿 번호 */
  saved: number | null
}
/** 이미지 드로어가 다루는 상품의 템플릿. 저장과 적용은 플토가 한다. */
export type TemplateSource = {
  subscribe(listener: () => void): () => void
  view(): TemplateView
  reload(): void
  choose(no: number | null): void
  /** 플토의 템플릿 편집 창을 연다. */
  edit(no: number): void
}

export type TemplatePart = { image: string; images: number; text: string }

/** 좁은 자리에 보일 첫 이미지와 글. 비어 있으면 null */
export function templatePart(html: string): TemplatePart | null {
  const images = [...html.matchAll(/<img\b[^>]*?\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)].map((m) => (m[1] ?? m[2]).replaceAll("&amp;", "&"))
  const text = html.replace(/<(style|script)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->|<[^>]*>/gi, " ")
    .replaceAll("&nbsp;", " ").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&").replace(/\s+/g, " ").trim()
  if (!images.length && !text && !/<(table|iframe|video|embed|object|hr)\b/i.test(html)) return null
  return { image: images[0] ?? "", images: images.length, text }
}

/** 이름과 유형으로 찾고, 많이 쓰는 템플릿부터 보인다. 비어 있는 템플릿은 뺀다. */
export function findTemplates(list: readonly DetailTemplate[], query: string) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return list.filter((t) => (templatePart(t.header) || templatePart(t.footer)) && words.every((w) => `${t.name} ${t.type}`.toLowerCase().includes(w)))
    .sort((a, b) => b.applied - a.applied || a.name.localeCompare(b.name, "ko"))
}

export function templateParts(template: DetailTemplate) {
  return [templatePart(template.header) && "머리말", templatePart(template.footer) && "꼬리말"].filter(Boolean).join("·")
}
