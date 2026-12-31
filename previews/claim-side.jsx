// 미리보기에서 「알림」의 클레임 쪽을 맡는다. 실제 화면의 shell/ClaimCenter 자리이며, 조회 대신 예시 클레임을 받는다.
import {useEffect,useState} from "react"
import {groupClaims,toClaim} from "@/lib/claims"
import {closeAlerts,setClaimSummary,tabOpen,useAlerts} from "@/ui/alert-state"
import {ClaimPanel} from "@/ui/ClaimPanel"

const day=ago=>new Date(Date.now()+9*36e5-ago*864e5).toISOString().slice(0,10)+" 09:00:00"
export const claim=(uniq,ord_status,ago,shop_sale_name,shop_name,more)=>toClaim({uniq:String(uniq),ord_status,claim_time:day(ago),wdate:day(ago+3),out_time:day(ago+2),shop_sale_name,shop_name,shop_ord_no:"DEMO-"+uniq,...more})
export const cancel=claim(4,"취소요청",0,"노트북 거치대","옥션",{out_time:""})
export const late=claim(5,"반품요청",9,"저소음 무선 마우스","쿠팡")
export const delayed=claim(8,"반품지연",3,"휴대용 모니터 15인치","스마트스토어")
export const waiting=[claim(9,"반품접수",1,"게이밍 헤드셋","쿠팡"),claim(10,"교환진행",4,"노트북 파우치 14인치","옥션")]

/** fresh는 새로 들어온 주문의 식별자. 점은 이 탭을 보는 동안 남고 패널을 닫으면 사라진다. */
export function ClaimSide({claims,fresh=[],failed=false,on=true,rechecks}){
  const panel=useAlerts(),open=tabOpen(panel,"claim")&&!panel.phone
  const [left,setLeft]=useState(fresh),[marks,setMarks]=useState([]),[alerts,setAlerts]=useState(on)
  useEffect(()=>{if(open&&left.length){setMarks(old=>[...old,...left]);setLeft([])}},[open,left])
  useEffect(()=>{if(!panel.open)setMarks([])},[panel.open])
  useEffect(()=>{
    const {stop,pinned}=groupClaims(claims??[])
    setClaimSummary({count:stop.length+pinned.length,urgent:stop.length>0,fresh:!open&&left.length>0,failed})
  },[claims,open,left,failed])
  const seen={known:[],hold:[],fresh:(claims??[]).filter(c=>marks.includes(c.id)).map(c=>c.id+":"+c.kind)}
  return open&&<ClaimPanel claims={claims} seen={seen} failed={failed} onRefresh={()=>{}} onPick={closeAlerts} onScreen={closeAlerts}
    alerts={alerts} onAlerts={setAlerts} rechecks={rechecks} onRecheck={closeAlerts}/>
}
