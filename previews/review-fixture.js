import {EditStore,PAYLOAD_KEYS} from "@/bridge/order-edit"

export class DispatchGrid {
  constructor(blocked) {
    this.store=new EditStore("preview-confirmation")
    const order={...Object.fromEntries(PAYLOAD_KEYS.map(key=>[key,""])),uniq:"demo",shop_ord_no:"예시 주문",ord_status:"신규주문",shop_opt_name:"화이트"}
    this.store.set([order],"shop_opt_name","블랙")
    this.current=new Map([[order.uniq,{...order,ord_status:blocked?"배송완료":order.ord_status}]])
  }
  orderEditUnsupported(){return null}
  orderEntities(){return this.current}
  async reloadAndWait(){}
  async saveOrderEdits(rows){for(const row of rows) Object.assign(this.current.get(row.uniq),row)}
  finishEdit(){}
}
