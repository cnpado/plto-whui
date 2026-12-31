/*
 * ERP 작업 창 대신 새 화면 띄우기.
 *
 * ERP 화면은 모두 commonSVC.openModal(크기, 값, 컨트롤러, 양식)으로 창을 열고 돌려받은 result만 기다린다.
 * 맡기로 한 컨트롤러면 ERP 창을 만들지 않고 새 화면을 띄운 뒤 같은 모양의 result를 돌려준다.
 * 창을 열기 전 검사(선택, 상태, 권한)와 끝난 뒤 다시 조회는 ERP 화면이 그대로 한다.
 * 어떤 창을 맡을 수 있는지는 docs/native-dialogs.md.
 */

import { RequestError } from "@/lib/submission"
import type { ShopTemplateSource } from "@/lib/shop-template"
import { shopTemplateSource, templateRows } from "./shop-template"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

export interface HoldRequest {
  kind: "hold"
  status: string
  orders: { uniq: unknown; bundle_no: unknown }[]
}
export interface InstructRequest {
  kind: "instruct"
  count: number
  all: boolean
  /** 출고관리의 같은 묶음 주문과 합칠지 고를 수 있는지(국내 주문만) */
  canBundle: boolean
  /** SKU 매칭 안내가 필요한지(재고를 관리하는 솔루션) */
  stock: boolean
  saved: InstructChoice
  data: Record<string, unknown>
}
export interface AddressRequest {
  kind: "address"
}
/** 마스터상품 저장. 연결된 쇼핑몰 상품에도 저장할지 고른다(bridge/master-save). */
export interface MasterRequest {
  kind: "master"
  /** 배송처도 고를 수 있는지(재고를 관리하지 않는 솔루션) */
  depot: boolean
  /** 연결된 쇼핑몰 상품 */
  load(): Promise<Any[]>
}
/** 쇼핑몰별 템플릿 설정(bridge/shop-template) */
export interface TemplateRequest {
  kind: "template"
  source: ShopTemplateSource
}
export type TakeoverRequest = HoldRequest | InstructRequest | AddressRequest | MasterRequest | TemplateRequest

export interface InstructChoice {
  bundle: boolean
  remember: boolean
}

export interface Takeover {
  request: TakeoverRequest
  services: Any
  /** ERP 창의 close(값)와 같다. */
  finish(value: unknown): void
  /** ERP 창의 취소와 같다. */
  cancel(): void
}

const CHOICE_KEY = "orderUnstoreSettings"

function readChoice(): InstructChoice {
  try {
    const saved = JSON.parse(localStorage.getItem(CHOICE_KEY) ?? "null")
    const remember = !!saved?.use_yn
    return { remember, bundle: remember && String(saved.auto_bundle) === "true" }
  } catch {
    return { remember: false, bundle: false }
  }
}

/** 맡을 창이면 새 화면에 필요한 값. 모르는 모양이면 null(ERP 창을 그대로 연다). */
export function readRequest(ctrl: unknown, resolve: Any, services: Any): TakeoverRequest | null {
  if (ctrl === "ptguiZipcodeCtrl") return { kind: "address" }
  const data = resolve?.data
  if (!data || typeof data !== "object") return null
  if (ctrl === "orderHoldCtrl") {
    const orders = data.selectList
    const status = data.changeStatus || "출고보류"
    if (!Array.isArray(orders) || !orders.length || orders.some((o) => o?.uniq == null) || !["주문보류", "출고보류"].includes(status)) return null
    return { kind: "hold", status, orders }
  }
  if (ctrl === "SetTemplateCtrl") {
    const rows = templateRows(data)
    return rows && { kind: "template", source: shopTemplateSource(services, rows, (call) => send(services, call)) }
  }
  if (ctrl === "EditMasterProdCtrl") {
    // 일괄 수정, 옵션만 수정, 쿠팡 카탈로그에 매칭된 상품은 묻는 내용이 달라 ERP 창을 쓴다.
    if (data.edit_single_prod !== true || data.forceOptionOnly || data.catalogSlaves?.length || typeof resolve.slaveProdList !== "function") return null
    return {
      kind: "master", depot: Number(services.get("$rootScope").user_profile?.sol_stock) < 1,
      load: async () => {
        const res = await send(services, () => resolve.slaveProdList())
        if (!Array.isArray(res?.data?.results)) throw new RequestError(UNKNOWN)
        return res.data.results
      },
    }
  }
  if (ctrl === "OrderShipmentOrderUnstoringCtrl") {
    const count = Number(data.count)
    if (!Number.isFinite(count) || count <= 0) return null
    const root = services.get("$rootScope")
    return {
      kind: "instruct", count, all: !!data.all, data,
      canBundle: data.shopType === "domestic" && !root.osse_sol,
      stock: Number(root.user_profile?.sol_stock) > 0,
      saved: readChoice(),
    }
  }
  return null
}

const installed = new WeakSet<object>()

export function installTakeover(services: Any, enabled: () => boolean, open: (takeover: Takeover) => void) {
  const common = services?.get("commonSVC")
  if (typeof common?.openModal !== "function" || installed.has(common)) return
  installed.add(common)
  const original = common.openModal
  common.openModal = function (this: unknown, ...args: unknown[]) {
    let request: TakeoverRequest | null = null
    try {
      if (enabled()) request = readRequest(args[2], args[1], services)
    } catch {
      /* 읽지 못하면 ERP 창을 연다 */
    }
    if (!request) return original.apply(this, args)
    const $q = services.get("$q")
    const result = $q.defer()
    const root = services.get("$rootScope")
    let done = false
    const settle = (fn: () => void) => {
      if (done) return
      done = true
      if (root.$$phase) fn()
      else root.$apply(fn)
    }
    const finish = (value: unknown) => settle(() => result.resolve(value))
    const dismiss = (reason: unknown) => settle(() => result.reject(reason))
    open({ request, services, finish, cancel: () => dismiss("cancel") })
    return { result: result.promise, opened: $q.when(true), rendered: $q.when(true), closed: result.promise.then(() => {}, () => {}), close: finish, dismiss }
  }
}

export { RequestError }

const UNKNOWN = "처리 결과를 확인하지 못했습니다. 목록을 새로고침하고 반영 여부를 확인하세요."

/** 플토 요청 하나를 보낸다. 실패하면 RequestError. */
export function send(services: Any, call: () => Any): Promise<Any> {
  return new Promise((resolve, reject) => {
    const root = services.get("$rootScope")
    const run = () => {
      let result
      try { result = call() } catch { return reject(new RequestError(UNKNOWN)) }
      Promise.resolve(result).then(resolve, (e: Any) => {
        if (e == null) return reject(new RequestError(null))
        const messages = e.data?.messages
        const text = Array.isArray(messages) ? messages.filter((m) => typeof m === "string").join(" ") : messages
        // 명시적인 업무 거절만 다시 시도한다. 응답 없음·시간 초과·서버 장애에는 재전송하지 않는다.
        const refused = typeof text === "string" && text.trim() && (e.status == null || (e.status > 0 && e.status < 500 && e.status !== 408))
        reject(refused ? new RequestError(text, "rejected") : new RequestError(UNKNOWN))
      })
    }
    try {
      if (root.$$phase) run()
      else root.$apply(run)
    } catch {
      reject(new RequestError(UNKNOWN))
    }
  })
}

/** ERP 보류 창의 저장과 같은 요청. 사유는 주문 메모로 남는다. */
export async function holdOrders(services: Any, request: HoldRequest, reason: string) {
  const res = await send(services, () => services.get("shipmentModel").orderHold({
    bundle_codes: request.orders.map((o) => o.bundle_no),
    uniqList: request.orders.map((o) => o.uniq),
    holdReason: reason.trim() || undefined,
    status: request.status,
  }))
  if (res?.data === "fail") throw new RequestError(`${request.status}에 실패했습니다. 주문 상태를 확인하세요.`, "rejected")
  if (res?.data !== "success") throw new RequestError(UNKNOWN)
  services.get("commonSVC").showToaster("success", "성공", `${request.status}에 성공하였습니다.`)
}

/** ERP 출고지시 창의 실행과 같은 요청. 마지막 선택은 ERP 창과 같은 자리에 기억한다. */
export async function instructOrders(services: Any, request: InstructRequest, choice: InstructChoice) {
  try {
    localStorage.setItem(CHOICE_KEY, JSON.stringify({ auto_bundle: choice.bundle, use_yn: choice.remember }))
  } catch {
    /* 기억하지 못해도 출고지시는 진행한다 */
  }
  const res = await send(services, () => services.get("shipmentModel").deliveryInstruction({ ...request.data, auto_bundle: choice.bundle }))
  if (res?.data === "fail") throw new RequestError("출고지시에 실패했습니다. 주문 상태를 확인하세요.", "rejected")
  if (res?.data == null) throw new RequestError(UNKNOWN)
  services.get("commonSVC").showToaster("success", "성공", "주문이 출고대기로 변경됩니다. 출고관리 메뉴에서 출고처리하시기 바랍니다.")
}
