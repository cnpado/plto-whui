import {injector,memoIdentity} from "./erp-shell"
import {loadErpMemos,memoContent,memoTarget} from "./erp-grid"
import {samePhone,register,type Order,type Session,type Note} from "./team-memos"

export type Incoming={id:string;slot:string;name:string;kind:"ring"|"call"|"end";at:number;
  phone:string;started:number;connected?:number;mine:boolean;taken:boolean}

export function exactOrders(rows:Order[],account:string,value:string,manual=false) {
  const seen=new Set<string>()
  return rows.filter(o=>{
    const id=String(o.uniq)
    if(!/^[1-9]\d*$/.test(id) || seen.has(id) || String(o.sol_no)!==account.split(":")[0]) return false
    if(manual ? String(o.shop_ord_no??"")!==value : !samePhone(o,value)) return false
    seen.add(id)
    return true
  })
}

export function recentHistory(notes:Note[],phone:string) {
  return notes.filter(n=>phone && n.phone===phone && (n.link || n.pending || n.completed))
    .sort((a,b)=>b.updated-a.updated).slice(0,3)
}

export function recentNotes(notes:Note[],phone:string) {
  return notes.filter(n=>phone && n.phone===phone && !n.link && !n.pending && !n.completed)
    .sort((a,b)=>b.updated-a.updated).slice(0,3)
}

export function canDismiss(text:string,searching:boolean,busy:boolean,problem:string) {
  return !text && !searching && !busy && !problem
}

export function checkAccount(session:Session) {
  const user=memoIdentity()
  if(!user || user.account!==session.account || user.login!==session.profile?.login)
    throw Error("로그인 계정이 변경되었습니다.")
}

export async function lookup(session:Session,value:string,manual=false) {
  checkAccount(session)
  if(manual ? !value || /[\r\n]/.test(value) || value.length>128 : !/^0\d{8,10}$/.test(value))
    throw Error(manual?"쇼핑몰 주문번호 하나를 입력하세요.":"발신번호가 없습니다. 주문번호로 찾아주세요.")
  const services=injector()
  if(services?.get("userInfo")?.permission?.order?.use_yn!==true) throw Error("주문 조회 권한을 확인하세요.")
  const date=(days:number)=>new Date(Date.now()+32400000-days*86400000).toISOString().slice(0,10)
  const rows:Order[]=[]
  const words=manual?[""]:[value,value.replace(/^(02|0\d{2,3}?)(\d{3,4})(\d{4})$/,"$1-$2-$3")]
  for(const word of new Set(words)) {
    checkAccount(session)
    const {data}=await services.get("shipmentModel").list({page:"integrated",shopType:"domestic",status:["__ALL__"],
      delay_ship:"",start:0,length:100,orderby:"wdate desc",search_key:"all",search_word:word,search_type:"partial",
      date_type:"wdate",sdate:manual?"2001-01-01":date(90),edate:date(0),all_yn:0,
      multi_type:"shop_ord_no",multi_search_word:manual?value:""})
    checkAccount(session)
    if(!Array.isArray(data?.results) || data.error) throw Error("주문 조회에 실패했습니다.")
    if(data.recordsTotalCount>100) throw Error("조회 결과가 많습니다. 쇼핑몰 주문번호로 찾아주세요.")
    rows.push(...data.results)
  }
  return exactOrders(rows,session.account,value,manual)
}

export async function connectOrder(session:Session,note:Note,order:Order) {
  const services=injector()
  const active=()=>{try {checkAccount(session);return true} catch{return false}}
  await register(session,{
    screenStatus:null,
    memoOrders:()=>[order],
    loadMemos:uniq=>loadErpMemos(services,uniq,"uniq"),
    async addMemo(uniq,text) {
      checkAccount(session)
      const result=await services.get("memoModel").add({...memoTarget(uniq,"uniq"),content:memoContent(text)})
      if(result?.data?.error || result?.status && result.status!==200) throw Error("주문 메모 등록 결과를 확인하세요.")
    }
  },note,order,false,active)
}
