/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

/** 마스터상품을 저장해도 옵션이 바뀌지 않는 쇼핑몰: 갤러리아몰, 롯데ON. 단일상품은 옥션·지마켓만 바뀐다(bridge/master-save). */
const FIXED = ["B394", "A524"]
const ESM = ["A001", "A006"]

/** 옵션을 고를 수 없거나 마스터상품에서 바꿀 수 없는 이유. 플토는 막힌 선택지에 마우스를 올려야만 알려 준다. */
export function optionLimits(scope: Any): string[] {
  const { shop_cd, pa_shop_cd, std_ol_yn } = scope.data
  if (shop_cd === "Z000") return []
  const code = String(pa_shop_cd ?? shop_cd), type = Number(std_ol_yn)
  const limits: string[] = []
  if (type === 1 && ESM.includes(code) && scope.disabled?.esm_opt === true) limits.push("지금 카테고리에서는 옵션을 쓸 수 없어 ‘옵션 없음’만 고를 수 있습니다. 옵션이 필요하면 카테고리를 바꾸세요.")
  if (FIXED.includes(code) || (type === 1 && !ESM.includes(code))) limits.push("마스터상품을 저장해도 이 상품의 옵션은 바뀌지 않습니다. 옵션은 이 창에서 고치세요.")
  return limits
}
