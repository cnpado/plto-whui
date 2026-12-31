import { createRoot } from "react-dom/client"
import { ShipmentPanel } from "@/ui/Shipments"
import { prepareOrders, sheetBytes } from "@/lib/shipment-xlsx"

// 가상 엑셀을 만들어 실제 창에 넣는다. 상태마다 다른 것은 파일 내용뿐이다.
const state = location.hash.slice(1)
const people = [["김하늘","서울 예시구 예시로 10 가상동 101호","무선 마우스 / 흰색"],["이바다","경기 예시시 가상로 25 302호","기계식 키보드 / 갈축"],
  ["박구름","부산 예시구 모래길 7 1204호","노트북 거치대 / 은색"],["최나무","대전 예시구 숲길 31 5층","USB 허브 / 4포트"],
  ["정노을","인천 예시구 바람로 88 가동 203호","모니터 받침대 / 원목"],["한별","광주 예시구 달빛로 12 701호","웹캠 / 검정"]]
const phone = i => "010-0000-000"+i
const order = (i,more) => ({묶음번호:"100000000000000"+(i+1),택배사:"CJ대한통운",쇼핑몰:i%2 ? "예시몰" : "가상마켓",운송장번호:"",수령자명:people[i][0],
  수령자휴대폰번호:phone(i),주소:people[i][1],"상품명+옵션":people[i][2],온라인상품명:people[i][2],주문수량:"1",추가구매옵션:"",...more})
const label = (i,more) => ({상태:"출력확정",운송장번호:"00000000010"+i,받는분:people[i][0],받는분전화번호:phone(i),받는분주소:people[i][1],
  상품명:people[i][2],내품수량:"1",수량:"1",...more})
const all = people.map((_,i)=>i)
const twin = {...order(0),묶음번호:"1000000000000009",쇼핑몰:"예시몰"}

let orders = all.map(i=>order(i)), labels = all.map(i=>label(i)), logen
const pack = () => { orders.push(twin); labels[0].내품수량 = "2" }
if (state==="pack" || state==="pack-return") pack()
if (state==="mismatch") labels[2].내품수량 = "3"
if (["review","candidates","search-return","search-empty"].includes(state)) {
  labels[1].받는분주소 = "경기 예시시 가상로 25 303호"
  labels[2].내품수량 = "3"
  labels[4].상태 = "접수"
  labels.pop()
}
if (state==="bad-row") orders[2].택배사 = "로젠택배"
if (state==="address") orders.push({...orders[3],주소:"대전 예시구 다른길 2"})
if (state==="same-number") labels[3].운송장번호 = labels[2].운송장번호
if (["rounds","split","memo"].includes(state)) logen = true
if (logen) orders = orders.slice(0,3).map(o=>({...o,택배사:"로젠택배"}))

const book = rows => sheetBytes("예시",Object.keys(rows[0]).map((_,i)=>String.fromCharCode(65+i)),[Object.keys(rows[0]),...rows.map(Object.values)])
function logenBook() {
  const head = ["No.","차수","순번","운송장번호","이름","주소","상세주소","전화","휴대폰","물품명","주문번호","파일명","출력시간"]
  const rounds = state==="rounds" ? [["1","10:02:00"],["2","10:04:30"]] : [["1","10:02:00"]]
  let n = 0
  const rows = rounds.flatMap(([round,time])=>[...orders.map((o,i)=>[o,o.온라인상품명,i]),...(state==="rounds" ? [] : [[orders[0],"충전 케이블",3]])]
    .map(([o,product,i])=>[String(++n),round,String(i+1),"1000000000"+(10+n),o.수령자명,o.주소,"","",o.수령자휴대폰번호,product,o.쇼핑몰,"",time]))
  return sheetBytes("예시",head.map((_,i)=>String.fromCharCode(65+i)),[["주문등록 출력완료"],head.map((_,i)=>i>3 && i<9 ? "수하인" : ""),head,...rows])
}
const file = (bytes,name) => new File([bytes],name)
const name = (logen ? "로젠택배" : "CJ대한통운")+" 양식_20261228100000000.xlsx"
const bytes = book(orders)
const orderProblem = state==="bad-row" || state==="address"
let initial, source
if (orderProblem) source = file(bytes,name)
else if (state!=="order") {
  const data = prepareOrders(bytes,"detect")
  initial = {name,groups:data.groups,count:data.count,account:"demo",carrier:data.carrier,created:data.created,type:"unstoring",cj:data.cj}
  if (state!=="drop" && state!=="drop-logen") source = logen ? file(logenBook(),"출력완료 (2026-12-28 10시30분00초).xlsx") : file(book(labels),"파일접수 상세내역.xlsx")
}
// 자동 접수를 거치는 상태는 실제 접수 흐름을 그대로 탄다.
const auto = ["mismatch","drop","done","waiting","unknown","blocked","lookup"].includes(state)

const shadow=document.querySelector("main").attachShadow({mode:"open"})
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent+"\n[data-window]>div{max-height:680px!important;margin:auto}"
const container=document.createElement("div")
container.dataset.window=""
container.className="w-fit mx-auto rounded-lg bg-background shadow-elev-3"
shadow.append(style,container)
createRoot(container).render(<ShipmentPanel initial={initial} source={source} expected={auto || !initial ? undefined : initial.groups.map(g=>g.id)}
  minimize={()=>{}} finish={()=>{}} continueWith={()=>{}}/>)
new ResizeObserver(()=>parent.postMessage({type:"preview-size",height:container.offsetHeight+48},"*")).observe(container)

// 실제로 행을 펼치고 탭을 오가면서 연결 전 입력을 보존하는지 비교한다.
if (["candidates","search-return","search-empty","pack-return"].includes(state)) {
  const button=text=>[...container.querySelectorAll("button")].find(b=>b.textContent.startsWith(text))
  const pick=()=>{
    const first=state==="pack-return"?container.querySelector("tbody [role=checkbox]"):button("주문 찾기")
    if(!first) return requestAnimationFrame(pick)
    first.click()
    if(state==="candidates") return
    if(state.startsWith("search-")) {
      const field=container.querySelector('input[aria-label="현재 목록 검색"]')
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(field,state==="search-empty"?"없는 송장":"이바다")
      field.dispatchEvent(new Event("input",{bubbles:true}))
    }
    requestAnimationFrame(()=>{
      button("연결됨").click()
      requestAnimationFrame(()=>button("확인 필요").click())
    })
  }
  requestAnimationFrame(pick)
}
