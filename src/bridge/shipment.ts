import { currentState, injector, workTabKey } from "./erp-shell"
import { deliveryRows, prepareOrders, uploadBytes, type CjTemplate } from "@/lib/shipment-xlsx"
import { bundleQuery, dispatchOrders } from "./shipment-orders"
import { logenQuantities } from "@/lib/logen-quantity"
import type { Bundle, Label } from "@/lib/shipment"
import { carriers, type Carrier } from "@/lib/carriers"
import { ShipmentIssue } from "@/lib/shipment-issue"
import { blockedIssue, lookupIssue, uploadBlockers } from "@/lib/shipment-upload"

// 배송관리만 출고 후 작업이다. 통합 출고와 일반 송장 등록은 출고관리 기준으로 접수한다.
export function shipmentType(screen = currentState().name): "delivery" | "unstoring" {
  return screen === "main.order_shipment_delivery_list" ? "delivery" : "unstoring"
}

export type OrderBatch = { name: string; groups: Bundle[]; count: number; account: string; carrier: Carrier; created: number; type: ReturnType<typeof shipmentType>; cj?:CjTemplate }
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

// 목록의 현재 선택은 다운로드 도중 바뀔 수 있어 ERP 다운로드 창에 전달된 ID를 복사한다.
function selectedOrders(button: Element): string[] {
  try {
    const angular = (window as any).angular
    for (const el of button.closest(".modal")?.querySelectorAll(".ui-grid") ?? []) {
      const data = angular.element(el).controller("uiGrid")?.grid?.appScope?.$parent?.modalData
      if (!data?.isAll && Array.isArray(data?.uniq) && data.uniq.length &&
          (!data.count || Number(data.count) === data.uniq.length)) return data.uniq.map(String)
    }
  } catch { /* 원본 다운로드는 계속한다. */ }
  return []
}

const unchecked = "로젠 합포장 수량을 대조하지 못했습니다. 발송 전에 원본 수량을 확인하세요."

async function checkLogen(account: string, selected: string[], data: ReturnType<typeof prepareOrders>) {
  if (!selected.length) return { data, warning: unchecked }
  try {
    const orders = await dispatchOrders(account, bundleQuery(data.groups.map(g => g.id)), AbortSignal.timeout(20000))
    const { changes, skipped } = logenQuantities(data.rows, orders.map(o => o.entity), selected)
    const notes: string[] = []
    if (changes.size) {
      const replacements = new Map([...changes].map(([row,value]) => [row.묶음번호,value]))
      data = prepareOrders(data.bytes, "로젠택배", replacements)
      notes.push("로젠 합포장 " + changes.size + "건의 수량을 보정했습니다.")
    }
    if (skipped) notes.push("대조하지 못한 " + skipped + "행은 원본 수량을 유지했습니다. 발송 전에 확인하세요.")
    return { data, warning: notes.join(" ") || undefined }
  } catch { return { data, warning: unchecked } }
}

// ERP가 권한·비밀번호와 선택 주문을 확인한 뒤 반환하는 이번 다운로드 한 건에만 적용한다.
export function installShipments(open: (batch?: OrderBatch, warning?: string, manual?:boolean, problem?:File) => void,
  manualFor:(account:string)=>boolean = () => false, correctLogen = () => false) {
  document.addEventListener("click", event => {
    const button = event.target instanceof Element && event.target.closest("button#downloadBtn")
    if (!button || !button.closest(".modal")?.textContent?.includes("주문 Excel 다운로드")) return
    const services = injector()
    const model = services?.get("commonModel")
    const account = workTabKey()
    if (!model || !account || typeof model.excelDownload !== "function") return
    const selected = correctLogen() ? selectedOrders(button) : undefined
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
        let warning: string | undefined
        let source: File | undefined
        try {
          const file = orderFile(url)
          if (!file || account !== workTabKey()) return done(state, result)
          const res = await fetch(url, { credentials: "omit", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(30000) })
          if (!res.ok) throw Error()
          const bytes = new Uint8Array(await res.arrayBuffer())
          source = new File([bytes], file.name)
          let data = prepareOrders(bytes, file.carrier)
          if (file.carrier === "로젠택배" && selected && account === workTabKey()) {
            const checked = await checkLogen(account, selected, data)
            data = checked.data
            warning = checked.warning
          }
          if (account !== workTabKey()) return
          downloadFile(data.bytes, file.name)
          if (file.carrier) batch = { name: file.name, groups: data.groups, count: data.count, account, carrier:file.carrier, created:data.created, type, cj:data.cj }
        } catch (error) {
          const fallback = done(state, result)
          // 고를 수 있는 문제면 받은 파일을 창에 넘겨 바로 선택지를 보여 준다.
          if (!manual) open(undefined, "엑셀을 가공하지 못해 원본 다운로드를 요청했습니다. 주문 원본 파일을 직접 선택할 수 있습니다.", false,
            error instanceof ShipmentIssue ? source : undefined)
          return fallback
        }
        // 원래 성공 콜백은 같은 파일을 다시 연다. 다운로드 창만 닫는다.
        button.closest(".modal-content")?.querySelector<HTMLButtonElement>('button[ng-click="cancel()"]')?.click()
        if (batch) open(batch,warning,manual)
      })
    }
    model.excelDownload = intercept
    setTimeout(restore, 0)
  }, true)
}

// 대기만 끝낸다. 플토에서 작업이 계속될 수 있으므로 실패로 단정하거나 재접수하지 않는다.
export async function waitForReceipt(start:()=>PromiseLike<unknown>, timeout=30000) {
  let timer:ReturnType<typeof setTimeout> | undefined
  try {
    const response = start()
    if (typeof response?.then !== "function") return false
    return await Promise.race([
      Promise.resolve(response).then(error=>error === undefined),
      new Promise<boolean>(resolve=>{ timer=setTimeout(()=>resolve(false),timeout) }),
    ])
  } catch { return false }
  finally { clearTimeout(timer) }
}

type ShipmentOrder = {bundle:string; entity:Record<string,unknown>}

export function reflectedCount(expected:Map<string,string>, carrier:Carrier, orders:ShipmentOrder[]) {
  const seen = new Set<string>(), mismatch = new Set<string>()
  for (const {bundle,entity} of orders) {
    if (!expected.has(bundle)) continue
    seen.add(bundle)
    if (Number(entity.carr_no) !== carriers[carrier].code ||
        String(entity.invoice_no ?? "").replace(/[\s-]/g,"") !== expected.get(bundle))
      mismatch.add(bundle)
  }
  return seen.size - mismatch.size
}

export async function checkShipment(batch:OrderBatch, pairs:[string,string][], rows:Label[]) {
  const expected = new Map(deliveryRows(pairs,batch.carrier,{groups:batch.groups,rows}).map(([no,,id])=>[id,no]))
  const orders = await dispatchOrders(batch.account,bundleQuery([...expected.keys()]),AbortSignal.timeout(30000))
  return reflectedCount(expected,batch.carrier,orders)
}

// 업로드 파일을 만들기 직전의 플토 상태로 점검한다. 문제가 있으면 사용자가 고른다.
export async function checkUpload(batch:OrderBatch, bundles:string[]) {
  let orders
  try { orders = await dispatchOrders(batch.account,bundleQuery(bundles),AbortSignal.timeout(30000)) }
  catch { throw lookupIssue() }
  const blockers = uploadBlockers(bundles,orders,batch.type)
  if (blockers.length) throw blockedIssue(blockers,bundles.length)
}

export async function submitShipment(batch: OrderBatch, pairs: [string, string][], rows:Label[]) {
  const erp = injector()
  if (!erp || batch.account !== workTabKey()) throw Error("로그인 계정이 바뀌었습니다. 주문을 다시 내려받으세요.")
  if (pairs.some(([id]) => !batch.groups.some(g => g.id === id && !g.locked)))
    throw Error("등록할 수 없는 묶음번호가 있습니다.")
  if (!erp.get("commonSVC").checkPermission("shipping.roles.excelOrder", erp.get("userInfo").permission))
    throw Error("배송정보 엑셀 작업 권한이 없습니다.")
  const file = new File([new Uint8Array(uploadBytes(pairs, batch.carrier, {groups:batch.groups,rows}))], batch.carrier + "_배송정보.xlsx",
    { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
  const work = erp.get("workSVC")
  return waitForReceipt(()=>work.addExcelWork("UploadDeliveryInfoExcel", {
    default_carr_no: carriers[batch.carrier].code, field: { bundle_no: "묶음번호", invoice_no: "운송장번호", carr_no: "택배사" },
    type: batch.type, overwrite: false, is_global: false, headerRow: 1,
  }, file))
}
