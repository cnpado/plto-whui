// 상태는 배지로, 점은 새 소식에만 쓰는 시안(2026-12-31). 실제 부품과 색을 쓰되 아직 실제 화면에는 연결하지 않았다.
import {createContext,useContext,useState} from "react"
import {Badge} from "@/components/ui/badge"
import {orderStatusValue,orderStatus,needsWork} from "@/bridge/order-status"
import {cn} from "@/lib/utils"
import {CorpChip} from "@/ui/CorpChip"
import {DataTable} from "@/ui/DataTable"
import {MemoIcon} from "@/ui/MemoImportant"
import {StatusBadge} from "@/ui/StatusBadge"
import {StatusRow} from "@/ui/shell/StatusRow"
import {FreshMark} from "@/ui/WorkCount"

/** now: 지금의 점. both: 이름 길이만큼의 배지. fixed: 표에서 폭이 같은 배지. */
export const MarkStyle=createContext("now")

/**
 * 모든 상태가 배지다. 손이 가지 않아도 되는 상태는 한 가지 회색을 쓴다. 고른 줄(face-picked)에서는 회색 면이 저절로 짙어진다.
 * 폭을 고정할 때는 가장 긴 이름(6글자, 「반품회수완료」)에 맞춘 88px이고, 열이 더 좁으면 열 폭까지 줄어 뒤가 잘린다.
 */
export function StatusMark({text,tone}){
  const style=useContext(MarkStyle)
  if(style==="now") return <StatusBadge text={text} tone={tone}/>
  return <Badge tone={["danger","warning"].includes(tone)?tone:"muted"} title={text}
    className={cn("text-label",style==="fixed"&&"w-[88px] max-w-full")}><span className="truncate">{text}</span></Badge>
}

/** 새 소식 점. 급한 정도는 숫자 색이 알리므로 점은 놓인 자리의 글자색 하나만 쓴다. */
export const NewsDot=({label="새 소식 있음"})=><span role="img" aria-label={label} title={label} className="size-2 shrink-0 rounded-full bg-current"/>
export const RowNews=()=>useContext(MarkStyle)==="now"?<FreshMark urgent={false}/>:<NewsDot label="새로 들어옴"/>

const rows=[
  ["신규주문","에이상사","쿠팡","무선 키보드 세트","open"],
  ["출고대기","에이상사","옥션","노트북 거치대 접이식"],
  ["주문보류","비상사","스마트스토어","기계식 키보드","pinned"],
  ["배송중","에이상사","지마켓","충전 케이블 2m"],
  ["배송지연","비상사","11번가","휴대용 모니터 15인치"],
  ["배송완료","씨상사","쿠팡","게이밍 헤드셋","done"],
  ["취소요청","에이상사","옥션","저소음 무선 마우스","mention"],
  ["운송장출력","씨상사","스마트스토어","USB 허브 4포트"],
  ["취소완료","비상사","쿠팡","모니터 받침대"],
  ["반품회수완료","에이상사","11번가","블루투스 스피커","open"],
  ["구매결정","씨상사","지마켓","실리콘 키스킨"],
  ["신규주문","비상사","쿠팡","노트북 파우치"],
]
// 아침에 처리할 주문만 조회한 표. 대부분 노랑이라 급한 줄이 묻히는지 본다.
const waiting=rows.map((r,i)=>[[2,7].includes(i)?["주문보류","배송지연"][+(i===7)]:i%3?"신규주문":"출고대기",...r.slice(1)])

const columns=[{key:"status",title:"주문상태",width:104},{key:"shop",title:"쇼핑몰",width:152},{key:"name",title:"상품명",width:152},{key:"memo",title:"메모",width:48,align:"center"}]
const names=["전체","신규주문","출고대기","주문보류","배송중","배송지연","취소요청"]
const node=node=>({kind:"node",node})
function Orders({list}){
  const [picked,pick]=useState([1,4]),[status,filter]=useState("전체")
  const shown=list.map((r,i)=>[r,i]).filter(([r])=>status==="전체"||r[0]===status)
  const now=useContext(MarkStyle)==="now"
  return <div className="space-y-2">
    <div className={cn(!now&&"[&_button>span[aria-hidden]]:hidden")}><StatusRow inline label="주문상태" options={names.map(label=>{
      const m=label==="전체"?null:orderStatus(label),count=label==="전체"?list.length:list.filter(r=>r[0]===label).length
      return {label,count:String(count),active:status===label,tone:m?.tone,urgent:!!m&&needsWork(m),select:()=>filter(label)}
    })}/></div>
    <DataTable label="주문" columns={columns} empty="일치하는 주문이 없습니다." rows={shown.map(([[text,corp,shop,name,memo],i])=>({
      key:String(i),selected:picked.includes(i),onSelect:()=>pick(old=>old.includes(i)?old.filter(p=>p!==i):[...old,i]),
      cells:[node(<StatusMark {...orderStatusValue(text)}/>),node(<><CorpChip corp={corp} className="mr-2"/>{shop}</>),{kind:"text",text:name},node(memo&&<MemoIcon level={memo} className="inline-block"/>)],
    }))}/>
  </div>
}

const styles=[["now","지금","모든 상태에 색 점"],["both","배지 · 이름 길이대로","이름이 길면 배지도 길다"],["fixed","배지 · 폭 고정","가장 긴 이름에 맞춘 88px, 글자는 가운데"]]
/** 같은 주문을 세 방식으로 나란히 놓는다. 줄을 누르면 고른 줄 위에서도 읽히는지 볼 수 있다. */
export const StatusCompare=({state})=><div className="grid grid-cols-3 gap-6 bg-background p-4 text-body text-foreground">
  {styles.map(([id,title,about])=><MarkStyle.Provider key={id} value={id}><section aria-label={title} className="min-w-0 space-y-3">
    <div><h3 className="type-section">{title}</h3><p className="type-help">{about}</p></div>
    <Orders list={state==="waiting"?waiting:rows}/>
  </section></MarkStyle.Provider>)}
</div>
