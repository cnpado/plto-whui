import {validTracking, type Label} from "./shipment"
import {carriers, type Carrier} from "./carriers"
import {noSkip, ShipmentIssue} from "./shipment-issue"

export type Parcel = {bundle:string; primary:string; extras:string[]}
export type MemoJob = Parcel & {uniq:string}

export function parcels(rows:Label[], ids:string[], preferred:Record<string,string>) {
  const groups = new Map<string,Label[]>()
  rows.forEach((row,i)=>{
    const id = ids[i]
    if (!id || row.problem) return
    if (!groups.has(id)) groups.set(id,[])
    groups.get(id)!.push(row)
  })
  const result = new Map<string,Parcel>()
  for (const [bundle,items] of groups) {
    items.sort((a,b)=>Number(a.sequence)-Number(b.sequence))
    const numbers = items.map(item=>item.tracking)
    const primary = numbers.includes(preferred[bundle]) ? preferred[bundle] : numbers[0]
    result.set(bundle,{bundle,primary,extras:numbers.filter(n=>n!==primary)})
  }
  return result
}

export function shipmentPlan(carrier:Carrier,rows:Label[],ids:string[],preferred:Record<string,string>) {
  const numbers = rows.filter((_,i)=>ids[i]).map(r=>r.tracking)
  const groups = parcels(rows,ids,preferred)
  const pairs:[string,string][] = []
  const splits:Parcel[] = []
  if (rows.some((r,i)=>ids[i] && r.problem) || numbers.some(n=>!validTracking(n,carrier)) ||
      new Set(numbers).size!==numbers.length) throw Error("중복되거나 유효하지 않은 운송장번호가 있습니다.")
  for (const item of groups.values()) {
    pairs.push([item.bundle,item.primary])
    if (item.extras.length) splits.push(item)
  }
  if (splits.length && !carriers[carrier].splitParcels) throw Error("분할 포장은 로젠택배에서만 지원합니다.")
  return {pairs,splits}
}

type LiveOrder = {id:string; bundle:string; entity:Record<string,unknown>}
export function memoTargets(splits:Parcel[], orders:LiveOrder[], skip = noSkip) {
  const jobs:MemoJob[] = []
  for (const item of splits) {
    if (skip.has("memo:"+item.bundle)) continue
    const matches=orders.filter(o=>o.bundle===item.bundle)
    const describe = {name:"묶음 "+item.bundle,details:["대표 송장 "+item.primary,"추가 송장 "+item.extras.join(", ")]}
    if (matches.some(o=>o.entity.invoice_no)) throw new ShipmentIssue("이미 송장이 입력된 주문이 있습니다",
      "플토에서 주문을 확인하세요. 이 묶음을 빼고 나머지를 접수할 수 있습니다.", [describe],
      [{label:"이 묶음 빼고 접수",skip:["bundle:"+item.bundle]}])
    if (matches.length!==1 || !/^[1-9]\d*$/.test(matches[0].id)) throw new ShipmentIssue("추가 송장 메모를 남길 주문을 정하지 못했습니다",
      "묶음에 주문이 여러 건이거나 조회되지 않습니다. 대표 송장만 접수하면 추가 번호는 직접 기록해야 합니다.", [describe],
      [{label:"대표 송장만 접수",skip:["memo:"+item.bundle]},{label:"이 묶음 빼고 접수",skip:["bundle:"+item.bundle]}])
    jobs.push({...item,uniq:matches[0].id})
  }
  return jobs
}

export function verified(job:MemoJob, orders:LiveOrder[]) {
  const matches = orders.filter(o=>o.bundle===job.bundle)
  const row=matches[0]
  return matches.length===1 && row.id===job.uniq && Number(row.entity.carr_no)===carriers["로젠택배"].code &&
    String(row.entity.invoice_no).replace(/[\s-]/g,"")===job.primary
}

export function splitNote(job:MemoJob) {
  return "[로젠택배 분할 포장] 대표 송장 "+job.primary+" / 추가 송장 "+job.extras.join(", ")
}
