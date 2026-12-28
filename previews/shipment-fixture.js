// 플토 연결만 가상으로 바꾼다. 창과 파일 판독, 매칭은 실제 코드를 쓴다.
import { blockedIssue, lookupIssue } from "@/lib/shipment-upload"
import { memoTargets } from "@/lib/split-shipment"

const state = () => location.hash.slice(1)
export const workTabKey = () => "demo"
export const erpDialogOpen = () => false
export const shipmentType = () => "unstoring"
export const downloadFile = () => {}
export const installShipments = () => {}
export async function checkUpload(batch,bundles) {
  if (state()==="blocked") throw blockedIssue([{bundle:bundles[0],reason:"이미 송장이 입력됨"},{bundle:bundles[1],reason:"주문 상태 출고보류"}],bundles.length)
  if (state()==="lookup") throw lookupIssue()
}
export function submitShipment() {
  return state()==="waiting" ? new Promise(()=>{}) : Promise.resolve(!["unknown"].includes(state()))
}
export const checkShipment = () => new Promise(resolve=>setTimeout(()=>resolve(1),800))
export async function prepareNotes(account,splits,skip) {
  return memoTargets(splits,state()==="memo" ? [] : splits.map((s,i)=>({id:String(i+1),bundle:s.bundle,entity:{}})),skip)
}
export const finishNotes = async () => []
