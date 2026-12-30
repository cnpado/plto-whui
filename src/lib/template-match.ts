/*
 * 템플릿 이름을 읽어 상품에 맞는 템플릿을 고른다.
 * 이름은 「[HP>프린터/복합기] 무료배송 예약판매」이다. 예전 이름 「/HP/프린터 복합기 무료배송 예약판매」와 「#HP>프린터」도 읽는다.
 * 판매자관리코드는 직원이 직접 적는 값이라 쓰지 않는다(2026-12-30 사용자 요청).
 */
export interface TemplateName {
  brand: string
  items: string[]
  /** 브랜드와 품목을 뺀 나머지. 화면에서는 배지 뒤에 적는다. */
  rest: string
  fee?: string
  dispatch?: string
}

export interface MatchProduct {
  name: string
  /** 상품 정보의 브랜드 */
  brand: string
  /** 사용자 분류를 맨 위 단계부터. 예: HP, H/W, 프린터/복합기, 컨슈머 */
  path: string[]
  /** 표준분류 */
  category: string
  /** 상품 정보의 배송비가 무료인지. 모르면 null */
  free: boolean | null
  /** 같은 상품이 다른 쇼핑몰에서 쓰는 템플릿 이름 */
  others: string[]
}

const FEE = /^(무료|유료)배송$/
const DISPATCH = /^(오늘출발|예약판매|일반배송|N배송|스타배송)$/

/** 브랜드와 품목을 적은 이름이 아니면 null */
export function parseTemplateName(name: string): TemplateName | null {
  const text = name.trim()
  const now = /^\[([^>\]]+)>([^\]]+)\]\s*(.*)$/.exec(text) ?? /^#([^>\s]+)>(\S+)\s*(.*)$/.exec(text)
  const old = now ? null : /^\/([^/]+)\/(.+)$/.exec(text)
  if (!now && !old) return null
  let items: string[], rest: string[]
  if (now) {
    items = now[2].split("/")
    rest = now[3].split(/\s+/)
  } else {
    const words = old![2].split(/\s+/)
    const end = words.findIndex((w) => FEE.test(w) || DISPATCH.test(w))
    items = end < 0 ? words : words.slice(0, end)
    rest = end < 0 ? [] : words.slice(end)
  }
  items = items.map((i) => i.trim()).filter(Boolean)
  rest = rest.filter(Boolean)
  if (!items.length) return null
  // 복사한 이름 끝의 「_copy」는 화면에 남기되 출고방식을 읽을 때는 뺀다.
  const words = rest.map((w) => w.replace(/_copy$/, ""))
  return { brand: (now ?? old)![1].trim(), items, rest: rest.join(" "), fee: words.find((w) => FEE.test(w)), dispatch: words.find((w) => DISPATCH.test(w)) }
}

/** 같은 뜻으로 쓰는 말. 첫 말이 대표다. */
const BRANDS = [["HP"], ["MS", "Microsoft", "마이크로소프트"], ["로지텍", "Logitech"], ["펄사", "Pulsar"], ["한컴", "한글과컴퓨터"], ["삼성", "삼성전자"]]
const ITEMS = [
  ["프린터"], ["복합기"], ["토너", "Toner"], ["잉크", "INK"], ["드럼"], ["플로터"], ["스캐너"], ["마우스패드", "마우스 패드", "장패드"], ["마우스"], ["키보드"],
  ["콤보세트", "콤보"], ["헤드셋", "헤드폰"], ["웹캠"], ["스피커"], ["윈도우", "Windows", "운영체제"], ["오피스", "Office"],
]
const low = (s: string) => s.toLowerCase()
const wordsOf = (groups: string[][], word: string) => (groups.find((g) => g.some((w) => low(w) === low(word))) ?? [word]).map(low)

/** 영문은 다른 낱말의 일부(예: 「MSI」의 「MS」, 「LINK」의 「INK」)로 읽지 않는다. */
function indexOfWord(text: string, word: string) {
  return /^[a-z]+$/.test(word) ? text.search(new RegExp(`(?<![a-z])${word}(?![a-z])`)) : text.indexOf(word)
}
const hasBrand = (text: string, brand: string) => wordsOf(BRANDS, brand).some((w) => indexOfWord(low(text), w) >= 0)

/** 품목이 아닌 말. 「잉크젯복합기」는 잉크가 아니고, 「토너포함」은 딸려 오는 것이며, 「플로터잉크」는 잉크다. */
const NOT_ITEM = /플로터(?=\s*잉크(?!젯))|잉크젯|프린터(?=\s*헤드)|(토너|잉크)\s*포함/g
const PLOTTER = /플로터|디자인젯|라텍스/

/** 맨 앞에 나온 품목이 그 상품이다. 「마우스패드」는 마우스가 아니다. */
function firstItem(text: string, extra: string[]): string | null {
  const source = low(text).replace(NOT_ITEM, " ")
  let found: { at: number; word: string } | null = null
  for (const word of [...ITEMS.flat(), ...extra].map(low)) {
    const at = indexOfWord(source, word)
    if (at >= 0 && (!found || at < found.at || (at === found.at && word.length > found.word.length))) found = { at, word }
  }
  const item = found && wordsOf(ITEMS, found.word)[0]
  // 「디자인젯 복합기 36인치 플로터」는 택배로 보내는 프린터가 아니다.
  return (item === "프린터" || item === "복합기") && PLOTTER.test(source) ? "플로터" : item
}

/** 직원이 정한 분류를 가장 믿는다. 「HP > Toner > HPS」처럼 끝 단계로 알 수 없으면 위 단계를 본다. */
function itemsOfPath(path: string[], extra: string[]): string[] {
  for (const step of path.slice(1).reverse()) {
    const found = step.split("/").flatMap((part) => firstItem(part, extra) ?? [])
    if (found.length) return found
  }
  return []
}

function fits(product: MatchProduct, name: TemplateName) {
  // 상품명에는 브랜드가 빠지거나 다른 브랜드의 이름이 섞인다. 분류와 브랜드 칸이 모두 비었을 때만 본다.
  const brands = [product.path[0], product.brand].filter(Boolean)
  if (!(brands.length ? brands : [product.name]).some((b) => hasBrand(b, name.brand))) return false
  // 분류는 「프린터소모품>토너」처럼 앞 단계에 다른 품목이 있어 마지막 단계만 본다.
  const item = firstItem(product.name, name.items) ?? firstItem(product.category.split(">").at(-1) ?? "", name.items)
  const set = itemsOfPath(product.path, name.items)
  // 「프린터/복합기」 분류처럼 품목이 여럿이면 상품명으로 좁힌다.
  const items = set.length && !(item && set.includes(item)) ? set : item ? [item] : []
  return name.items.some((i) => items.includes(wordsOf(ITEMS, i)[0]))
}

/**
 * 고른 상품 모두의 브랜드와 품목에 맞는 템플릿. 앞에 있을수록 더 맞는다.
 * picked: 이 창에서 다른 쇼핑몰에 이미 고른 템플릿 이름
 */
export function recommendTemplates<T extends { name: string }>(templates: T[], products: MatchProduct[], picked: string[] = []): T[] {
  if (!products.length) return []
  const read = (names: string[]) => names.flatMap((n) => parseTemplateName(n) ?? [])
  const chosen = read(picked), used = read(products.flatMap((p) => p.others))
  const count = (list: TemplateName[], key: "fee" | "dispatch", name: TemplateName) => name[key] ? list.filter((o) => o[key] === name[key]).length : 0
  const free = products.every((p) => p.free === true) ? "무료배송" : products.every((p) => p.free === false) ? "유료배송" : ""
  return templates.flatMap((template) => {
    const name = parseTemplateName(template.name)
    if (!name || !products.every((p) => fits(p, name))) return []
    // 지금 고른 것, 이미 쓰는 것, 상품의 배송비 순으로 견준다. 배송비가 달라도 빼지는 않는다.
    return [{ template, score: [count(chosen, "dispatch", name), count(chosen, "fee", name), count(used, "dispatch", name), count(used, "fee", name), Number(name.fee === free)] }]
  }).sort((a, b) => {
    const i = a.score.findIndex((s, k) => s !== b.score[k])
    return i < 0 ? 0 : b.score[i] - a.score[i]
  }).map((r) => r.template)
}
