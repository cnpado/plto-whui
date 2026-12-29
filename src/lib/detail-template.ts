import type { DetailBody } from "./detail-body"

/** 플토의 상세설명 머리말/꼬리말 템플릿. 머리말과 꼬리말은 한 템플릿이라 함께 바뀐다. */
export type TemplateDraft = { name: string; type: string; header: string; footer: string }
export type DetailTemplate = TemplateDraft & {
  no: number
  /** 이 템플릿을 쓰는 상품 수 */
  applied: number
}
/** 플토에서 상세설명 템플릿에 고를 수 있는 유형 */
export const TEMPLATE_TYPES = ["공지사항", "배송지연", "이벤트", "기타"]
/** 마스터 상품에 연결된 쇼핑몰 상품 하나와 거기에 적용된 템플릿 번호 */
export type LinkedProduct = { id: string; template: number | null; name: string }
export type TemplateView = {
  status: "loading" | "ready" | "error"
  message?: string
  list: DetailTemplate[]
  /** 상품에 골라 둔 템플릿 번호. 상품을 저장해야 반영된다. */
  chosen: number | null
  /** 상품에 저장되어 있는 템플릿 번호 */
  saved: number | null
  /** 마스터 상품에서만 있다. 템플릿은 마스터가 아니라 연결된 쇼핑몰 상품마다 저장된다. */
  linked?: LinkedProduct[]
}
/** 상품의 템플릿. 저장과 적용은 플토가 한다. */
export type TemplateSource = {
  subscribe(listener: () => void): () => void
  view(): TemplateView
  reload(): void
  /** 고치기 직전의 내용을 플토에서 새로 읽는다. */
  read(no: number): Promise<TemplateDraft>
  choose(no: number | null): void
  /** 마스터 상품에 연결된 쇼핑몰 상품 모두에 바로 적용하거나(null이면) 뺀다. 상품 저장과 별개이고 쇼핑몰에는 전송하지 않는다. */
  apply?(no: number | null): Promise<void>
  /** 템플릿을 저장하고 번호를 돌려준다. no가 null이면 새로 만든다. 쓰고 있는 상품에 모두 적용된다. base와 지금 내용이 다르면 저장하지 않는다. */
  save(no: number | null, draft: TemplateDraft, base: TemplateDraft | null): Promise<number>
}
/** 머리말이나 꼬리말 하나를 고치는 편집기 */
export type TemplateEditor = DetailBody & {
  insertHtml(html: string): void
  dispose(): void
}
export type TemplateEditorMount = (host: HTMLElement, options: {
  label: string
  html: string
  changed: () => void
  focused: () => void
  /** 끌어 놓거나 붙여넣은 이미지 파일 */
  files: (files: File[]) => void
}) => TemplateEditor

export type TemplatePart = { image: string; images: number; text: string }

/** 좁은 자리에 보일 첫 이미지와 글. 비어 있으면 null */
export function templatePart(html: string): TemplatePart | null {
  const images = [...html.matchAll(/<img\b[^>]*?\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)].map((m) => (m[1] ?? m[2]).replaceAll("&amp;", "&"))
  const text = html.replace(/<(style|script)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->|<[^>]*>/gi, " ")
    .replaceAll("&nbsp;", " ").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&").replace(/\s+/g, " ").trim()
  if (!images.length && !text && !/<(table|iframe|video|embed|object|hr)\b/i.test(html)) return null
  return { image: images[0] ?? "", images: images.length, text }
}

/** 이름과 유형으로 찾고, 많이 쓰는 템플릿부터 보인다. */
export function findTemplates(list: readonly DetailTemplate[], query: string) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return list.filter((t) => words.every((w) => `${t.name} ${t.type}`.toLowerCase().includes(w)))
    .sort((a, b) => b.applied - a.applied || a.name.localeCompare(b.name, "ko"))
}

export function templateParts(template: Pick<TemplateDraft, "header" | "footer">) {
  return [templatePart(template.header) && "머리말", templatePart(template.footer) && "꼬리말"].filter(Boolean).join("·")
}

/** 플토의 이름 칸은 60바이트까지다. 한글은 2바이트로 센다. */
const NAME_BYTES = 60
const bytes = (text: string) => [...text].reduce((sum, c) => sum + (c.charCodeAt(0) > 127 ? 2 : 1), 0)

/** 플토가 저장을 받아 주는지 미리 확인한다. */
export function templateProblem(draft: TemplateDraft) {
  if (!draft.name.trim()) return "템플릿 이름을 입력해 주세요."
  if (bytes(draft.name.trim()) > NAME_BYTES) return "템플릿 이름은 한글 30자까지 쓸 수 있습니다."
  if (!draft.type) return "유형을 골라 주세요."
  if (!templateParts(draft)) return "머리말이나 꼬리말을 입력해 주세요."
  return ""
}

/** 연결된 쇼핑몰 상품에 템플릿이 어떻게 적용되어 있는지 */
export function linkedUse(linked: readonly LinkedProduct[]) {
  const counts = new Map<number, number>()
  for (const { template } of linked) if (template !== null) counts.set(template, (counts.get(template) ?? 0) + 1)
  return { total: linked.length, applied: [...counts.values()].reduce((sum, n) => sum + n, 0), counts }
}

/** 고친 내용을 저장하면 이 상품 말고 함께 바뀌는 상품 수 */
export function othersUsing(template: DetailTemplate, saved: number | null) {
  return Math.max(0, template.applied - (template.no === saved ? 1 : 0))
}
