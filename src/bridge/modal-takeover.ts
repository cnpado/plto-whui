/*
 * ERP 작업 창 대신 새 화면 띄우기.
 *
 * ERP 화면은 모두 commonSVC.openModal(크기, 값, 컨트롤러, 양식)으로 창을 열고 돌려받은 result만 기다린다.
 * 맡기로 한 컨트롤러면 ERP 창을 만들지 않고 새 화면을 띄운 뒤 같은 모양의 result를 돌려준다.
 * 창을 열기 전 검사(선택, 상태, 권한)와 끝난 뒤 다시 조회는 ERP 화면이 그대로 한다.
 * 어떤 창을 맡을 수 있는지는 docs/native-dialogs.md.
 */

import { linkDetailTarget, takeDetailTarget, type DetailTarget } from "./detail-target"
import { erpRequest, RequestError } from "./erp-request"
import { readDetailRequest, type DetailRequest } from "./order-detail"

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
/** 표에서 연 주문 상세. 메모와 로그는 연 행에 이어 쓴다. */
export type OrderDetailRequest = DetailRequest & { target: DetailTarget }
export type TakeoverRequest = HoldRequest | InstructRequest | AddressRequest | OrderDetailRequest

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
  /** 새 화면 대신 원래 ERP 창을 연다. 결과는 ERP 창의 결과를 그대로 돌려준다. */
  native(): void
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
export function readRequest(ctrl: unknown, resolve: Any, services: Any, template?: unknown): TakeoverRequest | null {
  if (ctrl === "ptguiZipcodeCtrl") return { kind: "address" }
  const data = resolve?.data
  if (!data || typeof data !== "object") return null
  if (ctrl === "OrderShipmentDetailCtrl") {
    const detail = readDetailRequest(data, template, services)
    const target = detail && takeDetailTarget(detail.uniq)
    return target ? { ...detail, target } : null
  }
  if (ctrl === "orderHoldCtrl") {
    const orders = data.selectList
    const status = data.changeStatus || "출고보류"
    if (!Array.isArray(orders) || !orders.length || orders.some((o) => o?.uniq == null) || !["주문보류", "출고보류"].includes(status)) return null
    return { kind: "hold", status, orders }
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
      if (enabled()) request = readRequest(args[2], args[1], services, args[3])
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
    const native = () => {
      const run = () => original.apply(this, args).result.then(finish, dismiss)
      if (request.kind === "detail") linkDetailTarget(request.target)
      if (root.$$phase) run()
      else root.$apply(run)
    }
    open({ request, services, finish, cancel: () => dismiss("cancel"), native })
    return { result: result.promise, opened: $q.when(true), rendered: $q.when(true), closed: result.promise.then(() => {}, () => {}), close: finish, dismiss }
  }
}

/** ERP 보류 창의 저장과 같은 요청. 사유는 주문 메모로 남는다. */
export async function holdOrders(services: Any, request: HoldRequest, reason: string) {
  const res = await erpRequest(services, () => services.get("shipmentModel").orderHold({
    bundle_codes: request.orders.map((o) => o.bundle_no),
    uniqList: request.orders.map((o) => o.uniq),
    holdReason: reason.trim() || undefined,
    status: request.status,
  }))
  if (res?.data !== "success") throw new RequestError(`${request.status}에 실패했습니다. 목록에서 상태를 확인해 주세요.`)
  services.get("commonSVC").showToaster("success", "성공", `${request.status}에 성공하였습니다.`)
}

/** ERP 출고지시 창의 실행과 같은 요청. 마지막 선택은 ERP 창과 같은 자리에 기억한다. */
export async function instructOrders(services: Any, request: InstructRequest, choice: InstructChoice) {
  try {
    localStorage.setItem(CHOICE_KEY, JSON.stringify({ auto_bundle: choice.bundle, use_yn: choice.remember }))
  } catch {
    /* 기억하지 못해도 출고지시는 진행한다 */
  }
  await erpRequest(services, () => services.get("shipmentModel").deliveryInstruction({ ...request.data, auto_bundle: choice.bundle }))
  services.get("commonSVC").showToaster("success", "성공", "주문이 출고대기로 변경됩니다. 출고관리 메뉴에서 출고처리하시기 바랍니다.")
}
