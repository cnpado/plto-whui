import * as esbuild from "esbuild"
import {readFileSync,writeFileSync} from "node:fs"
import {join} from "node:path"
import {memoStates} from "../previews/memo-states.mjs"
import {states} from "../previews/states.mjs"

export async function buildStates({root,css,globalCss}) {
  await buildGallery({root,css,globalCss,confirmations:true,states:[
    ["저장","주문 정보 저장 · 2건","order"],
    ["저장","주문 저장 결과","result"],
    ["저장","주문 저장 불가","blocked"],
    ["저장","상품 정보 저장","product"],
    ["저장","판매가 변경 확인 필요","price"],
    ["삭제·폐기","상세 창 수정 폐기","leave"],
    ["삭제·폐기","출고 템플릿 그룹 삭제","delete"],
  ]})
  await buildGallery({root,css,globalCss,orderDetail:true,states:[
    ["주문 정보","기본","default"],
    ["주문 정보","세트 상품","set"],
    ["주문 정보","SKU 미매칭·배송지연","unmatched"],
    ["주문 정보","취소완료","claim"],
    ["주문 정보","긴 내용","long"],
    ["주문 정보","금액 권한 없음","limited"],
    ["수정","한 항목 고치기","editing"],
    ["수정","주소 고치기","address"],
    ["수정","저장하지 않은 수정","edited"],
    ["수정","저장 확인","review"],
    ["수정","필수값 빠짐","invalid"],
    ["수정","저장 완료","saved"],
    ["수정","일부 반영 안 됨","partial"],
    ["수정","행을 찾을 수 없음","gone"],
    ["다른 탭","추가 항목","extra"],
    ["다른 탭","이전 주문","previous"],
    ["다른 탭","이전 주문 상세","other"],
    ["다른 탭","이전 주문 없음","empty"],
    ["다른 탭","문의","inquiries"],
    ["조회 상태","불러오는 중","loading"],
    ["조회 상태","상세 조회 실패","failed"],
    ["조회 상태","탭 조회 실패","tabfailed"],
  ]})
  await buildGallery({root,css,globalCss,orderStatus:true,states:[
    ["보류","주문보류","hold-order"],
    ["보류","출고보류","hold-unstoring"],
    ["보류","보류 처리 중","hold-busy"],
    ["보류","보류 실패","hold-failed"],
    ["출고지시","선택한 주문","instruct-selected"],
    ["출고지시","묶음 처리 기억","instruct-remember"],
    ["출고지시","전체 주문","instruct-all"],
    ["출고지시","해외 주문","instruct-global"],
    ["출고지시","출고지시 처리 중","instruct-busy"],
    ["출고지시","출고지시 실패","instruct-failed"],
  ]})
  await buildGallery({root,css,globalCss,addressSearch:true,states:[
    ["입력","검색 전","default"],
    ["검색","검색 중","loading"],
    ["검색","검색 결과","few"],
    ["검색","결과가 많음","many"],
    ["검색","다음 페이지 조회 중","moving"],
    ["검색","검색 결과 없음","empty"],
    ["오류","주소 조회 실패","failed"],
  ]})
  await buildGallery({root,css,globalCss,address:true,states:[
    ["입력","기본","default"],
    ["입력","우편번호 없음","nozip"],
    ["검색","주소 검색 창","open"],
    ["검색","검색한 주소 선택","picked"],
    ["검색","선택하지 않고 닫음","closed"],
    ["오류","주소 미입력","empty"],
    ["오류","글자 수 초과","long"],
  ]})
  for(const memo of [false,true]) await buildGallery({root,css,globalCss,memo,states:memo?memoStates:states})
  await buildGallery({root,css,globalCss,tabs:true,states:[
    ["안내","현재 탭 다시 선택","current"],
    ["안내","설정 저장 제한","session"],
    ["오류","목록 열기 실패","failed"],
  ]})
  await buildGallery({root,css,globalCss,shipments:true,states:[
    ["연결","일반 송장","single"],
    ["연결","합포장 · 두 묶음에 송장 한 장","pack"],
    ["연결","합포장 · 중복 행 대조 완료","duplicate"],
    ["확인 필요","합포장 연결 해제","removed"],
    ["확인 필요","내품수량 불일치","quantity"],
    ["확인 필요","상품 옵션 불일치","option"],
    ["확인 필요","출력 미확정","invalid"],
    ["진행","접수 응답 대기","waiting"],
    ["확인 필요","접수 여부 미확인","unknown"],
    ["진행","송장 반영 조회 중","checking"],
    ["확인 필요","합포장 일부만 반영","partial"],
    ["확인 필요","조회 실패","failed"],
  ]})
}

async function buildGallery({root,css,globalCss,memo=false,tabs=false,shipments=false,address=false,addressSearch=false,orderStatus=false,orderDetail=false,confirmations=false,states}) {
  const path=file=>join(root,"previews",file)
  const file=confirmations?"confirmations.html":orderDetail?"order-detail.html":orderStatus?"order-status.html":addressSearch?"address-search.html":address?"address.html":shipments?"shipments.html":tabs?"tabs.html":memo?"memos.html":"states.html"
  const app=await esbuild.build({
    entryPoints:[path(confirmations?"confirmation-frame.jsx":orderDetail?"order-detail-frame.jsx":orderStatus?"order-status-frame.jsx":addressSearch?"address-search-frame.jsx":address?"address-frame.jsx":shipments?"shipment-frame.jsx":tabs?"tab-frame.jsx":memo?"memo-frame.jsx":"frame.jsx")],tsconfig:join(root,"tsconfig.json"),bundle:true,
    format:"iife",target:"chrome116",jsx:"automatic",write:false,metafile:true,
    minify:true,charset:"utf8",legalComments:"inline",define:{"process.env.NODE_ENV":'"production"'},
    plugins:memo?[{name:"demo-data",setup(b){
      b.onResolve({filter:/^@\/bridge\/(erp-shell|erp-grid|memo-nav|team-memos|hold-memo|consultation|memo-log)$/},()=>({path:path("memo-bindings.js")}))
      b.onResolve({filter:/^\.\/(erp-shell|erp-grid|team-memos|template|useDeployment|SystemSettings)$/},()=>({path:path("memo-fixture.js")}))
    }}]:[],
    alias:confirmations?{"@/bridge/dispatch":path("review-fixture.js")}:memo?{}:{"@/bridge/team-memos":path("sms-fixture.js"),"@/bridge/consultation":path("sms-fixture.js")}
  })
  const inputs=Object.keys(Object.values(app.metafile.outputs)[0].inputs).map(p=>p.replaceAll("\\","/"))
  const component=confirmations?"ui/EditBar.tsx":orderDetail?"ui/OrderDetail.tsx":orderStatus?"ui/OrderStatusDialogs.tsx":addressSearch?"ui/AddressSearch.tsx":address?"ui/CellEditor.tsx":shipments?"ui/ShipmentReview.tsx":tabs?"ui/shell/TabNotice.tsx":memo?"ui/TeamMemos.tsx":"ui/ContactActions.tsx"
  if(!inputs.some(p=>p.endsWith(component)) || inputs.some(p=>p.includes("src/bridge/") && !(confirmations && /\/(order-edit|order-save|product-fields)\.ts$/.test(p)) && !(address && p.endsWith("/order-edit.ts")) && !(orderDetail && /\/(order-detail|order-status|erp-request|order-edit|order-save)\.ts$/.test(p)) && !(memo && /\/(memo-log|mentions|order-status|consultation)\.ts$/.test(p))))
    throw Error("실제 UI와 가상 데이터 연결을 확인하세요. "+inputs.filter(p=>p.includes("src/bridge/")).join(", "))
  const frame=app.outputFiles[0].text
  if(new Set(states.map(s=>s[2])).size!==states.length) throw Error("중복된 미리보기 상태")
  const data=JSON.stringify({states,css,globalCss,frame,memo,tabs,shipments,address:address||addressSearch,confirmations,orderStatus,orderDetail}).replaceAll("<","\\u003c")
  let html=readFileSync(path("gallery.template.html"),"utf8").replace("/*PREVIEW_DATA*/",()=>data)
  if(confirmations) html=html.replace("문자 작성 · PLTO","변경 확인 · PLTO").replace("문자 작성과 전송 결과","저장과 변경 확인")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","카드 위에 현재 포커스가 있는 버튼을 표시합니다. 저장과 삭제는 예시 데이터에만 적용됩니다.")
    .replace("문자 작성 상태","변경 확인 상태").replace("min(348px","min(672px")
  if(memo) html=html.replace("문자 작성 · PLTO","메모 · PLTO").replace("문자 작성과 전송 결과","메모 패널")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","가상 데이터로 직접 조작할 수 있습니다. 카드의 초기화를 누르면 처음 상태로 돌아갑니다.")
    .replace("문자 작성 상태","메모 상태").replace("min(348px","min(416px")
  if(tabs) html=html.replace("문자 작성 · PLTO","업무 탭 · PLTO").replace("문자 작성과 전송 결과","업무 탭 안내")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","비교할 수 있도록 안내 문구를 계속 표시합니다. 실제 플토 화면으로 이동하지 않습니다.")
    .replace("문자 작성 상태","업무 탭 안내 상태").replace("min(348px","min(448px")
  if(shipments) html=html.replace("문자 작성 · PLTO","CJ 송장 · PLTO").replace("문자 작성과 전송 결과","CJ 송장 검토와 합포장")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","합포장을 펼쳐 묶음별 수량을 비교하고 연결을 해제하거나 다시 연결해 보세요. 결과 파일 변경은 가상 데이터를 바꿉니다.")
    .replace("문자 작성 상태","송장 검토 상태").replace("min(348px","min(960px").replace("max-width:320px","max-width:960px")
  if(orderDetail) html=html.replace("문자 작성 · PLTO","주문 상세 · PLTO").replace("문자 작성과 전송 결과","주문 상세 보기")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","가상 주문으로 값을 고쳐 저장하고 탭을 옮겨 볼 수 있습니다. 실제 주문은 바뀌지 않습니다. 메모와 로그는 오른쪽 상세 패널과 같은 화면이라 여기서는 뺐습니다.")
    .replace("문자 작성 상태","주문 상세 상태").replace("min(348px","min(1200px")
  if(orderStatus) html=html.replace("문자 작성 · PLTO","주문 상태 변경 · PLTO").replace("문자 작성과 전송 결과","보류와 출고지시")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","예시 주문으로 동작합니다. 실제 주문 상태는 바뀌지 않습니다.")
    .replace("문자 작성 상태","주문 상태 변경 창").replace("min(348px","min(512px")
  if(addressSearch) html=html.replace("문자 작성 · PLTO","주소 검색 · PLTO").replace("문자 작성과 전송 결과","주소 검색 창")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","가상 주소로 검색, 페이지 이동, 선택을 해 볼 수 있습니다. 실제 주소를 조회하지 않습니다.")
    .replace("문자 작성 상태","주소 검색 상태").replace("min(348px","min(480px").replace("max-width:320px","max-width:600px")
  if(address) html=html.replace("문자 작성 · PLTO","주소 수정 · PLTO").replace("문자 작성과 전송 결과","주소 수정과 주소 검색")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","주소 검색은 가상 주소로 동작합니다. 실제 주소를 조회하거나 주문을 바꾸지 않습니다.")
    .replace("문자 작성 상태","주소 수정 상태").replace("min(348px","min(384px")
  writeFileSync(path(file),html)
  console.log(path(file)+" · "+states.length+"개 상태")
}
