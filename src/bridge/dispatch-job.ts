import { ask } from "@/lib/ask"
import { injector, workTabKey } from "./erp-shell"
import { dispatchOrders, type DispatchGrid } from "./dispatch"
import { targets, validateAction, verifyOrders, verifySend, type Entity, type JobOrder, type DispatchAction } from "@/lib/dispatch-job"
import { bundleQuery } from "./shipment-orders"

export async function readJob(account:string, orders:JobOrder[], signal:AbortSignal) {
  const result = await dispatchOrders(account,bundleQuery(orders.map(o => o.bundle)),signal)
  verifyOrders(orders,result.map(r => r.entity))
  return result
}

function current(account:string, signal:AbortSignal) {
  signal.throwIfAborted()
  if (account !== workTabKey()) throw Error("로그인 계정이 변경되었습니다.")
  return injector()
}

async function permission(account:string, signal:AbortSignal, screen:string, role?:string) {
  const erp = current(account,signal)
  try {
    const definition = erp.get("PermPermissionStore").getPermissionDefinition("order."+screen+"+write")
    await definition.validatePermission()
    const p = erp.get("userInfo").permission
    if (!p.order?.use_yn || (screen === "unstoring" && !p.shipping?.use_yn) ||
      (role && !erp.get("commonSVC").checkPermission(role,p))) throw Error()
  } catch { throw Error("해당 주문 작업 권한을 확인하세요.") }
  return current(account,signal)
}

function excel(erp:ReturnType<typeof injector>, grid:DispatchGrid, rows:Entity[]) {
  const data = grid.excelFields()
  if (!data || !rows.length) throw Error("엑셀 양식을 불러올 수 없습니다.")
  const orders = targets(rows)
  erp.get("commonSVC").openModal("lg",{data:{
    ...data, url:"/app/order/excel/downIntegrated", page:"payment", isGlobal:false,
    type:"select", isAll:false, uniq:rows.map(r=>r.uniq), count:rows.length, searchForm:bundleQuery(orders.map(o => o.bundle)),
  }},"ExcelDownIntegratedCtrl","views/order/shipment/modals/excel_down_integrated.html")
}

function request(label:string, start:(done:(state:string)=>void)=>void) {
  return new Promise<string>((resolve,reject)=>{
    const fail = () => reject(Error(label+" 결과를 확인하지 못했습니다. 상태를 다시 조회하세요."))
    const timeout = setTimeout(fail,30000)
    start(state=>{
      clearTimeout(timeout)
      if (state === "success") resolve(label+" 처리 완료")
      else fail()
    })
  })
}

// 한 번의 사용자 조작은 한 가지 ERP 작업만 실행한다.
export async function runAction(account:string, grid:DispatchGrid, before:Entity[], action:DispatchAction,
  signal:AbortSignal, markSubmitting:(ids:string[])=>void) {
  const orders = targets(before)
  const rows = (await readJob(account,orders,signal)).map(r=>r.entity)
  validateAction(before,rows,action)
  const ids = rows.map(r=>r.uniq)
  const expected = new Set(orders.map(o=>o.id))
  function checkSelection() {
    const selected = grid.selectedIds()
    if (selected.length !== expected.size || selected.some(id=>!expected.has(id)))
      throw Error("선택한 주문이 변경되어 작업을 중단했습니다. 다시 선택하세요.")
  }
  async function authorize(screen:string,role?:string) {
    const erp = await permission(account,signal,screen,role)
    checkSelection()
    return erp
  }
  // 묻는 동안에도 표가 갱신될 수 있으므로 답을 받은 뒤 계정과 선택을 다시 확인한다.
  async function confirmed(title:string,body:string,label:string) {
    if (!await ask({title,body,action:label,signal})) { signal.throwIfAborted(); return false }
    current(account,signal)
    checkSelection()
    return true
  }
  switch (action) {
    case "주문보류":
    case "출고보류": {
      const erp = await authorize(action === "주문보류" ? "order" : "unstoring")
      if (action === "출고보류" && erp.get("$rootScope").dooson_sol &&
        rows.some(r=>r["pa_addcol_추천박스"] === "매칭중"))
        throw Error("추천박스 매칭이 완료된 후 다시 시도하세요.")
      const modal = erp.get("commonSVC").openModal("",{data:{changeStatus:action,selectList:rows}},
        "orderHoldCtrl","views/order/shipment/modals/order_hold.html")
      const result = await Promise.resolve(modal.result).catch(()=>null)
      return result === "success" ? action+" 처리 완료" : action+"를 취소했습니다."
    }
    case "주문보류 해제":
    case "출고보류 해제": {
      const order = action === "주문보류 해제"
      const erp = await authorize(order ? "order" : "unstoring")
      const hint = order ? "신규주문으로 변경됩니다." : "송장이 있으면 운송장출력, 없으면 출고대기로 변경됩니다."
      if (!await confirmed("선택한 "+ids.length+"건의 "+(order ? "주문보류를" : "출고보류를")+" 해제할까요?",hint,"보류 해제")) return "취소했습니다."
      return request(action,done=>erp.get("shipmentModel").orderUnhold({
        uniqList:ids,status:order ? "신규주문" : "출고대기",shopType:"domestic",
      },done))
    }
    case "출고지시": {
      const erp = await authorize("order")
      const {sdate,edate,date_type} = grid.orderQuery
      const modal = erp.get("commonSVC").openModal("lg",{data:{
        sdate,edate,date_type,shopType:"domestic",count:ids.length,all:false,uniqList:ids,
      }},"OrderShipmentOrderUnstoringCtrl","views/order/shipment/modals/order_unstoring.html")
      const result = await Promise.resolve(modal.result).catch(()=>null)
      return result === "success" ? "출고지시 처리 완료" : "출고지시를 취소했습니다."
    }
    case "엑셀 다운로드":
      excel(await authorize("unstoring","shipping.roles.excelOrder"),grid,rows)
      return "엑셀 다운로드 창에서 택배사 양식을 선택하세요."
    case "송장 등록":
      await authorize("unstoring","shipping.roles.excelOrder")
      window.dispatchEvent(new CustomEvent("whui:dispatch-shipments",{detail:[...new Set(orders.map(o=>o.bundle))]}))
      return "송장 매칭 결과를 확인한 후 접수하세요."
    case "출고완료": {
      const erp = await authorize("unstoring")
      if (!await confirmed("선택한 "+ids.length+"건을 출고완료로 변경할까요?","쇼핑몰 운송장 전송은 별도로 진행하세요.","출고완료로 변경")) return "취소했습니다."
      return request(action,done=>erp.get("shipmentModel").orderFinish({
        bundle_codes:rows.map(r=>r.bundle_no), uniqList:ids, all:false,
        search:{...bundleQuery(orders.map(o => o.bundle)),page:"unstoring",status:["운송장출력"]},
      },done))
    }
    case "운송장 전송": {
      const erp = await authorize("delivery","order.roles.sendDelivNo")
      const check = await erp.get("shipmentModel").checkSendInvoice({uniqs:ids})
      verifySend(ids,check?.data)
      const work = current(account,signal).get("workSVC")
      checkSelection()
      if (!await confirmed("선택한 "+ids.length+"건의 운송장을 쇼핑몰에 전송할까요?","전송 후에는 수정 전송할 수 없습니다.","운송장 전송")) return "취소했습니다."
      markSubmitting(ids.map(String))
      const result = await work.addWorkSelect("SEND_INVOICE",{numbers:ids})
      if (result?.data?.result !== "success") throw Error("전송 접수 여부를 작업 관리에서 확인하세요.")
      return "운송장 전송 "+ids.length+"건 접수 · 작업 관리에서 최종 결과를 확인하세요."
    }
  }
}
