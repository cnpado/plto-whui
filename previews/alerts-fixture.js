// 알림 패널 시안의 가상 자료. 주문, 고객, 직원은 모두 예시이며 어디에도 연결하지 않는다.
import {toClaim} from "@/lib/claims"

export const noticePending=()=>false, requested=()=>false, canDiscard=()=>false

const min=60000, now=Date.now()
const day=ago=>new Date(now+9*36e5-ago*864e5).toISOString().slice(0,10)+" 09:00:00"
const claim=(uniq,ord_status,ago,shop_sale_name,shop_name,more)=>toClaim({uniq:String(uniq),ord_status,claim_time:day(ago),wdate:day(ago+3),out_time:day(ago+2),shop_sale_name,shop_name,shop_ord_no:"DEMO-"+uniq,...more})
export const claims=[
  claim(1,"취소요청",0,"노트북 거치대 접이식 알루미늄","옥션",{out_time:""}),
  claim(2,"반품요청",9,"저소음 무선 마우스","쿠팡"),
  claim(3,"반품요청",0,"USB 허브 4포트","11번가"),
  claim(4,"교환요청",1,"실리콘 키스킨 투명","스마트스토어"),
  claim(5,"반품요청",2,"충전 케이블 2m","지마켓"),
]
export const freshClaims=["1","3"]
export const rechecks=[
  {id:"6",product:"블루투스 스피커",shop:"토스 쇼핑",account:"demo",number:"DEMO-6",days:1,owner:{name:"김하늘",mine:true,minutes:6},changes:[]},
  {id:"7",product:"모니터 받침대",shop:"쿠팡",account:"demo",number:"DEMO-7",days:5,owner:{name:"이유진",mine:false,minutes:12},changes:[]},
]
// level은 실제 메모 단계(memo-flags)와 같다. todo는 지금 숫자에 세는 메모다.
export const memos=[
  {id:"a",kind:"일반",level:"notice",todo:true,by:"이유진",title:"연말 배송 안내",text:"12월 31일은 택배 마감이 오후 1시로 당겨집니다.",at:now-50*min},
  {id:"b",kind:"전화상담",level:"mention",todo:true,fresh:true,by:"이유진",title:"정다온",text:"@김하늘 블랙 옵션으로 바꿀 수 있는지 확인 부탁드려요.",at:now-8*min},
  {id:"c",kind:"주문",level:"pinned",todo:true,by:"박서윤",title:"한지우",detail:"저소음 마우스",status:["출고대기","info"],text:"색상 변경 요청. 입고되면 먼저 출고하기로 했습니다.",at:now-95*min},
  {id:"d",kind:"전화상담",level:"open",by:"김하늘",title:"박지안",text:"배송 전에 연락을 요청하셨습니다.",wait:"자동 연결 대기",at:now-19*min},
  {id:"e",kind:"전화상담",level:"done",by:"김하늘",title:"정다온",detail:"무선 키보드 세트",status:["배송중","success"],text:"한영키 불량으로 교환을 요청하셨습니다. 오늘 먼저 출고하고, 회수는 제품을 받으신 뒤 진행하기로 했습니다.",at:now-110*min},
  {id:"f",kind:"상품",level:"open",by:"박서윤",title:"무선 키보드 세트",text:"실버 옵션 재입고 예정일을 확인해 주세요.",at:now-180*min},
  {id:"g",kind:"일반",level:"open",by:"이유진",title:"온라인몰 담당자",text:"다음 달 행사 수량은 금요일까지 회신하기로 했습니다.",at:now-240*min},
]
