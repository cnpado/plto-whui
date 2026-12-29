/*
 * 가격 조정이 쓰는 플토 통로와 기록 서버 통로.
 * 표에 기대지 않고 플토 서비스를 바로 쓴다. 예약한 원복은 어느 화면에서든 돌아야 하기 때문이다(홈 화면에서도 쓸 수 있음, 2026-12-29 확인).
 */
import { MEMO_SERVER } from "@/lib/fallback-log"
import { injector, memoIdentity } from "./erp-shell"
import type { PriceIO } from "./price-products"
import type { PriceRequest } from "./price-runs"
import type { ProductContext } from "./product-edits"
import { request } from "./team-memos"

// AngularJS 서비스는 타입이 없다.
/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
type Any = any
const TIMEOUT = 30000

export const priceRequest: PriceRequest = async (op, data = {}) => {
  const identity = memoIdentity()
  if (!identity) throw new Error("플레이오토 로그인 정보를 다시 확인해 주세요.")
  return request({ account: identity.account, url: MEMO_SERVER, profile: identity }, op, data)
}

/** 온라인상품 수정과 금액 권한이 모두 있고, 플토의 저장 경로가 아는 모양일 때만 값이 있다. */
function context(): ProductContext | null {
  try {
    const erp = injector()
    const info = erp.get("userInfo"), root = erp.get("$rootScope"), method = String(erp.get("onlineProductModel")?.editBatch)
    const { user, permission } = info
    if (!user?.sol_no || !user.user_m_no || permission?.online?.use_yn !== true || permission.online.roles?.editProd !== true ||
        !method.includes("/app/product/online/batch") || !method.includes("PATCH")) return null
    return { account: user.sol_no + ":" + user.user_m_no, tab: 0, prices: !root.deliveryUser || !!permission.price?.use_yn, stock: root.user_profile?.sol_stock }
  } catch { return null }
}

/** 지금 로그인한 직원이 판매가를 고칠 수 있는지 */
export const canPrice = () => !!context()?.prices

export const priceIO: PriceIO = {
  context,
  wait: () => new Promise(resolve => window.setTimeout(resolve, 430)),
  list: async query => {
    const model = injector()?.get("onlineProductModel")
    if (!context() || !String(model?.onlineProductList).includes("/app/product/online/list")) throw new Error("상품 조회를 지원하지 않는 화면입니다.")
    let timer: number | undefined
    try {
      const response: Any = await Promise.race([model.onlineProductList(query), new Promise((_, reject) => {
        timer = window.setTimeout(() => reject(new Error()), TIMEOUT)
      })]).catch(() => { throw new Error("상품 조회에 실패했습니다. 다시 시도해 주세요.") })
      return response?.data
    } finally {
      window.clearTimeout(timer)
    }
  },
  send: payload => new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("저장 응답이 없습니다. 반영 여부를 확인하세요.")), TIMEOUT)
    const start = () => {
      try {
        if (!context()) throw new Error("현재 계정과 가격 수정 권한을 확인할 수 없습니다.")
        injector().get("onlineProductModel").editBatch(payload, (status: string, response: Any) => {
          window.clearTimeout(timer)
          if (status === "success" && response?.data?.results === "success") resolve()
          else reject(new Error("플레이오토에서 저장 성공을 확인하지 못했습니다."))
        })
      } catch (error) {
        window.clearTimeout(timer)
        reject(error)
      }
    }
    const root = injector()?.get("$rootScope")
    if (!root || root.$$phase) start()
    else root.$apply(start)
  }),
}
