/*
 * 쿠폰 방어용 가격 계산. 화면·ERP에 기대지 않는 계산만 둔다.
 * 사용자가 쓰던 수식을 그대로 옮겼다(할인율 r).
 *   옥션   =ROUNDUP(ROUND(판매가/(1-r),6),-1)
 *   지마켓 =ROUNDDOWN(ROUND(판매가/(1-r),6),-1)
 * 인하는 그 반대 계산이다. 끝수도 인상 때와 반대로 맞추므로, 10원 단위 가격은 인상했다가 같은 할인율로 인하하면 원래 값으로 돌아온다.
 */
export type PriceDirection = "raise" | "lower"
/** 인상할 때 10원 아래 끝수를 다루는 방법 */
export type PriceRounding = "up" | "down"

/** 지마켓만 내림이다. 수식이 정해지지 않은 쇼핑몰은 할인가가 원래 값보다 낮아지지 않게 올림으로 둔다. */
export const defaultRounding = (shopCode: string): PriceRounding => shopCode === "A006" ? "down" : "up"

/** 할인율(%)을 0.01% 단위 정수로 읽는다. 0 초과 100 미만이 아니면 null. */
export function parseRate(text: string): number | null {
  const value = text.trim()
  if (!/^\d{1,2}(?:\.\d{1,2})?$/.test(value)) return null
  return Math.round(Number(value) * 100) || null
}

export function adjustPrice(price: number, rate: number, direction: PriceDirection, rounding: PriceRounding): number {
  const left = 10000 - rate
  const raw = direction === "raise" ? price * 10000 / left : price * left / 10000
  const value = Math.round(raw * 1e6) / 1e6
  return ((rounding === "up") === (direction === "raise") ? Math.ceil(value / 10) : Math.floor(value / 10)) * 10
}

export const needsPriceCheck = (original: number, next: number) =>
  next === 0 || Math.abs(next - original) >= original / 2

/** 일괄 조정은 끝수 처리로 0원이 되거나 가격이 그대로면 보내지 않는다. */
export function adjustmentPlan<T extends { price: number }>(targets: T[], priceOf: (p: T) => number | null) {
  let zero = 0, unchanged = 0, warnings = 0
  const items: { product: T; price: number }[] = []
  for (const product of targets) {
    const price = priceOf(product)
    if (price == null) continue
    if (!price) { zero++; continue }
    if (price === product.price) { unchanged++; continue }
    items.push({ product, price })
    if (needsPriceCheck(product.price, price)) warnings++
  }
  return { items, zero, unchanged, warnings }
}

/** 저장 대상 중 지금 보는 목록에 없는 쇼핑몰 상품 수. 같은 마스터의 다른 계정도 구별한다. */
export function outsideAdjustments(items: readonly { product: { id: string } }[], shown: readonly { id: string }[]) {
  const ids = new Set(shown.map(p => p.id))
  return items.filter(item => !ids.has(item.product.id)).length
}

/** 처음부터 표에서 가져온 선택과 검색어는 새로 입력한 조정 조건에 포함하지 않는다. */
export function priceDraftChanged(before: ReadonlySet<string>, chosen: ReadonlyMap<string, unknown>, rate: string,
  direction: PriceDirection, dated: boolean, roundings: Record<string, PriceRounding>) {
  return !!rate.trim() || direction !== "raise" || dated
    || Object.entries(roundings).some(([code, value]) => value !== defaultRounding(code))
    || before.size !== chosen.size || [...before].some(id => !chosen.has(id))
}
