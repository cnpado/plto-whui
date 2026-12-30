// 로컬 미리보기 전용. 직원, 전화기와 기기 상태는 전부 가상이다.
import {RequestError} from "@/lib/submission"
const state=location.hash.slice(1)
export const session={url:"https://example.invalid",account:"demo",profile:{login:"demo"}}
export const memoIdentity=()=>({account:session.account,login:session.profile.login})
export class SessionExpired extends Error {}
const wait=()=>new Promise(()=>{})
const now=Date.now()
const staff=[{account:"demo",login:"demo",id:"관리자",admin:true,last:now},
  {account:"staff",login:"example",id:"상담",last:now-120000},{account:"team",login:"sample",id:"물류",last:now-450000}]
const images={configured:true,key:"예시",accountId:"example",bucket:"example-bucket",publicBaseUrl:"https://images.example.invalid",detailWidth:860}
const system={version:"1.2.0",staff,images,rolesOnly:state==="roles",local:true,uptime:9100,pending:1,
  update:{state:"최신 버전입니다.",available:null,checked:now},
  deployment:{now,devices:[{id:"demo-1",name:"상담용 PC",running:"1.2.0",disk:"1.2.0",seen:now-10000}],
    beeper:{api:"연결됨",messages:"연결됨",seen:now,update:false,configured:true,running:"4.0"}}}
const phones={ready:true,lines:[{name:"대표 전화",slot:"1",revision:3,accounts:["staff"],enabled:true,configured:true,state:"online",
  last:{kind:"ring",at:now-60000},history:[{kind:"ring",at:now-60000},{kind:"end",at:now-300000}]},
  {name:"배송 문의",slot:"2",revision:1,accounts:[],enabled:false,configured:false,state:"off"}]}
let reads=0
export async function request(_session,op,params) {
  if(op==="admin.phones") {
    if(state==="phones-failed") throw Error("회선을 불러오지 못했습니다. 연결 상태를 확인하세요.")
    return phones
  }
  if(op==="admin.phoneSave") {
    if(state==="phone-busy") return wait()
    if(state==="phone-unsure") throw new RequestError("전화기 설정을 확인하세요.")
    if(state==="phone-error") throw Error("다른 관리자가 설정을 바꿨습니다. 회선 정보를 다시 확인하세요.")
    const {slot,name,enabled,accounts}=params
    phones.lines=phones.lines.map(line=>line.slot===slot?{...line,name,enabled,accounts,configured:true}:line)
    return {...phones}
  }
  if(op==="admin.status") {
    if(state==="loading") return wait()
    if(state==="failed" || (state==="stale" && ++reads>1)) throw Error("관리 설정을 불러오지 못했습니다. 서버 연결을 확인하세요.")
  }
  if(op==="admin.imageSave") {
    if(state==="image-unsure") throw new RequestError("저장소 설정을 확인하세요.")
    const {accountId,bucket,publicBaseUrl,detailWidth}=params.store
    system.images={...images,accountId,bucket,publicBaseUrl,detailWidth}
  }
  if(op==="admin.rename") system.staff=system.staff.map(s=>s.account===params.target?{...s,id:params.id}:s)
  return {...system}
}
