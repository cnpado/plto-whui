import {RequestError} from "@/lib/submission"
import {EditStore,PAYLOAD_KEYS} from "@/bridge/order-edit"

export class DispatchGrid {
  constructor(mode) {
    this.mode=mode
    this.store=new EditStore("preview-confirmation")
    const orders=["화이트","블랙"].map((option,i)=>({
      ...Object.fromEntries(PAYLOAD_KEYS.map(key=>[key,""])),uniq:"demo-"+i,
      shop_ord_no:"예시 주문 "+(i+1),ord_status:"신규주문",shop_opt_name:option,
    }))
    this.store.set(orders,"shop_opt_name","")
    this.current=new Map(orders.map(order=>[order.uniq,{...order,ord_status:mode==="blocked"?"배송완료":order.ord_status}]))
  }
  orderEditUnsupported(){return null}
  orderEntities(){return this.current}
  async reloadAndWait(){}
  async saveOrderEdits(rows){
    for(const row of rows) {
      if(this.mode==="mismatch" && row.uniq==="demo-1")continue
      Object.assign(this.current.get(row.uniq),row)
    }
    if(this.mode==="unverified")throw new RequestError("주문 저장 응답이 없습니다.")
  }
  finishEdit(){}
}
