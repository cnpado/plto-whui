import { currentState, injector, workTabKey } from "./erp-shell"
import { prepareOrders, uploadBytes } from "@/lib/shipment-xlsx"
import type { Bundle, Carrier } from "@/lib/shipment"

// 배송관리만 출고 후 작업이다. 통합 출고와 일반 송장 등록은 출고관리 기준으로 접수한다.
export function shipmentType(screen = currentState().name): "delivery" | "unstoring" {
  return screen === "main.order_shipment_delivery_list" ? "delivery" : "unstoring"
}

export type OrderBatch = { name: string; groups: Bundle[]; count: number; account: string; carrier: Carrier; created: number; type: ReturnType<typeof shipmentType> }
type Callback = (state: string, result: {url?: {result?: string}}) => unknown
type Download = (url: string, params: Record<string, unknown>, done: Callback) => unknown

export function downloadFile(bytes: Uint8Array, name: string) {
  const link = document.createElement("a")
  link.href = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}

export function orderFile(url: string) {
  const u = new URL(url)
  if (u.origin !== "https://s3-ap-northeast-2.amazonaws.com" || !/^\/gmp01\/__temp__\/[^/]+$/.test(u.pathname)) return
  const name = decodeURIComponent(u.pathname.split("/").pop()!)
  if (!/^[^/\\]+_\d{17}\.xlsx$/i.test(name)) return
  const carrier = /^(CJ대한통운|로젠택배) 양식_\d{17}\.xlsx$/.exec(name)?.[1] as Carrier | undefined
  return { name, carrier }
}

// ERP가 권한·비밀번호와 선택 주문을 확인한 뒤 반환하는 이번 다운로드 한 건에만 적용한다.
export function installShipments(open: (batch?: OrderBatch, warning?: string, manual?:boolean) => void,
  manualFor:(account:string)=>boolean = () => false) {
  document.addEventListener("click", event => {
    const button = event.target instanceof Element && event.target.closest("button#downloadBtn")
    if (!button || !button.closest(".modal")?.textContent?.includes("주문 Excel 다운로드")) return
    const services = injector()
    const model = services?.get("commonModel")
    const account = workTabKey()
    if (!model || !account || typeof model.excelDownload !== "function") return
    const manual = manualFor(account)
    const type = shipmentType()
    const original: Download = model.excelDownload
    const restore = () => { if (model.excelDownload === intercept) model.excelDownload = original }
    const intercept: Download = (api, params, done) => {
      restore()
      if (!params?.template_no || params.excel_password_yn || params.send_email_yn ||
          !("down_carr_cd" in params) || typeof done !== "function") return original.call(model, api, params, done)
      return original.call(model, api, params, async (state, result) => {
        const url = result?.url?.result
        if (state !== "success" || !url) return done(state, result)
        let batch: OrderBatch | undefined
        try {
          const file = orderFile(url)
          if (!file || account !== workTabKey()) return done(state, result)
          const res = await fetch(url, { credentials: "omit", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(30000) })
          if (!res.ok) throw Error()
          const data = prepareOrders(new Uint8Array(await res.arrayBuffer()), file.carrier)
          if (account !== workTabKey()) return
          downloadFile(data.bytes, file.name)
          if (file.carrier) batch = { name: file.name, groups: data.groups, count: data.count, account, carrier:file.carrier, created:data.created, type }
        } catch {
          const fallback = done(state, result)
          if (!manual) open(undefined, "엑셀을 가공하지 못해 원본 다운로드를 요청했습니다. 주문 원본 파일을 직접 선택할 수 있습니다.")
          return fallback
        }
        // 원래 성공 콜백은 같은 파일을 다시 연다. 다운로드 창만 닫는다.
        button.closest(".modal-content")?.querySelector<HTMLButtonElement>('button[ng-click="cancel()"]')?.click()
        if (batch) open(batch,undefined,manual)
      })
    }
    model.excelDownload = intercept
    setTimeout(restore, 0)
  }, true)
}

export async function submitShipment(batch: OrderBatch, pairs: [string, string][]) {
  const erp = injector()
  if (!erp || batch.account !== workTabKey()) throw Error("로그인 계정이 바뀌었습니다. 주문을 다시 내려받으세요.")
  if (pairs.some(([id]) => !batch.groups.some(g => g.id === id && !g.locked)))
    throw Error("등록할 수 없는 묶음번호가 있습니다.")
  if (!erp.get("commonSVC").checkPermission("shipping.roles.excelOrder", erp.get("userInfo").permission))
    throw Error("배송정보 엑셀 작업 권한이 없습니다.")
  const file = new File([new Uint8Array(uploadBytes(pairs, batch.carrier))], batch.carrier + "_배송정보.xlsx",
    { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
  const error = await erp.get("workSVC").addExcelWork("UploadDeliveryInfoExcel", {
    default_carr_no: batch.carrier === "로젠택배" ? 7 : 4, field: { bundle_no: "묶음번호", invoice_no: "운송장번호", carr_no: "택배사" },
    type: batch.type, overwrite: false, is_global: false, headerRow: 1,
  }, file)
  if (error !== undefined) throw Error("접수 여부를 작업 관리에서 확인하세요. 자동으로 재시도하지 않습니다.")
}
