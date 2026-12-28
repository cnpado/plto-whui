import { dispatchOrders } from "./shipment-orders"
import { loadErpMemos, memoTarget } from "./erp-grid"
import { injector, workTabKey } from "./erp-shell"
import { memoTargets, splitNote, verified, type MemoJob, type Parcel } from "@/lib/split-shipment"

async function lookup(account:string, jobs:Parcel[]) {
  if (workTabKey()!==account || !jobs.every(j=>/^\d{16}$/.test(j.bundle))) throw Error("계정과 묶음번호를 확인하세요.")
  return dispatchOrders(account,{
    page:"integrated",shopType:"domestic",status:["__ALL__"],date_type:"wdate",sdate:"",edate:"",
    selectDate:"ALL",multi_type:"bundle_no",multi_search_word:jobs.map(j=>j.bundle).join("\n"),
    orderby:[{key:"wdate",sort:"desc"},{key:"ord_time",sort:"desc"}],
  },AbortSignal.timeout(30000))
}

export async function prepareNotes(account:string,splits:Parcel[],skip?:ReadonlySet<string>) {
  const needed = splits.filter(s=>!skip?.has("memo:"+s.bundle))
  if (!needed.length) return []
  return memoTargets(needed,await lookup(account,needed),skip)
}

async function saveNote(account:string,job:MemoJob) {
  const erp=injector()
  const content=splitNote(job)
  const exists=async()=> {
    if (workTabKey()!==account) throw Error()
    return (await loadErpMemos(erp,job.uniq,"uniq")).some(m=>m.content.trim()===content)
  }
  if (await exists()) return
  if (workTabKey()!==account) throw Error()
  await erp.get("memoModel").add({...memoTarget(job.uniq,"uniq"),content})
  if (!await exists()) throw Error()
}

// 엑셀 접수와 실제 송장 반영 사이에는 지연이 있다. 재시도는 메모만 처리한다.
export async function finishNotes(account:string,jobs:MemoJob[]) {
  const failed:MemoJob[]=[]
  let waiting=jobs
  for (const delay of [0,1500,3000,5000]) {
    if (!waiting.length) break
    if (delay) await new Promise(resolve=>setTimeout(resolve,delay))
    const orders=await lookup(account,waiting).catch(()=>[])
    const next:MemoJob[]=[]
    for (const job of waiting) {
      if (!verified(job,orders)) {next.push(job);continue}
      try {await saveNote(account,job)} catch {failed.push(job)}
    }
    waiting=next
  }
  return [...failed,...waiting]
}
