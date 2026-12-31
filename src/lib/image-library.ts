/** 이미지 보관함의 분류, 추천, 찾기. 이미지마다 용도 하나와 대상(브랜드·상품), 이름을 둔다. */
export type Purpose = "shipping" | "notice" | "brand" | "cert" | "guide" | "detail" | "thumbnail"
export const PURPOSES: { id: Purpose; label: string; hint: string }[] = [
  { id: "shipping", label: "배송·교환 안내", hint: "배송 일정, 교환·반품 조건" },
  { id: "notice", label: "공지·이벤트", hint: "휴무, 할인, 사은품" },
  { id: "brand", label: "브랜드 소개", hint: "브랜드 상단 이미지, 로고" },
  { id: "cert", label: "인증·원산지", hint: "KC 인증, 원산지 표시" },
  { id: "guide", label: "사용법·규격", hint: "크기표, 사용 순서, 주의 사항" },
  { id: "detail", label: "상품 상세", hint: "상품 하나를 설명하는 본문" },
  { id: "thumbnail", label: "대표·추가 이미지", hint: "목록과 상품 상단에 보이는 이미지" },
]
export const purposeLabel = (id: Purpose | null) => PURPOSES.find((p) => p.id === id)?.label ?? "용도 없음"

export type LibraryImage = {
  id: string
  url: string
  name: string
  purpose: Purpose | null
  /** 비어 있으면 모든 브랜드에 쓰는 이미지 */
  brand: string
  /** 특정 상품에만 쓰는 이미지면 그 상품 이름 */
  product: string
  /** 그 상품의 판매자관리코드. 쇼핑몰마다 상품 이름이 달라도 같은 상품으로 본다. */
  code?: string
  width: number
  height: number
  added: number
  by: string
  /** 보관함에서 꺼내 넣은 횟수. 플토 전체의 사용처는 아니다. */
  used: number
  lastUsed?: number
  hidden?: boolean
  /** 같은 주소에 다른 이미지를 덮어쓴 기록. 덮어쓴 적이 없으면 없다. at, by는 그 판을 올린 때와 사람이다. */
  shared?: { version: number; at?: number; by?: string; previous: { version: number; at: number; by: string; url?: string; width?: number; height?: number }[] }
}
/** 화면에 보일 주소. 덮어쓴 이미지는 브라우저에 남은 이전 내용이 보이지 않게 판을 붙인다. 상세설명에는 image.url을 넣는다. */
export const imageSrc = ({ url, shared }: Pick<LibraryImage, "url" | "shared">) => shared && url.startsWith("https:") ? `${url}?v=${shared.version}` : url
/** 덮어쓴 이미지가 보이는 때. soon: 몇 분 안에 / stuck: Cloudflare에 남은 이전 이미지를 직접 지워야 할 수 있음 */
export type Reach = "soon" | "stuck"
export type ImageSet = { id: string; name: string; images: string[] }

/** 보관함을 연 자리. 관리 화면에서 열면 넣기 없이 정리만 한다. */
export type LibraryPlace = "detail" | "slot" | "template" | "manage"
export type LibraryContext = { place: LibraryPlace; brand?: string; product?: string; code?: string; /** 넣을 수 있는 장수 */ max?: number }

const FITS: Record<LibraryPlace, Purpose[]> = {
  detail: ["shipping", "notice", "brand", "cert", "guide", "detail"],
  template: ["shipping", "notice", "brand"],
  slot: ["thumbnail"],
  manage: [],
}
/** 새로 올린 이미지에 먼저 넣어 둘 용도. 여러 뜻이 가능한 자리에서는 비워 두고 정리 필요에 모은다. */
export const defaultPurpose = (place: LibraryPlace): Purpose | null => place === "slot" ? "thumbnail" : place === "detail" ? "detail" : null

export type LibraryFilter = "suggested" | "all" | "untagged" | "hidden" | Purpose

/**
 * 추천 순위. 0이면 추천하지 않는다. 자리에 맞는 용도만 고르고, 다른 브랜드나 다른 상품의 이미지는 뺀다.
 * 이 상품 > 같은 브랜드 > 모든 브랜드 순이다.
 */
export function fitness(image: LibraryImage, { place, brand, product, code }: LibraryContext) {
  if (image.hidden || !image.purpose || !FITS[place].includes(image.purpose)) return 0
  if (image.product || image.code) return (image.code && image.code === code) || (image.product && image.product === product) ? 3 : 0
  if (image.brand) return image.brand === brand ? 2 : 0
  // 상품 설명 본문은 대상이 없으면 어느 상품의 것인지 알 수 없다.
  return image.purpose === "detail" ? 0 : 1
}

const recent = (a: LibraryImage, b: LibraryImage) => (b.lastUsed ?? b.added) - (a.lastUsed ?? a.added)

export function inFilter(image: LibraryImage, filter: LibraryFilter, context: LibraryContext) {
  if (filter === "hidden") return !!image.hidden
  if (image.hidden) return false
  if (filter === "all") return true
  if (filter === "untagged") return !image.purpose
  if (filter === "suggested") return fitness(image, context) > 0
  return image.purpose === filter
}

/** 띄어 쓴 낱말이 모두 이름, 용도, 브랜드, 상품 어딘가에 있으면 맞는다. */
export function matchesQuery(image: LibraryImage, query: string) {
  const text = [image.name, purposeLabel(image.purpose), image.brand || "전체 공용", image.product].join(" ").toLowerCase()
  return query.trim().toLowerCase().split(/\s+/).every((word) => text.includes(word))
}

export function visibleImages(images: LibraryImage[], filter: LibraryFilter, query: string, context: LibraryContext) {
  const rows = images.filter((image) => inFilter(image, filter, context) && matchesQuery(image, query))
  return rows.sort((a, b) => (filter === "suggested" ? fitness(b, context) - fitness(a, context) : 0) || recent(a, b))
}

/** 에디터 옆 드로어의 첫 목록. 방금 올린 것, 추천, 그 밖에 최근 꺼내 쓴 것 순이고 같은 이미지는 한 번만 둔다. */
export function drawerImages(images: LibraryImage[], freshIds: string[], context: LibraryContext, limit = 6) {
  const byId = new Map(images.map((i) => [i.id, i]))
  const fresh = [...freshIds].reverse().flatMap((id) => byId.get(id) ?? []).filter((i) => !i.hidden)
  const suggested = visibleImages(images, "suggested", "", context).filter((i) => !fresh.includes(i))
  const recentlyUsed = visibleImages(images, "all", "", context)
    .filter((i) => i.lastUsed && (!i.purpose || FITS[context.place].includes(i.purpose)) && !fresh.includes(i) && !suggested.includes(i)).slice(0, limit)
  return { fresh, suggested, recent: recentlyUsed }
}

/** 누른 순서가 넣는 순서다. 한 장만 넣는 자리에서는 새로 누른 이미지로 바꾼다. */
export function togglePick(picked: string[], id: string, max = Infinity) {
  if (picked.includes(id)) return picked.filter((p) => p !== id)
  if (max === 1) return [id]
  return picked.length >= max ? picked : [...picked, id]
}

/** 넣을 순서를 바꾼다. 끝을 넘으면 그대로 둔다. */
export function movePick<T>(picked: T[], from: number, to: number) {
  if (from === to || !picked[from] || to < 0 || to >= picked.length) return picked
  const next = [...picked]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

export type LibraryView = {
  /** off: 서버가 보관함을 지원하지 않거나 연결되지 않았다. message에 이유가 있다. */
  status: "loading" | "ready" | "error" | "off"
  message?: string
  images: LibraryImage[]
  sets: ImageSet[]
  /** 이 창에서 올린 이미지. 올린 순서대로 둔다. */
  fresh: string[]
  /** 쓰는 상품이 모두 바뀌는 덮어쓰기를 할 수 있는 계정. 서버가 덮어쓰기를 모르면 undefined */
  canReplace?: boolean
}
export type LibraryPatch = Partial<Pick<LibraryImage, "name" | "purpose" | "brand" | "product" | "hidden">>
export type LibrarySource = {
  subscribe(listener: () => void): () => void
  view(): LibraryView
  reload(): void
  update(ids: string[], patch: LibraryPatch): Promise<void>
  saveSet(name: string, images: string[]): Promise<void>
  removeSet(id: string): Promise<void>
  /** 주소를 그대로 두고 다른 이미지로 덮어쓴다. */
  replace(id: string, file: File): Promise<Reach>
  restore(id: string, version: number): Promise<Reach>
}
