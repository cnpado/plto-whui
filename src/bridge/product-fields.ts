import { needsPriceCheck } from "@/lib/price-adjust"
import { bytesOf } from "./order-edit"

export const fields = new Map([
  ["shop_sale_name", "상품명"], ["sale_price", "판매가"], ["cost_price", "원가"],
  ["supply_price", "공급가"], ["street_price", "시중가"],
  ["prod_name", "SKU상품명"], ["brand", "브랜드"],
])
export const skuFields = new Set(["prod_name", "brand", "sale_price", "cost_price", "supply_price"])
export const textField = (key: string) => ["shop_sale_name", "prod_name", "brand"].includes(key)
export const amount = (text: string) => Number(text.replaceAll(",", ""))
export function validateField(key: string, text: string) {
  if (!fields.has(key)) return "수정할 수 없는 항목입니다."
  const value = text.trim()
  if (key === "prod_name" || key === "brand") {
    if (!value) return "값을 입력하세요."
    if (key === "prod_name" && bytesOf(value) > 100) return "SKU상품명은 100바이트까지 입력할 수 있습니다."
    if (key === "brand" && [...value].length > 40) return "브랜드는 40자까지 입력할 수 있습니다."
  } else if (key === "shop_sale_name") {
    if (!value) return "상품명을 입력하세요."
    if ([...value].length > 100) return "상품명은 100자까지 입력할 수 있습니다."
    if (/[|#\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(value)) return "|, #, 이모지는 사용할 수 없습니다."
  } else if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(value) || !Number.isSafeInteger(amount(value))) {
    return "원 단위의 정수를 입력하세요."
  }
  return null
}
export function formatProductField(key: string, text: string) {
  return textField(key) ? text.trim() : amount(text).toLocaleString("ko-KR")
}
export function priceWarning(key: string, original: string, value: string) {
  return key === "sale_price" && needsPriceCheck(amount(original), amount(value))
}
