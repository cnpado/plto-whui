import {validTracking, type Carrier, type Label} from "./shipment"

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
  if (splits.length && carrier!=="로젠택배") throw Error("분할 포장은 로젠택배에서만 지원합니다.")
  return {pairs,splits}
}

type LiveOrder = {id:string; bundle:string; entity:Record<string,unknown>}
export function memoTargets(splits:Parcel[], orders:LiveOrder[]) {
  return splits.map(item=>{
    const matches=orders.filter(o=>o.bundle===item.bundle)
    if (matches.length!==1 || !/^[1-9]\d*$/.test(matches[0].id))
      throw Error("분할 포장 메모를 남길 주문을 하나로 확정하지 못했습니다. 묶음번호 "+item.bundle+"의 주문 구성을 확인하세요.")
    if (matches[0].entity.invoice_no) throw Error("이미 송장이 입력된 주문입니다. 주문을 다시 내려받으세요.")
    return {...item,uniq:matches[0].id}
  })
}

export function verified(job:MemoJob, orders:LiveOrder[]) {
  const matches = orders.filter(o=>o.bundle===job.bundle)
  const row=matches[0]
  return matches.length===1 && row.id===job.uniq && Number(row.entity.carr_no)===7 &&
    String(row.entity.invoice_no).replace(/[\s-]/g,"")===job.primary
}

export function splitNote(job:MemoJob) {
  return "[로젠택배 분할 포장] 대표 송장 "+job.primary+" / 추가 송장 "+job.extras.join(", ")
}
