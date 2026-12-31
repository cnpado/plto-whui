// 알림 패널 시안의 가상 자료. 주문, 고객, 직원은 모두 예시이며 어디에도 연결하지 않는다.
import {toClaim} from "@/lib/claims"

export const noticePending=()=>false, requested=()=>false, canDiscard=()=>false

const min=60000, now=Date.now()
const day=ago=>new Date(now+9*36e5-ago*864e5).toISOString().slice(0,10)+" 09:00:00"
const claim=(uniq,ord_status,ago,shop_sale_name,shop_name,more)=>toClaim({uniq:String(uniq),ord_status,claim_time:day(ago),wdate:day(ago+3),out_time:day(ago+2),shop_sale_name,shop_name,shop_ord_no:"DEMO-"+uniq,...more})
export const claims=[
  claim(1,"취소요청",0,"노트북 거치대 접이식 알루미늄","옥션",{out_time:""}),
  claim(2,"반품요청",9,"저소음 무선 마우스","쿠팡"),
  claim(8,"반품지연",3,"휴대용 모니터 15인치","스마트스토어"),
  claim(3,"반품요청",0,"USB 허브 4포트","11번가"),
  claim(4,"교환요청",1,"실리콘 키스킨 투명","스마트스토어"),
  claim(5,"반품회수완료",2,"충전 케이블 2m","지마켓"),
  claim(9,"반품접수",1,"게이밍 헤드셋","쿠팡"),
  claim(10,"교환진행",4,"노트북 파우치 14인치","옥션"),
]
export const freshClaims=["1","3"]
export const rechecks=[
  {id:"6",product:"블루투스 스피커",shop:"토스 쇼핑",account:"demo",number:"DEMO-6",days:1,changes:[]},
  {id:"7",product:"모니터 받침대",shop:"쿠팡",account:"demo",number:"DEMO-7",days:5,later:"쇼핑몰 답변을 기다림",changes:[]},
]
// level은 실제 메모 단계(memo-flags)와 같다. step은 시안의 단계: 2 계속 인지, 3 메모 탭에서, 4 주문·상품을 조회할 때. end는 2단계를 끝내는 동작.
export const memos=[
  {id:"b",kind:"전화상담",step:2,level:"mention",end:"확인했습니다",fresh:true,by:"이유진",title:"정다온",text:"@김하늘 블랙 옵션으로 바꿀 수 있는지 확인 부탁드려요.",at:now-8*min},
  {id:"h",kind:"주문",step:2,level:"open",end:"주문에서 확인",by:"김하늘",title:"한지우",detail:"저소음 마우스",text:"주문에 등록됐는지 확인하지 못했습니다.",at:now-32*min},
  {id:"c",kind:"주문",step:2,level:"pinned",end:"완료",by:"박서윤",title:"한지우",detail:"저소음 마우스",text:"색상 변경 요청. 입고되면 먼저 출고하기로 했습니다.",at:now-95*min},
  {id:"a",kind:"일반",step:2,level:"notice",end:"확인했습니다",by:"이유진",title:"연말 배송 안내",text:"12월 31일은 택배 마감이 오후 1시로 당겨집니다.",at:now-50*min},
  {id:"d",kind:"전화상담",step:3,level:"open",by:"김하늘",title:"박지안",text:"배송 전에 연락을 요청하셨습니다.",at:now-19*min},
  {id:"g",kind:"일반",step:3,level:"open",by:"이유진",title:"온라인몰 담당자",text:"다음 달 행사 수량은 금요일까지 회신하기로 했습니다.",at:now-240*min},
  {id:"e",kind:"주문",step:4,level:"open",by:"김하늘",title:"정다온",detail:"무선 키보드 세트",text:"한영키 불량으로 교환을 요청하셨습니다. 오늘 먼저 출고하기로 했습니다.",at:now-110*min},
  {id:"i",kind:"주문",step:4,level:"open",by:"박서윤",title:"오세린",detail:"기계식 키보드",text:"보류 사유 · 입고 예정이라 다음 주에 출고",at:now-130*min},
  {id:"f",kind:"상품",step:4,level:"open",by:"박서윤",title:"무선 키보드 세트",text:"실버 옵션은 1월 둘째 주에 재입고됩니다.",at:now-180*min},
]
