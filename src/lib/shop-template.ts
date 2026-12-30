/*
 * 쇼핑몰별 템플릿 설정(ui/ShopTemplateDialog)의 값과 계산.
 * 쇼핑몰 계정마다 템플릿 번호가 다르므로 다른 계정에는 이름으로 맞춘다.
 */
export interface ShopTemplate { no: number; name: string }

export interface TemplateProduct {
  id: string
  /** 지금 지정된 템플릿. 없으면 null */
  template: ShopTemplate | null
  /** 저장하면 수정대기로 바뀌는 상품(판매중) */
  selling: boolean
}

export interface TemplateShop {
  key: string
  shop: string
  /** 계정 별칭. 「#법인 별칭」 */
  nick: string
  templates: ShopTemplate[]
  products: TemplateProduct[]
}

/** 템플릿 구성을 가져올 상품. templates는 쇼핑몰 계정(key)별 템플릿 번호 */
export interface TemplateReference { id: string; name: string; code: string; templates: Record<string, number> }

/** 쇼핑몰 계정별로 새로 고른 템플릿 번호. 없으면 지금 값을 그대로 둔다. */
export type TemplatePicks = Record<string, number>

export interface TemplateSummary {
  /** 템플릿이 실제로 바뀌는 쇼핑몰 상품 수 */
  changed: number
  /** 그 가운데 다른 템플릿이 이미 지정된 수 */
  replaced: number
  /** 그 가운데 수정대기로 바뀌는 수 */
  selling: number
}

/** 지금 지정된 템플릿을 이름별로 센다. 많은 순, 미지정은 마지막 */
export function currentTemplates(shop: TemplateShop) {
  const counts = new Map<number, { name: string | null; count: number }>()
  for (const { template } of shop.products) {
    const no = template?.no ?? 0
    const found = counts.get(no)
    if (found) found.count++
    else counts.set(no, { name: template?.name ?? null, count: 1 })
  }
  return [...counts.values()].sort((a, b) => Number(a.name === null) - Number(b.name === null) || b.count - a.count)
}

export function summarize(shops: TemplateShop[], picks: TemplatePicks): TemplateSummary {
  const sum: TemplateSummary = { changed: 0, replaced: 0, selling: 0 }
  for (const shop of shops) {
    const no = picks[shop.key]
    if (no === undefined) continue
    for (const p of shop.products) {
      if (p.template?.no === no) continue
      sum.changed++
      if (p.template) sum.replaced++
      if (p.selling) sum.selling++
    }
  }
  return sum
}

/** 다른 상품의 구성을 고른 값에 더한다. 지금 없는 템플릿은 넣지 않는다. */
export function fromReference(shops: TemplateShop[], picks: TemplatePicks, reference: TemplateReference) {
  const next = { ...picks }
  let filled = 0
  for (const shop of shops) {
    const no = reference.templates[shop.key]
    if (!shop.templates.some((t) => t.no === no)) continue
    next[shop.key] = no
    filled++
  }
  return { picks: next, filled }
}

/** 아직 고르지 않은 쇼핑몰 가운데 같은 이름의 템플릿이 하나만 있는 곳 */
export function sameName(shops: TemplateShop[], picks: TemplatePicks, name: string): TemplatePicks {
  const found: TemplatePicks = {}
  for (const shop of shops) {
    if (picks[shop.key] !== undefined) continue
    const same = shop.templates.filter((t) => t.name === name)
    if (same.length === 1) found[shop.key] = same[0].no
  }
  return found
}

/** 이름이나 코드로 찾는다. 띄어 쓴 낱말이 모두 있어야 한다. */
export function findShopTemplates(list: ShopTemplate[], query: string) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return list.filter((t) => words.every((w) => `${t.name} ${t.no}`.toLowerCase().includes(w)))
}
