import * as esbuild from "esbuild"
import { themePlugin } from "./theme.mjs"
import {readFileSync,writeFileSync} from "node:fs"
import {join,relative,resolve} from "node:path"
import {memoStates} from "../previews/memo-states.mjs"
import {states} from "../previews/states.mjs"
import {checkSamples} from "./design-inventory.mjs"
import {survey} from "../previews/survey.mjs"
import {tableModule,tablePreview} from "../previews/table-preview.mjs"

/** 빌드에서 사라진 타입이나 쓰지 않는 import는 미리보기에 포함된 것으로 세지 않는다. */
function emitted(root,metafile) {
  const files=new Set()
  for(const output of Object.values(metafile.outputs)){
    for(const [path,info] of Object.entries(output.inputs)){
      if(info.bytesInOutput>0)files.add(relative(root,resolve(path)).replaceAll("\\","/"))
    }
  }
  return files
}

function checkScreens(root,content,shown){
  const output=emitted(root,content)
  const missing=[]
  for(const dir of ["ui","components"]){
    const files=[...output].filter(p=>p.startsWith("src/"+dir+"/") && p.endsWith(".tsx"))
    if(!files.length)throw Error("배포 파일에서 src/"+dir+" 화면을 확인할 수 없습니다.")
    const absent=files.filter(p=>!shown.has(p))
    console.log("미리보기 포함 · src/"+dir+" TSX "+(files.length-absent.length)+"/"+files.length)
    missing.push(...absent)
  }
  if(missing.length)throw Error("배포 화면을 쓰는 상태별 미리보기를 추가하세요. "+missing.join(", "))
}

export async function buildStates({root,css,globalCss,content}) {
  const built=[]
  const shown=new Set()
  const buildGallery=options=>renderGallery(options,built,shown)
  await buildGallery({root,css,globalCss,confirmations:true,states:[
    ["저장","주문 정보 저장 · 2건","order"],
    ["저장","주문 전체 반영 · 표에서 바로 계속","saved"],
    ["저장","주문 전체 반영 후 결과 보기","result"],
    ["저장","주문 저장 후 응답 유실 · 조회로 확인","unverified"],
    ["저장","주문 일부만 반영","mismatch"],
    ["저장","주문 저장 불가","blocked"],
    ["저장","상품 정보 저장","product"],
    ["저장","판매가 변경 확인 필요","price"],
    ["삭제·폐기","상세 창 수정 폐기","leave"],
    ["삭제·폐기","출고 탭 삭제","delete"],
    ["삭제·폐기","주문 수정 모두 되돌리기","ask-revert"],
    ["삭제·폐기","저장 미확인 주문은 남기고 되돌리기","ask-revert-partial"],
    ["삭제·폐기","지금 탭의 상품 수정 되돌리기","ask-revert-product"],
    ["삭제·폐기","작성 중인 상담 지우기","ask-phone"],["삭제·폐기","주문에 연결한 메모 삭제","ask-receipt"],
    ["실행","주문보류 해제","ask-unhold"],
    ["실행","출고보류 해제","ask-shipping-unhold"],
    ["실행","출고완료로 변경","ask-finish"],
    ["실행","운송장 전송","ask-send"],
    ["실행","다른 탭과 겹치는 주문","ask-overlap"],
    ["실행","템플릿 저장 · 쓰는 상품도 바꿀지","ask-template"],
    ["실행","템플릿 저장 · 상품 수를 모름","ask-template-unknown"],
    ["실행","메모 서버 업데이트","ask-server"],
    ["알림","실행하지 못한 이유","notify"],
  ]})
  await buildGallery({root,css,globalCss,orderStatus:true,states:[
    ["보류","주문보류","hold-order"],
    ["보류","출고보류","hold-unstoring"],
    ["보류","보류 처리 중","hold-busy"],
    ["보류","처리 거절 · 수정 가능","hold-failed"],
    ["보류","처리 여부 미확인","hold-unsure"],
    ["보류","보류 사유를 적고 닫기","hold-leave"],
    ["출고지시","선택한 주문","instruct-selected"],
    ["출고지시","묶음 처리 기억","instruct-remember"],
    ["출고지시","전체 주문","instruct-all"],
    ["출고지시","해외 주문","instruct-global"],
    ["출고지시","출고지시 처리 중","instruct-busy"],
    ["출고지시","처리 거절","instruct-failed"],
    ["출고지시","처리 여부 미확인","instruct-unsure"],
  ]})
  await buildGallery({root,css,globalCss,screen:{
    name:"shell",title:"업무 탭과 화면 이동",about:"업무 탭과 메뉴에서 예시 주문, 상품, 문의를 오가 보세요. 계정과 기록은 예시이며 외부로 연결되지 않습니다.",
    width:1464,height:760,tables:true,shell:true,
    components:["shell/Shell","shell/WorkTabs","shell/PageHeader","shell/MenuDrawer","shell/ScreenSearch","SellerCenter","FallbackReason","PriceRestorer","RestoreNotice"],
  },states:[
    ["화면 이동","업무 탭과 표","home"],
    ["화면 이동","고정한 탭 없음","no-pins"],
    ["화면 이동","메뉴 펼침","menu"],
    ["화면 이동","화면 찾기","search"],
    ["화면 이동","다음 검색 결과로 이동","search-next"],
    ["화면 이동","검색어 지운 뒤 다시 입력","search-clear"],
    ["업무 탭","다른 업무에서 복귀 · 검색 유지","tab-return"],
    ["업무 탭","열려 있는 탭","tabs"],
    ["업무 탭","업무 탭 관리","manage"],
    ["업무 탭","검색 결과 없음","manage-empty"],
    ["퀵수집","퀵수집과 설정 버튼","quick"],
    ["퀵수집","플토가 흐리게 표시","quick-off"],
    ["퀵수집","누를 수 없음","quick-disabled"],
    ["퀵수집","플토가 숨긴 계정","quick-hidden"],
    ["판매자센터","연결한 계정","seller"],
    ["판매자센터","즐겨찾기","seller-star"],
    ["판매자센터","연결할 계정 없음","seller-empty"],
    ["판매자센터","검색 결과 없음","seller-no-match"],
    ["상태 알림","업데이트 가능","update"],
    ["상태 알림","업데이트 적용 중","update-busy"],
    ["상태 알림","예약 원복 완료","restore"],
    ["상태 알림","일부 상품 원복 확인","restore-partial"],
    ["원래 화면","전환 이유","reason"],
    ["원래 화면","이유 선택","reason-picked"],
    ["원래 화면","의견 입력","reason-note"],
    ["원래 화면","작성 후 닫기","reason-close"],
    ["원래 화면","의견 없이 전환","reason-skip"],
    ["원래 화면","새 화면으로 돌아오기","off"],
  ]})
  await buildGallery({root,css,globalCss,screen:{
    name:"tables",title:"주문·상품·문의 표",about:"예시 행을 눌러 상세를 보고 표에서 F2로 고쳐 보세요. 변경은 이 카드에만 남습니다.",
    width:1464,height:744,tables:true,
    components:["Workspace","OrderTable","TableToolbar","DetailPanel","ProductSheet","ServiceSheet","SheetEditBar",
      "InlineEditor","OrderLayoutSettings","RelatedPopover","EmptyState","CategoryFrame","MemoImportant","Skeletons","RefreshButton"],
  },states:[
    ["주문","주문 목록","orders"],
    ["주문","목록 조회 중","loading"],
    ["주문","페이지 이동 중 · 추가 이동과 행 수 변경 잠금","order-pages-loading"],
    ["주문","한 건 선택 후 갱신 중 · 이전 줄의 체크 잠금","order-pages-refresh"],
    ["주문","선택 처리 · 작업 순서와 건수","action-menu"],
    ["주문","같은 주문을 우클릭 · 작업 순서와 건수","action-context"],
    ["주문","두 페이지의 주문을 고른 뒤 우클릭","order-pages-menu"],
    ["주문","빈 목록","empty"],
    ["주문","조건 초기화","filtered"],
    ["주문","조회 실패 · 다시 시도","failed"],
    ["주문","행 선택","selected"],
    ["주문","선택 해제 · 수정 내용 유지","selection-cleared"],
    ["주문","상세 패널","detail"],
    ["주문","관련 상품 정보","related"],
    ["주문","열 폭 · 방향키로 조정","order-width"],
    ["주문","쇼핑몰 필터 · 전체 계정","order-filter"],
    ["주문","쇼핑몰 필터 · 검색 결과 밖 선택","order-filter-search"],
    ["주문","쇼핑몰 필터 · 검색 결과 없음","order-filter-empty"],
    ["주문","표 설정 · 열과 강조 규칙","order-layout"],
    ["주문","표 설정 · 열 이름 검색","order-layout-search"],
    ["주문","표 설정 · 일치하는 열이 없음","order-layout-empty"],
    ["주문 편집","옵션 입력","order-edit"],
    ["주문 편집","입력 중 맨 아래로 이동 · 위로 돌아가 확인","order-scroll"],
    ["주문 편집","입력 오류","order-invalid"],
    ["주문 편집","초안과 되돌리기","order-draft"],
    ["주문 편집","묶음번호 0 · 한 건만 수정","order-single"],
    ["주문 편집","합포장 · 적용 범위 안내","order-bundle-edit"],
    ["주문 편집","합포장 · 두 건 함께 수정","order-bundle"],
    ["주문 편집","합포장 · 수령 정보와 개별 옵션","order-bundle-review"],
    ["주문 편집","합포장 · 주문마다 다른 이전 값","order-bundle-before"],
    ["주문 편집","합포장 · 수령 정보만 되돌림","order-bundle-revert"],
    ["주문 편집","상세에서 합포장 주소 고치기","order-address"],
    ["주문 편집","저장 전 확인","order-review"],
    ["주문 편집","다른 페이지에만 있는 초안","order-pages-away"],
    ["주문 편집","현재 페이지에 저장할 주문 없음","order-pages-empty"],
    ["주문 편집","합포장 일부가 페이지 밖으로 이동","order-pages-split"],
    ["주문 편집","두 페이지 수정 · 이번에 보낼 주문","order-pages"],
    ["주문 편집","두 페이지 수정 · 제외한 초안 유지","order-pages-saved"],
    ["주문 편집","저장 완료 · 표에서 계속 작업","order-saved"],
    ["주문 편집","저장한 주문 확인","order-report"],
    ["주문 편집","일부 반영 · 미반영 먼저 보기","order-partial"],
    ["주문 편집","응답 누락 · 창에서 바로 조회","order-recheck"],
    ["주문 편집","다시 조회한 뒤 저장 확인","order-checked"],
    ["주문 편집","응답 누락 · 창을 닫고 다시 확인","order-unknown"],
    ["주문 편집","미확인 주문과 다른 수정","order-mixed"],
    ["주문 편집","수정 불가 주문","order-blocked"],
    ["메모","작성 중","memo-draft"],
    ["메모","등록 거절 · 원문 유지","memo-failed"],
    ["메모","응답 누락 · 목록에 있음","memo-unknown"],
    ["메모","응답 누락 · 미등록","memo-missing"],
    ["메모","등록 여부 확인 중 목록 조회 실패","memo-reload-failed"],
    ["메모","등록 뒤 고정 실패","memo-pin-failed"],
    ["상품","분류와 쇼핑몰 상품","products"],
    ["상품","마스터 선택","product-selected"],
    ["상품","마스터와 하위 상품 우클릭","product-menu"],
    ["상품","마스터와 쇼핑몰 상품 함께 선택","product-all"],
    ["상품","가격 권한 없음","product-limited"],
    ["상품","가격 초안과 상품 메모","product-memo"],
    ["상품","로그로 전환","product-log"],
    ["상품","메모 패널 접기","product-collapsed"],
    ["상품","SKU 메모","sku-memo"],
    ["상품","SKU 상품명 수정","sku-draft"],
    ["상품 편집","판매가 입력","product-edit"],
    ["상품 편집","입력 오류","product-invalid"],
    ["상품 편집","초안과 일괄 조정 잠금","product-draft"],
    ["상품 편집","다른 탭에 남은 초안","product-other"],
    ["상품 편집","저장 전 확인","product-review"],
    ["상품 편집","판매가 0원 확인","product-warning"],
    ["상품 편집","판매가 확인이 필요한 상품부터 검토","product-prices"],
    ["상품 편집","판매가를 확인한 뒤 저장 가능","product-prices-checked"],
    ["상품 편집","한 상품을 되돌린 뒤 남은 판매가 확인","product-prices-revert"],
    ["상품 편집","저장 중","product-saving"],
    ["상품 편집","저장 완료","product-saved"],
    ["상품 편집","일부만 반영","product-partial"],
    ["상품 편집","응답 누락 · 저장 결과 확인","product-unknown"],
    ["상품 편집","미확인과 전송하지 않은 상품","product-mixed"],
    ["상품 편집","다른 상품을 이어서 수정","product-mixed-edit"],
    ["상품 편집","다른 탭에 남은 미확인 상품","product-mixed-tab"],
    ["상품 편집","미확인 상품 제외 후 검토","product-mixed-review"],
    ["상품 편집","미확인 상품은 남기고 되돌리기","product-mixed-revert"],
    ["상품 편집","다른 상품 저장 뒤 미확인 건 재조회","product-mixed-saved"],
    ["문의·작업","문의 선택 전","inquiry"],
    ["문의·작업","문의 답변","inquiry-detail"],
    ["문의·작업","요약 탭","inquiry-summary"],
    ["문의·작업","상세 내용을 찾지 못함","inquiry-missing"],
    ["문의·작업","작업 결과","work-detail"],
  ]})
  await buildGallery({root,css,globalCss,dispatch:true,states:[
    ["탭","탭이 없는 처음 상태","start"],
    ["탭","전체","all"],
    ["탭","저장한 탭 선택","selected"],
    ["탭","탭이 많음","many"],
    ["상태","주문 상태 선택","status"],
    ["상태","주문 선택 · 가능한 작업","work"],
    ["상태","다른 페이지의 주문까지 선택","across-pages"],
    ["상태","선택한 주문 나눠 보기","stages-selected"],
    ["상태","신규주문만 보기 · 체크 유지","stages-filtered"],
    ["상태","전체 상태로 돌아오기","stages-back"],
    ["상태 갱신","조회 중","check-busy"],
    ["상태 갱신","상태 그대로","check-same"],
    ["상태 갱신","상태가 달라진 한 건 제외","check-changed"],
    ["상태 갱신","조회 실패","check-failed"],
    ["상태 갱신","이미 전송 요청한 주문","invoice-sent"],
    ["상태","다른 상태에서 고른 주문 제외","excluded"],
    ["상태","다른 탭에서 돌아온 뒤 선택 복원","returned"],
    ["상태","불러오는 중","loading"],
    ["상태","주문 없음","zero"],
    ["편집","탭 추가","add"],
    ["편집","탭 수정","edit"],
    ["편집","조건이 여러 개인 탭 수정","conditions"],
    ["편집","합포장 주문 함께 포함","bundle"],
    ["편집","다른 탭과 겹치는 조건","edit-overlap"],
    ["편집","빠진 값이 있어 저장할 수 없음","invalid"],
    ["편집","저장하지 않고 닫기","leave"],
    ["편집","탭 삭제","delete"],
    ["확인 필요","여러 탭에 겹치는 주문","overlap"],
    ["확인 필요","분류가 다른 묶음","mixed"],
    ["확인 필요","분류가 다른 묶음 · 처리 제한","mixed-work"],
    ["확인 필요","주문 조회 실패","failed"],
    ["확인 필요","탭 저장 실패","unsaved"],
  ]})
  await buildGallery({root,css,globalCss,statusColors:true,states:[
    ["주문","주문 상태","order-all"],
    ["주문","주문 상태 · 모두 0건","order-empty"],
    ["클레임","클레임 상태","claim-all"],
    ["상품","쇼핑몰 상품 판매 상태","sale-all"],
    ["상품","SKU 상품 상태","stock-all"],
    ["문의","문의 상태","inquiry-all"],
    ["작업","작업 상태 · 표","work-all"],
  ]})
  await buildGallery({root,css,globalCss,selection:true,states:[
    ["하나 고르기","분류 폴더","folder"],
    ["하나 고르기","상태 칩","chips"],
    ["하나 고르기","날짜","date"],
    ["하나 고르기","긴 항목 카드","cards"],
    ["여러 개 고르기","표의 행","table"],
    ["여러 개 고르기","표 전체 선택","table-all"],
    ["여러 개 고르기","체크박스","checkbox"],
    ["조작 중","키보드 포커스와 입력","focus"],
    ["조작 중","저장 전 · 처리 중 · 비활성","saving"],
    ["조작 중","검은 면 위의 포커스","focus-dark"],
    ["조작 중","오류와 키보드 초점","focus-error"],
    ["조작 중","마우스를 올려 비교 · 검색과 삭제","contrast"],
    ["조작 중","라디오 · 방향키로 고르기","radio"],
    ["조작 중","라디오 · 옮긴 뒤 Enter로 고르기","radio-manual"],
    ["표시","배지","badge"],
    ["우클릭 메뉴","주문 행 · V로 상품 페이지","menu-order"],
    ["우클릭 메뉴","여러 건 선택","menu-many"],
    ["우클릭 메뉴","상품 행","menu-product"],
    ["우클릭 메뉴","상품 5개 중 화면 밖 2개","menu-outside"],
    ["우클릭 메뉴","상품 페이지 링크 없음","menu-nolink"],
  ]})
  await buildGallery({root,css,globalCss,category:true,states:[
    ["폴더","전체 상품","all"],
    ["폴더","하위 폴더 선택","leaf"],
    ["폴더","상위 폴더 선택 · 하위 포함","parent"],
    ["폴더","상품이 없는 폴더","zero"],
    ["폴더","거의 분류하지 않은 처음 상태","start"],
    ["폴더","다른 조건을 바꿔 건수를 모름","partial"],
    ["찾기","분류 이름 찾기","search"],
    ["찾기","맞는 분류 없음","search-empty"],
    ["접기","패널 접음","closed"],
    ["접기","분류를 건 채 접음","closed-leaf"],
    ["상태","불러오는 중","loading"],
    ["상태","만든 분류 없음","empty"],
    ["상태","분류 조회 실패","failed"],
    ["상품 넣기","폴더로 끌어 넣기","drag"],
    ["상품 넣기","넣는 중","saving"],
    ["상품 넣기","우클릭 메뉴","menu"],
    ["폴더에서 고치기","⋯ 또는 우클릭 메뉴","edit-menu"],
    ["폴더에서 고치기","대분류 추가","edit-root"],
    ["폴더에서 고치기","하위 분류 추가","edit-add"],
    ["폴더에서 고치기","이름 바꾸기","edit-rename"],
    ["폴더에서 고치기","쓸 수 없는 이름","edit-invalid"],
    ["폴더에서 고치기","끌어서 순서 바꾸기","edit-sort"],
    ["폴더에서 고치기","삭제 확인","edit-delete"],
    ["폴더에서 고치기","저장하는 중","edit-saving"],
    ["폴더에서 고치기","저장하지 못함","edit-failed"],
    ["폴더에서 고치기","고칠 권한 없음","readonly"],
    ["분류 관리 창","고른 분류의 단계를 펼침","manage"],
    ["분류 관리 창","처음 연 모습","manage-start"],
    ["분류 관리 창","분류 추가","manage-add"],
    ["분류 관리 창","⋯ 메뉴","manage-menu"],
    ["분류 관리 창","삭제 확인","manage-delete"],
    ["분류 관리 창","저장하지 못함","manage-failed"],
    ["분류 관리 창","만든 분류 없음","manage-empty"],
  ]})
  await buildGallery({root,css,globalCss,productForm:true,states:[
    ["상품","쇼핑몰 상품","shop"],
    ["상품","마스터상품","master"],
    ["상품","조합형 옵션","options"],
    ["상품","마스터상품 · 옵션이 하나인 조합형","master-option"],
    ["상품","마스터와 SKU상품이 다름","sku-diff"],
    ["상품","마스터와 SKU상품이 다름 · 옵션 여러 개","sku-diff-many"],
    ["상품","옵션을 쓸 수 없는 카테고리","limit-category"],
    ["상품","마스터 저장으로 옵션이 바뀌지 않음","limit-master"],
    ["상품","이름과 이미지 없음 · 판매중지","bare"],
    ["상품","유의사항 펼침","notice"],
    ["수정","수정한 항목 있음","changed"],
    ["수정","저장하지 못함 · 확인할 항목","invalid"],
    ["수정","저장하지 않고 닫기","leave"],
    ["수정","저장 버튼 비활성","blocked"],
    ["메모·로그","메모","memo"],
    ["메모·로그","로그","log"],
  ]})
  await buildGallery({root,css,globalCss,productForm:true,productAdd:true,states:[
    ["쇼핑몰 상품 등록","쇼핑몰을 고르기 전","register-locked"],
    ["쇼핑몰 상품 등록","쇼핑몰과 카테고리를 정함","register-ready"],
    ["쇼핑몰 상품 등록","기본 정보 · 상품명 비교","register-info"],
    ["쇼핑몰 상품 등록","기본 정보 · 일부만 채움","register-some"],
    ["쇼핑몰 상품 등록","빈 항목을 모두 넣음 · 되돌리기","register-filled"],
    ["쇼핑몰 상품 등록","참고 상품을 접음","register-folded"],
    ["쇼핑몰 상품 등록","이미지","register-image"],
    ["쇼핑몰 상품 등록","상세설명","register-detail"],
    ["쇼핑몰 상품 등록","쇼핑몰 설정","register-shop"],
    ["쇼핑몰 상품 등록","등록하지 못함 · 확인할 항목","register-invalid"],
    ["쇼핑몰 상품 등록","등록하는 중","register-busy"],
    ["쇼핑몰 상품 등록","적은 내용을 두고 닫기","register-leave"],
    ["참고 상품","고르기 전 · 최근에 등록한 상품","register-find"],
    ["참고 상품","상품명으로 다시 찾기","register-search"],
    ["참고 상품","등록한 상품이 없음","register-empty"],
    ["참고 상품","불러오는 중 · 15초 뒤에는 실패로 바뀜","register-loading"],
    ["참고 상품","불러오지 못함","register-failed"],
    ["SKU상품","등록 화면","sku-page"],
    ["SKU상품","등록 창","sku-modal"],
    ["SKU상품","속성 일괄 등록","sku-multi"],
    ["SKU상품","등록하지 못함 · 확인할 항목","sku-invalid"],
    ["SKU상품","적은 내용을 두고 닫기","sku-leave"],
    ["SKU상품","상세","sku-edit"],
    ["SKU상품","상세 · 품절","sku-soldout"],
    ["쇼핑몰 상품 추가","일반","add-general"],
    ["쇼핑몰 상품 추가","일반 · 옵션 재설정","add-options"],
    ["쇼핑몰 상품 추가","단일 · 계정을 고르기 전","add-single"],
    ["쇼핑몰 상품 추가","단일 · 카테고리 매칭 후","add-matched"],
  ]})
  await buildGallery({root,css,globalCss,categoryTemplate:true,states:[
    ["관리 화면 시안","고르기 전","screen-empty"],
    ["관리 화면 시안","템플릿 선택","screen-selected"],
    ["관리 화면 시안","검색 결과 · 저장할 것 있음","screen-search"],
    ["관리 화면 시안","카테고리 없는 쇼핑몰만 보기","screen-missing"],
    ["관리 화면 시안","새 템플릿","screen-new"],
    ["관리 화면 시안","불러오는 중","screen-loading"],
    ["관리 화면 시안","저장한 템플릿 없음","screen-none"],
    ["템플릿","템플릿 고르기 전","empty"],
    ["템플릿","유의사항 펼침","notes"],
    ["템플릿","템플릿 선택 · 바로 설정 가능","selected"],
    ["템플릿","목록 접고 쇼핑몰 확인","list-folded"],
    ["템플릿","다시 펼친 뒤 검색어와 최근 사용 유지","list-return"],
    ["템플릿","새 템플릿","new"],
    ["템플릿","불러오는 중","loading"],
    ["템플릿","저장한 템플릿 없음","notemplate"],
    ["쇼핑몰","쇼핑몰 상세 펼침","detail"],
    ["쇼핑몰","상세 불러오는 중","opening"],
    ["쇼핑몰","검색 결과 · 확인할 쇼핑몰 있음","search"],
    ["쇼핑몰","확인이 필요한 쇼핑몰만 보기","filter-check"],
    ["쇼핑몰","마지막 확인을 마친 뒤","checked"],
    ["쇼핑몰","카테고리 없는 쇼핑몰만 보기","filter-none"],
    ["쇼핑몰","검색어 변경 · 선택 유지","search-edited"],
    ["쇼핑몰","검색어 지운 뒤 · 이전 후보 복원","search-cleared"],
    ["쇼핑몰","검색 중","searching"],
    ["쇼핑몰","카테고리 후보 고르기","candidates"],
    ["쇼핑몰","240개 후보에서 다시 찾기","candidate-search"],
    ["쇼핑몰","연결된 쇼핑몰 상품 없음","noshop"],
    ["저장","바꾼 카테고리 있음","pending"],
    ["저장","템플릿 저장 중","saving"],
    ["저장","상품에 설정 중","applying"],
  ]})
  await buildGallery({root,css,globalCss,detailImage:true,states:[
    ["입력","기본","default"],
    ["입력","읽기 전용 · 비활성","readonly"],
    ["진행","올리는 중","uploading"],
    ["결과","모두 넣음","done"],
    ["결과","일부 실패 · 다시 시도","partial"],
    ["오류","저장소 연결 실패","offline"],
    ["오류","하루 한도 초과 · 목록이 김","many"],
  ]})
  await buildGallery({root,css,globalCss,imageLibrary:true,states:[
    ["넣기","상세설명에서 열기 · 추천","default"],
    ["넣기","순서대로 고름 · 정보 보기","picked"],
    ["넣기","고른 사진을 유지하고 다른 이름 검색","search-picked"],
    ["넣기","세트 모두 고르기","set"],
    ["넣기","고른 이미지를 세트로 저장","saveset"],
    ["넣기","상품 이미지 칸 · 최대 3장","slot"],
    ["넣기","대표 이미지 칸 · 한 장","single"],
    ["넣기","머리말·꼬리말에서 열기","template"],
    ["넣기","찾기","search"],
    ["올리기","올리는 중","uploading"],
    ["올리기","올린 이미지를 바로 고름","added"],
    ["올리기","일부 실패","partial"],
    ["올리기","저장소 연결 전 · 꺼내 쓰기만","disconnected"],
    ["올리기","메모 서버 이전 버전 · 보관함 없음","old-server"],
    ["템플릿","보관함 없이도 템플릿 사용","t-old-server"],
    ["관리","전체 보기","manage"],
    ["관리","정리 필요 · 여러 장 한 번에","bulk"],
    ["덮어쓰기","새 이미지 확인","over"],
    ["덮어쓰기","지금보다 좁은 이미지","over-narrow"],
    ["덮어쓰기","덮어쓰는 중","over-busy"],
    ["덮어쓰기","덮어씀","over-done"],
    ["덮어쓰기","덮어씀 · Cloudflare 캐시를 지워야 함","over-stuck"],
    ["덮어쓰기","덮어쓰지 못함","over-failed"],
    ["덮어쓰기","이전 판으로 되돌리기","replace"],
    ["덮어쓰기","권한 없는 계정 · 기록만","staff"],
    ["안내","불러오는 중","loading"],
    ["안내","보관한 이미지 없음","empty"],
    ["안내","추천할 이미지가 적은 상품","nomatch"],
    ["안내","보관함 불러오기 실패","error"],
    ["안내","정보 저장 실패","unsaved"],
  ]})
  await buildGallery({root,css,globalCss,productForm:true,productTools:true,states:[
    ["쇼핑몰 표시","쇼핑몰(계정) 칸","mall-list"],
    ["쇼핑몰 표시","쇼핑몰(계정) 칸 · 플토 글자에 별칭이 있음","mall-nick"],
    ["마스터상품 저장","마스터상품만","master-only"],
    ["마스터상품 저장","수정한 항목을 쇼핑몰 상품에도","master-changed"],
    ["마스터상품 저장","상품명과 카테고리를 수정함","master-name"],
    ["마스터상품 저장","수정한 항목을 알 수 없음","master-unsure"],
    ["마스터상품 저장","쇼핑몰 상품 불러오는 중","master-loading"],
    ["마스터상품 저장","쇼핑몰 상품 불러오기 실패","master-failed"],
    ["마스터상품 저장","연결된 쇼핑몰 상품 없음","master-empty"],
    ["정보 일괄 수정","항목을 고르기 전","batch-empty"],
    ["정보 일괄 수정","상품명과 판매가를 고름","batch-picked"],
    ["정보 일괄 수정","이전 · 비교용","batch-before"],
    ["SKU상품 매칭","모델명으로 먼저 찾음","sku-model"],
    ["SKU상품 매칭","전체 목록","sku-list"],
    ["SKU상품 매칭","이전 · 비교용","sku-before"],
  ]})
  await buildGallery({root,css,globalCss,productForm:true,imageDrawer:true,states:[
    ["본문","처음 상태 · 이미지 순서","body"],
    ["넣기","본문에서 돌아온 뒤 이미지 검색어 복원","search-return"],
    ["본문","순서를 바꿈 · 되돌리기","moved"],
    ["본문","한 장을 뺌 · 되돌리기","removed"],
    ["본문","다른 이미지로 바꾸는 중","swap"],
    ["본문","본문에 이미지 없음","blank"],
    ["템플릿","본문 위에 고른 템플릿이 보임","t-chosen"],
    ["템플릿","고른 템플릿 없음","t-none"],
    ["템플릿","칸을 눌러 연 창","t-dialog"],
    ["템플릿","없음에서 처음 고르기","t-first"],
    ["템플릿","이름으로 찾기","t-search"],
    ["템플릿","다른 템플릿 고르기","t-pick"],
    ["템플릿","바꾼 뒤 · 되돌리기","t-changed"],
    ["템플릿","이 상품에서 빼기","t-release"],
    ["템플릿","뺀 뒤 · 안내","t-released"],
    ["템플릿","이미지 넣음","t-inserted"],
    ["템플릿","들어 있는 이미지","t-images"],
    ["템플릿","이미지 뺌 · 되돌리기","t-removed"],
    ["템플릿","전체 보기로 연 보관함","t-library"],
    ["템플릿","함께 바뀌는 상품 확인","t-confirm"],
    ["템플릿","저장하는 중","t-saving"],
    ["템플릿","저장 실패","t-failed"],
    ["템플릿","다른 곳에서 고친 템플릿","t-conflict"],
    ["템플릿","저장하지 않고 닫기","t-discard"],
    ["템플릿","새 템플릿","t-new"],
    ["템플릿","새 템플릿 · 빠진 항목","t-problem"],
    ["템플릿","본문과 이어서 보기","t-preview"],
    ["템플릿","삭제된 템플릿","t-deleted"],
    ["템플릿","불러오는 중","t-loading"],
    ["템플릿","불러오기 실패","t-error"],
    ["템플릿","고른 템플릿 여는 중","t-reading"],
    ["템플릿","고른 템플릿 열기 실패","t-unread"],
    ["템플릿","읽기 전용","t-readonly"],
    ["마스터 상품","적용된 템플릿 없음","t-master"],
    ["마스터 상품","적용된 템플릿 없음 · 연 창","t-master-dialog"],
    ["마스터 상품","모든 쇼핑몰 상품에 적용됨","t-master-all"],
    ["마스터 상품","일부에만 적용됨","t-master-some"],
    ["마스터 상품","서로 다른 템플릿 사용","t-master-mixed"],
    ["마스터 상품","연결된 쇼핑몰 상품 없음","t-master-noshop"],
    ["마스터 상품","템플릿 고르기","t-master-pick"],
    ["마스터 상품","한꺼번에 적용 확인","t-master-confirm"],
    ["마스터 상품","쓰던 템플릿이 바뀌는 상품 있음","t-master-change"],
    ["마스터 상품","모두 빼기 확인","t-master-release"],
    ["마스터 상품","적용하는 중","t-master-applying"],
    ["마스터 상품","적용 실패","t-master-failed"],
    ["넣기","추천","open"],
    ["넣기","이미지 한 장 넣음","inserted"],
    ["넣기","세트 한 번에 넣음","set"],
    ["넣기","찾기","search"],
    ["넣기","올리는 중","uploading"],
    ["넣기","올린 이미지가 본문에 들어감","uploaded"],
    ["보관함","전체 보기로 연 보관함","library"],
    ["안내","불러오는 중","loading"],
    ["안내","보관함 불러오기 실패","error"],
    ["안내","보관한 이미지 없음","empty"],
    ["안내","맞는 이미지 없음","nomatch"],
    ["안내","저장소 연결 전 · 꺼내 쓰기만","disconnected"],
    ["안내","읽기 전용","readonly"],
    ["안내","HTML 소스 보기","source"],
  ]})
  // 클레임과 메모를 합친 알림 시안(2026-12-31). 실제 화면에 적용하면 실제 부품으로 바꾸고, 쓰지 않기로 하면 지운다.
  await buildGallery({root,css,globalCss,screen:{
    name:"alerts-levels",title:"알림 위계 시안",about:"클레임과 메모를 네 단계로 나눈 기준입니다. 위에서 아래로 갈수록 덜 급하고, 표시도 옅어집니다.",
    width:1216,height:1200,components:["WorkCount","MemoImportant","Recheck"],bindings:["memo-log"],
  },states:[["위계","네 단계와 표시 방법","levels"]]})
  await buildGallery({root,css,globalCss,screen:{
    name:"alerts",title:"알림 패널 시안",about:"클레임과 메모 탭마다 위쪽에 고정 영역이 있습니다. 출고 전 취소만 붉게 보입니다. 탭과 칩, 고정한 줄의 버튼을 눌러 보세요. 아직 실제 화면에는 적용하지 않았습니다.",
    width:432,height:712,components:["WorkCount","MemoSheet","PanelHeader","MemoImportant","ClaimStop","ClaimMenu"],bindings:["memo-log"],
  },states:[
    ["패널","클레임 · 출고 전 취소 있음","claim"],
    ["패널","클레임 · 고정만","claim-calm"],
    ["패널","메모 · 고정과 최근","memo"],
    ["패널","메모 · 전화상담만","memo-phone"],
    ["패널","처리할 클레임 없음","empty"],
    ["패널","클레임 조회 실패","claim-failed"],
    ["패널","메모 서버 연결 실패","memo-offline"],
    ["떠오르는 알림","1단계 · 출고 전 취소, 확인할 때까지 남음","stop-notice"],
    ["떠오르는 알림","2단계 · 새 태그와 공지, 말풍선 한 번","memo-callout"],
    ["떠오르는 알림","3단계 · 새 클레임, 8초 뒤 사라짐","claim-notice"],
    ["버튼","즉각 처리할 것 있음 · 빨강","button"],
    ["버튼","고정만 · 검정","button-calm"],
    ["버튼","즉각 처리할 것이 새로 들어옴","button-new"],
    ["버튼","확인할 것 없음","button-none"],
    ["버튼","메모 서버 연결 문제","button-problem"],
  ]})
  await buildGallery({root,css,globalCss,screen:{
    name:"alerts-news",title:"새 소식 점 시안",about:"점은 새 소식이 있을 때만 보입니다. 알림 버튼을 눌러 열고 닫아 보세요. ‘새 소식 받기’를 누르면 처음 상태로 돌아갑니다.",
    width:432,height:760,components:["WorkCount","MemoSheet","PanelHeader"],bindings:["memo-log"],
  },states:[["새 소식","닫혀 있는 동안 새 소식이 옴","news-closed"],["새 소식","패널을 엶 · 메모 탭에도 새 소식","news-open"]]})
  await buildGallery({root,css,globalCss,screen:{
    name:"status-marks",title:"상태 배지 시안",about:"같은 주문을 지금의 점, 길이대로인 배지, 폭을 맞춘 배지로 비교합니다. 줄을 누르면 고른 줄 위에서 어떻게 보이는지 볼 수 있습니다. 아직 실제 화면에는 적용하지 않았습니다.",
    width:1464,height:620,components:["StatusBadge","DataTable","CorpChip","MemoImportant","shell/StatusRow"],bindings:[],
  },states:[["비교","여러 상태가 섞인 표","mixed"],["비교","처리할 주문만 조회한 표 · 대부분 노랑","waiting"]]})
  await buildGallery({root,css,globalCss,screen:{
    name:"alerts-bar",title:"알림 버튼 시안 · 업무 탭 줄",about:"같은 폭에서 업무 탭이 얼마나 더 보이는지 비교합니다.",
    width:1216,height:200,components:["WorkCount","ClaimMenu","MemoTabButton"],bindings:["memo-log"],
  },states:[["비교","지금과 시안","compare"]]})
  await buildGallery({root,css,globalCss,screen:{
    name:"settings",title:"시스템 관리",about:"권한과 전화기, 이미지 저장소는 모두 예시입니다. 입력한 값은 어디로도 전송하지 않습니다.",
    width:684,height:760,components:["SystemSettings","PhoneSettings","ImageStoreSettings","Deployments","UpdateDialog"],
    bindings:["erp-shell","team-memos"],
  },states:[
    ["권한","권한 확인 중","loading"],
    ["권한","연결 실패","failed"],
    ["권한","직원과 권한만 관리","roles"],
    ["관리","서버 상태","status"],
    ["관리","이전 정보 · 갱신 실패","stale"],
    ["관리","직원 표시 이름 변경","name"],
    ["관리","배포와 기기 상태","deployment"],
    ["전화 연동","전화기와 담당 직원","phones"],
    ["전화 연동","조회 실패","phones-failed"],
    ["전화 연동","설정 편집","phone-edit"],
    ["전화 연동","탭을 옮겼다가 돌아옴","phone-return"],
    ["전화 연동","로그인 정보 누락","phone-invalid"],
    ["전화 연동","저장 중 · 닫기와 이동 잠금","phone-busy"],
    ["전화 연동","저장 실패","phone-error"],
    ["전화 연동","저장 여부 미확인","phone-unsure"],
    ["전화 연동","저장 완료","phone-saved"],
    ["전화 연동","작성 중 닫기","phone-leave"],
    ["인증 정보","로그인 정보 입력 후 탭 이동","phone-secret"],
    ["인증 정보","이미지 키 입력 후 탭 이동","image-secret"],
    ["인증 정보","버킷 이름을 바꾸고 닫기","image-leave"],
    ["인증 정보","저장소 변경 여부 미확인","image-unsure"],
    ["버전","업데이트 안내","update"],
  ]})
  await buildGallery({root,css,globalCss,imageStore:true,states:[
    ["설정","연결 전","default"],
    ["설정","연결됨 · 키 교체","connected"],
    ["설정","캐시 제거까지 연결됨","purge"],
    ["진행","연결 확인 중","checking"],
    ["결과","저장 완료","saved"],
    ["오류","키 거부","denied"],
    ["오류","저장 여부 미확인","unknown"],
    ["오류","CORS 정책 없음 · 기존 설정 유지","cors"],
    ["오류","캐시 제거 권한 없음","purge-denied"],
    ["오류","구버전 메모 서버","old"],
  ]})
  await buildGallery({root,css,globalCss,priceAdjust:true,states:[
    ["고르기","처음 상태 · 아직 고르지 않음","default"],
    ["고르기","창에서 상품을 고름","picked"],
    ["고르기","검색어 변경 · 이전 결과 선택 차단","search-wait"],
    ["고르기","상품 검색","search"],
    ["고르기","다른 검색에서 고른 상품도 저장","outside"],
    ["고르기","0원 제외 후 목록 밖 저장 수량","outside-zero"],
    ["고르기","분류 전체 고르기","category"],
    ["고르기","고른 상품만 보기","chosen"],
    ["고르기","표에서 고른 채로 열기","preset"],
    ["고르기","고른 상품 없음","none"],
    ["고르기","옥션·지마켓에 없는 상품","noshop"],
    ["입력","인상 · 옥션 올림, 지마켓 내림","raise"],
    ["입력","인하","lower"],
    ["입력","날짜에 자동 원복 · 날짜 고르기","date"],
    ["입력","원복일을 정함","dated"],
    ["입력","쇼핑몰이 많음 · 목록만 스크롤","shops"],
    ["고르기","이미 조정 중인 상품","held"],
    ["확인","50% 이상 바뀌는 상품","warning"],
    ["확인","끝수 처리로 0원 · 확인과 저장에서 제외","zero"],
    ["확인","0원으로 전부 제외","allzero"],
    ["확인","변동 없는 가격 제외","unchanged"],
    ["확인","할인율 입력 오류","invalid"],
    ["안내","불러오는 중","loading"],
    ["안내","검색 결과 없음","empty"],
    ["안내","상품 조회 실패","failed"],
    ["안내","다른 조정에 포함된 상품 확인 실패","heldfailed"],
    ["입력","할인율을 적고 닫기","leave"],
    ["저장","저장하는 중","saving"],
    ["저장","멈추는 중","stopping"],
    ["저장","모두 저장 확인","saved"],
    ["저장","일부만 저장됨","partial"],
    ["진행 중","원복 예약과 직접 원복","runs"],
    ["진행 중","지금 원복 확인","ask"],
    ["진행 중","원복하는 중","restoring"],
    ["진행 중","원복 완료 · 상품전송 필요","transfer"],
    ["진행 중","원복 못 한 상품 있음","runerror"],
    ["진행 중","저장 중에 끊김","stuck"],
    ["진행 중","조정한 뒤 가격이 바뀐 상품","moved"],
    ["진행 중","진행 중인 조정 없음","noruns"],
    ["기록","지난 기록","history"],
    ["기록","기록을 불러오지 못함","runsfailed"],
    ["기록","이전 목록 · 0건 뒤 갱신 실패","runsstaleempty"],
    ["기록","이전 목록 · 갱신 실패","runsstale"],
    ["기록","현재 가격 확인 실패 · 다시 불러오기","pricefailed"],
    ["기록","자동 원복 알림","notice"],
    ["기록","자동 원복 알림 · 되돌리지 않은 상품 있음","noticeleft"],
    ["기록","메모 서버 이전 버전 · 기록 없이 저장","noserver"],
  ]})
  await buildGallery({root,css,globalCss,addressSearch:true,states:[
    ["입력","검색 전","default"],
    ["검색","검색 중","loading"],
    ["검색","검색 결과","few"],
    ["검색","결과가 많음","many"],
    ["검색","다음 페이지 조회 중","moving"],
    ["검색","주소를 고쳐 쓴 뒤 · 이전 결과 제거","changed"],
    ["검색","검색어 지우기 · 처음 상태 복귀","cleared"],
    ["검색","다른 주소를 쓰는 중 뒤늦게 도착한 응답","late"],
    ["검색","검색 결과 없음","empty"],
    ["오류","주소 조회 실패","failed"],
  ]})
  await buildGallery({root,css,globalCss,address:true,states:[
    ["입력","기본","default"],
    ["입력","우편번호 없음","nozip"],
    ["입력","합포장 적용 범위","bundle"],
    ["입력","변경 후 취소","leave"],
    ["검색","주소 검색 창","open"],
    ["검색","검색한 주소 선택","picked"],
    ["검색","선택하지 않고 닫음","closed"],
    ["오류","주소 미입력","empty"],
    ["오류","글자 수 초과","long"],
  ]})
  await buildGallery({root,css,globalCss,menu:true,states:[
    ["이전","주문 메뉴","before-order"],
    ["이전","재고 메뉴","before-stock"],
    ["지금","메뉴 닫힘 · 레일","closed"],
    ["지금","주문","order"],
    ["지금","상품","product"],
    ["지금","재고","stock"],
    ["지금","정산·통계","calculate"],
    ["지금","작업과 기록","work"],
    ["지금","설정 · 관리자","settings"],
    ["권한","일부 화면만 쓰는 계정","limited"],
    ["권한","대응표에 없는 새 화면","added"],
    ["화면 찾기","열기","search"],
    ["화면 찾기","검색 결과","search-word"],
    ["화면 찾기","묶음 이름으로 찾기","search-group"],
    ["화면 찾기","결과 없음","search-none"],
  ]})
  await buildGallery({root,css,globalCss,icons:true,states:[
    ["아이콘","모든 아이콘 · 16px","all"],
    ["모양","크기","sizes"],
    ["모양","평소와 채운 상태","filled"],
    ["모양","불러오는 중","loading"],
  ]})
  await buildGallery({root,css,globalCss,panels:true,states:[
    ["정보를 보며 처리","규칙 적용 전 · 비교용","before"],
    ["정보를 보며 처리","규칙 적용 후 · 직접 조작해 보기","after"],
    ["정보를 보며 처리","저장 실패 · 이유는 버튼 바로 위","failed"],
    ["조건을 정하고 고르기","왼쪽 조건 + 오른쪽 표","table"],
    ["나누지 않는 창","입력이 하나뿐인 작은 창","small"],
    ["탭과 고르기","규칙 적용 전 · 모두 같은 모양","choices-before"],
    ["탭과 고르기","규칙 적용 후 · 직접 조작해 보기","choices"],
    ["안내 메시지","이전 · 화면마다 다른 모양","messages-before"],
    ["안내 메시지","지금 · 상황마다 한 모양","messages"],
    ["창과 배지","이전 · 버튼 줄 여섯 가지","dialogs-before"],
    ["창과 배지","지금 · 버튼 줄 두 가지","dialogs"],
  ]})
  await buildGallery({root,css,globalCss,recheck:true,states:[
    ["전체 흐름","목록에서 골라 완료까지 직접 해 보기","flow"],
    ["처리 창","처음 · 쇼핑몰 확인 전","open"],
    ["처리 창","판매자센터 계정을 찾지 못함","no-seller"],
    ["처리 창","쇼핑몰 상태 고르기","pick"],
    ["처리 창","상태를 고름","picked"],
    ["처리 창","긴 상품명과 옵션","long"],
    ["처리 창","출고 전 · 주문자와 수령자가 같음","not-shipped"],
    ["처리 창","주문 정보 일부가 비어 있음","few-facts"],
    ["처리 창","배송 없는 주문 · 고를 수 있는 상태만","no-ship"],
    ["처리 창","변경 확인","confirm"],
    ["처리 창","변경 확인 · 재고와 동기화에 영향","effect"],
    ["처리 창","나중에","later"],
    ["다시 돌아온 주문","이전 변경 기록 안내","returned"],
    ["다시 돌아온 주문","같은 상태를 또 고름 · 반복 건","repeat"],
    ["결과","플토에 반영하는 중","applying"],
    ["결과","바뀐 상태 확인","done"],
    ["결과","바뀐 것을 확인하지 못함","failed"],
    ["결과","사유를 저장하지 못함 · 사유를 고르고 눌러 보기","save-failed"],
    ["클레임 버튼","주문재확인 따로 세기","menu-button"],
    ["클레임 버튼","목록 · 미룬 사유와 다시 돌아온 주문","menu-list"],
  ]})
  await buildGallery({root,css,globalCss,claims:true,states:[
    ["메모 버튼","확인할 메모 없음 · 일반 메모는 세지 않음","memo-none"],
    ["메모 버튼","확인할 메모","memo-some"],
    ["메모 버튼","새 공지나 진행 중 메모","memo-new"],
    ["메모 버튼","나를 태그함","memo-tag"],
    ["메모 버튼","태그 여러 건","memo-tags"],
    ["메모 버튼","100건 이상","memo-many"],
    ["메모 버튼","서버 연결 문제","memo-offline"],
    ["클레임 버튼","클레임 없음","none"],
    ["클레임 버튼","처리할 클레임 있음","some"],
    ["클레임 버튼","새 클레임","new"],
    ["클레임 버튼","급한 클레임","urgent"],
    ["클레임 버튼","100건 이상","many"],
    ["클레임 버튼","조회 실패","failed-button"],
    ["목록","처리할 클레임","list"],
    ["목록","급한 건·새 건·주문재확인","list-all"],
    ["목록","많음","list-many"],
    ["목록","없음","empty"],
    ["목록","주문재확인만 있음","empty-recheck"],
    ["목록","처음 확인 중","loading"],
    ["목록","조회 실패 · 이전 목록","failed"],
    ["목록","조회 실패 · 목록 없음","failed-first"],
    ["목록","알림 끔","off"],
    ["알림","새 클레임 1건","one"],
    ["알림","여러 건을 묶음","group"],
    ["알림","출고 전 취소요청 · 확인할 때까지 남음","cancel"],
    ["알림","출고 전 취소요청 여러 건","cancels"],
    ["알림","긴 상품명","long"],
    ["알림","8초 뒤 사라짐","timed"],
    ["알림","전화 · 버튼 두 개","phone"],
    ["알림","두 알림이 쌓임","stack"],
    ["알림","화면 열기 실패","warning"],
    ["주문 표시","주문 표 상태 칸","badge"],
    ["주문 표시","주문 상세 · 취소된 주문","alert-self"],
    ["주문 표시","주문 상세 · 같은 묶음","alert-mate"],
  ]})
  for(const memo of [false,true]) await buildGallery({root,css,globalCss,memo,states:memo?memoStates:states})
  await buildGallery({root,css,globalCss,tabs:true,states:[
    ["안내","현재 탭 다시 선택","current"],
    ["안내","설정 저장 제한","session"],
    ["오류","목록 열기 실패","failed"],
  ]})
  await buildGallery({root,css,globalCss,shipments:true,states:[
    ["파일","주문 파일 넣기","order"],
    ["파일","택배사 결과 넣기","drop"],
    ["파일","로젠 차수 선택","rounds"],
    ["검토","모두 연결됨","linked"],
    ["검토","주소·수량 불일치와 출력 미확정","review"],
    ["검토","주문 찾기 · 후보와 다른 정보","candidates"],
    ["검토","탭 이동 뒤 펼친 줄과 검색어","search-return"],
    ["검토","결과가 없을 때 현재 탭 검색어 지우기","search-empty"],
    ["검토","탭 이동 뒤 고른 합포장 묶음","pack-return"],
    ["검토","수량이 달라 자동 접수 멈춤","mismatch"],
    ["검토","송장 한 장에 묶음 두 개","pack"],
    ["검토","로젠 분할 포장","split"],
    ["문제","택배사가 다른 행","bad-row"],
    ["문제","같은 묶음의 다른 배송지","address"],
    ["문제","중복 운송장번호","same-number"],
    ["문제","플토가 거절할 묶음","blocked"],
    ["문제","주문 상태 조회 실패","lookup"],
    ["결과","접수 응답 대기","waiting"],
    ["결과","접수 여부 미확인","unknown"],
    ["결과","접수 완료","done"],
  ]})
  await buildGallery({root,css,globalCss,shopTemplate:true,states:[
    ["고르기","처음 상태 · 모두 미지정","start"],
    ["고르기","템플릿 목록 · 상품에 맞는 것 먼저","picker"],
    ["고르기","다른 쇼핑몰에 고른 배송과 같은 것 먼저","picker-order"],
    ["고르기","종류가 다른 상품 · 추천 없음","picker-other"],
    ["고르기","맞는 템플릿 없음","picker-none"],
    ["고르기","한 곳을 고름 · 같은 이름 넣기","one"],
    ["고르기","다른 상품에서 가져오기","reference"],
    ["고르기","가져온 뒤","filled"],
    ["지금 템플릿","이미 지정한 템플릿을 바꿈","replace"],
    ["지금 템플릿","상품마다 템플릿이 다름","mixed"],
    ["지금 템플릿","고른 것이 지금과 같음","same"],
    ["지금 템플릿","쇼핑몰이 많음 · 템플릿 없는 계정","many"],
    ["저장","저장 중","saving"],
    ["저장","저장 실패","save-failed"],
    ["저장","저장 여부 미확인","save-unsure"],
    ["저장","일부만 확인","save-partial"],
    ["저장","저장하지 않고 닫기","leave"],
    ["불러오기","불러오는 중","loading"],
    ["불러오기","불러오지 못함","failed"],
    ["불러오기","가져올 상품 조회 실패","reference-failed"],
    ["불러오기","선택한 쇼핑몰 상품 없음","empty"],
  ]})
  checkSamples(built)
  checkScreens(root,content,shown)
  buildIndex(root,built)
}

/** 조사하고 개선한 화면과 모든 미리보기를 한곳에서 여는 previews/index.html */
function buildIndex(root,built) {
  for(const [,file,id] of survey.flatMap(s=>s.views)) if(!built.find(g=>g.file===file)?.ids.includes(id)) throw Error("없는 미리보기 상태: "+file+" "+id)
  for(const s of survey) if(s.status.includes("개선")&&(!/^\d\d-\d\d \d\d:\d\d$/.test(s.at)||(s.views.length&&!s.check?.trim()))) throw Error("개선한 시각(at)과 확인할 점(check)을 적으세요. "+s.title)
  const data=JSON.stringify({survey,galleries:built.map(({ids,...g})=>g)}).replaceAll("<","\\u003c")
  const file=join(root,"previews","index.html")
  writeFileSync(file,readFileSync(join(root,"previews","index.template.html"),"utf8").replace("/*INDEX_DATA*/",()=>data))
  console.log(file+" · 화면 "+survey.length+"개 · 미리보기 "+built.length+"개 · 상태 "+built.reduce((n,g)=>n+g.count,0)+"개")
}

async function renderGallery({root,css,globalCss,screen,memo=false,tabs=false,shipments=false,address=false,addressSearch=false,orderStatus=false,statusColors=false,confirmations=false,category=false,selection=false,categoryTemplate=false,dispatch=false,detailImage=false,imageStore=false,imageLibrary=false,productForm=false,productAdd=false,productTools=false,imageDrawer=false,menu=false,priceAdjust=false,claims=false,icons=false,recheck=false,panels=false,shopTemplate=false,states},built,shown) {
  const path=file=>join(root,"previews",file)
  const file=screen?screen.name+".html":shopTemplate?"shop-template.html":panels?"panel-rules.html":recheck?"recheck.html":icons?"icons.html":claims?"claims.html":priceAdjust?"price-adjust.html":menu?"menu.html":imageDrawer?"image-drawer.html":productTools?"product-tools.html":productAdd?"product-add.html":productForm?"product-form.html":imageLibrary?"image-library.html":imageStore?"image-store.html":detailImage?"detail-images.html":dispatch?"dispatch.html":categoryTemplate?"category-template.html":selection?"selection.html":category?"categories.html":statusColors?"status-colors.html":confirmations?"confirmations.html":orderStatus?"order-status.html":addressSearch?"address-search.html":address?"address.html":shipments?"shipments.html":tabs?"tabs.html":memo?"memos.html":"states.html"
  const app=await esbuild.build({
    entryPoints:[path(screen?screen.name+"-frame.jsx":shopTemplate?"shop-template-frame.jsx":panels?"panel-frame.jsx":recheck?"recheck-frame.jsx":icons?"icon-frame.jsx":claims?"claim-frame.jsx":priceAdjust?"price-adjust-frame.jsx":menu?"menu-frame.jsx":imageDrawer?"image-drawer-frame.jsx":productTools?"product-tools-frame.jsx":productAdd?"product-add-frame.jsx":productForm?"product-form-frame.jsx":imageLibrary?"image-library-frame.jsx":imageStore?"image-store-frame.jsx":detailImage?"detail-image-frame.jsx":dispatch?"dispatch-frame.jsx":categoryTemplate?"category-template-frame.jsx":selection?"selection-frame.jsx":category?"category-frame.jsx":statusColors?"status-color-frame.jsx":confirmations?"confirmation-frame.jsx":orderStatus?"order-status-frame.jsx":addressSearch?"address-search-frame.jsx":address?"address-frame.jsx":shipments?"shipment-frame.jsx":tabs?"tab-frame.jsx":memo?"memo-frame.jsx":"frame.jsx")],tsconfig:join(root,"tsconfig.json"),bundle:true,
    format:"iife",target:"chrome116",jsx:"automatic",write:false,metafile:true,
    minify:true,charset:"utf8",legalComments:"inline",define:{"process.env.NODE_ENV":'"production"'},
    loader:screen?.shell?{".svg":"dataurl"}:{},
    plugins:[themePlugin,...(dispatch||screen?.tables?[tablePreview(root,dispatch,screen?.shell)]:screen?[{name:"demo-"+screen.name,setup(b){
      // 화면과 공용 부품은 그대로 묶는다. 허용한 외부 연결만 미리보기 응답으로 바꾼다.
      b.onResolve({filter:/^@\/bridge\//},a=>screen.bindings.includes(a.path.slice("@/bridge/".length))?{path:path(screen.name+"-fixture.js")}:undefined)
    }}]:productForm?[{name:"demo-product",setup(b){
      b.onResolve({filter:/^@\/bridge\/(erp-shell|erp-search|team-memos|detail-images|detail-target|order-edit|template|consultation)$|^\.\/(erp-shell|template|erp-grid)$/},a=>productTools&&a.path.endsWith("/template")?undefined:{path:path("product-form-fixture.js")})
    }}]:shipments?[{name:"demo-shipments",setup(b){
      b.onResolve({filter:/^@\/bridge\/(erp-shell|quick-actions|shipment|split-shipment)$/},()=>({path:path("shipment-fixture.js")}))
    }}]:memo?[{name:"demo-data",setup(b){
      b.onResolve({filter:/^@\/bridge\/(erp-shell|erp-grid|memo-nav|team-memos|hold-memo|consultation|memo-log)$/},()=>({path:path("memo-bindings.js")}))
      b.onResolve({filter:/^\.\/(erp-shell|erp-grid|team-memos|template|useDeployment|SystemSettings)$/},()=>({path:path("memo-fixture.js")}))
    }}]:selection?[{name:"demo-row-menu",setup(b){
      // 우클릭 메뉴는 화면의 작업을 읽지 않고 예시 항목만 넘긴다.
      b.onResolve({filter:/^@\/bridge\/erp-search$/},()=>({path:path("row-menu-fixture.js")}))
    }}]:recheck?[{name:"demo-recheck",setup(b){
      b.onResolve({filter:/^@\/bridge\/(erp-shell|memo-nav|price-io|recheck|seller-center|shipment-orders)$/},()=>({path:path("recheck-fixture.js")}))
    }}]:[])],
    alias:screen?{}:confirmations?{"@/bridge/dispatch":path("review-fixture.js")}:memo?{}:{"@/bridge/team-memos":path("sms-fixture.js"),"@/bridge/consultation":path("sms-fixture.js")}
  })
  const inputs=Object.keys(Object.values(app.metafile.outputs)[0].inputs).map(p=>p.replaceAll("\\","/"))
  const rendered=emitted(root,app.metafile)
  for(const name of rendered)shown.add(name)
  if(dispatch || screen?.tables) for(const name of ["Workspace","OrderTable","TableToolbar","DetailPanel"]) {
    if(!rendered.has("src/ui/"+name+".tsx")) throw Error(file+"에 실제 "+name+" 화면이 없습니다.")
  }
  if(screen) for(const name of screen.components) {
    if(!rendered.has("src/ui/"+name+".tsx")) throw Error(file+"에 실제 "+name+" 화면이 없습니다.")
  }
  const component=screen?"ui/"+screen.components[0]+".tsx":shopTemplate?"ui/ShopTemplateDialog.tsx":panels?"components/ui/alert.tsx":recheck?"ui/Recheck.tsx":icons?"components/icons.tsx":claims?"ui/ClaimMenu.tsx":priceAdjust?"ui/PriceAdjustDialog.tsx":menu?"ui/shell/MenuDrawer.tsx":imageDrawer?"ui/ImageDrawer.tsx":productTools?"ui/MasterSaveDialog.tsx":productForm?"content/product-dialog.tsx":imageLibrary?"ui/ImageLibrary.tsx":imageStore?"ui/ImageStoreSettings.tsx":detailImage?"ui/DetailImageBar.tsx":dispatch?"ui/DispatchTabs.tsx":categoryTemplate?"ui/CategoryTemplateDialog.tsx":selection?"ui/DataTable.tsx":category?"ui/CategoryPanel.tsx":statusColors?"ui/shell/StatusRow.tsx":confirmations?"ui/EditBar.tsx":orderStatus?"ui/OrderStatusDialogs.tsx":addressSearch?"ui/AddressSearch.tsx":address?"ui/CellEditor.tsx":shipments?"ui/ShipmentReview.tsx":tabs?"ui/shell/TabNotice.tsx":memo?"ui/TeamMemos.tsx":"ui/ContactActions.tsx"
  if(!rendered.has("src/"+component) || inputs.some(p=>p.includes("src/bridge/") && !((dispatch||screen?.tables) && tableModule(p)) && !(selection && p.endsWith("/row-actions.ts")) && !(confirmations && /\/(order-edit|order-review|order-save|product-fields|product-review)\.ts$/.test(p)) && !/\/(order|sale|service)-status\.ts$/.test(p) && !(address && p.endsWith("/grid-edit.ts")) && !((address || priceAdjust) && p.endsWith("/order-edit.ts")) && !(priceAdjust && p.endsWith("/product-fields.ts")) && !(productForm && /\/(product-form|product-tools|master-save|keep-sku|option-limits|sku-search|sku-check|product-add|product-reference|product-content|memo-log|memo-flags|grid-memo|grid-activity|editor-body|image-library|detail-template)\.ts$/.test(p)) && !(productTools && p.endsWith("/template.ts")) && !(memo && /\/(memo-log|memo-flags|mentions|order-status|consultation)\.ts$/.test(p))))
    throw Error("실제 UI와 가상 데이터 연결을 확인하세요. "+inputs.filter(p=>p.includes("src/bridge/")).join(", "))
  const frame=app.outputFiles[0].text
  if(new Set(states.map(s=>s[2])).size!==states.length) throw Error("중복된 미리보기 상태")
  const data=JSON.stringify({states,css,globalCss,frame,screenHeight:screen?.height,memo,tabs,shipments,address:address||addressSearch,confirmations,orderStatus,statusColors,category,selection,categoryTemplate,dispatch,imageLibrary,productForm,productAdd,imageDrawer,menu,priceAdjust,claims,icons,recheck,panels}).replaceAll("<","\\u003c")
  let html=readFileSync(path("gallery.template.html"),"utf8").replace("/*PREVIEW_DATA*/",()=>data)
  if(screen) html=html.replace("문자 작성 · PLTO",screen.title+" · PLTO").replace("문자 작성과 전송 결과",screen.title)
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.",screen.about)
    .replace("문자 작성 상태",screen.title+" 상태").replace("min(348px","min("+screen.width+"px")
    .replace("max-width:320px;margin:12px auto","max-width:none;margin:0")
  if(confirmations) html=html.replace("문자 작성 · PLTO","변경 확인 · PLTO").replace("문자 작성과 전송 결과","저장과 변경 확인")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","카드 위에 현재 포커스가 있는 버튼을 표시합니다. 저장과 삭제는 예시 데이터에만 적용됩니다.")
    .replace("문자 작성 상태","변경 확인 상태").replace("min(348px","min(672px")
  if(memo) html=html.replace("문자 작성 · PLTO","메모 · PLTO").replace("문자 작성과 전송 결과","메모 패널")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","가상 데이터로 직접 조작할 수 있습니다. 카드의 초기화를 누르면 처음 상태로 돌아갑니다.")
    .replace("문자 작성 상태","메모 상태").replace("min(348px","min(416px")
  if(tabs) html=html.replace("문자 작성 · PLTO","업무 탭 · PLTO").replace("문자 작성과 전송 결과","업무 탭 안내")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","비교할 수 있도록 안내 문구를 계속 표시합니다. 실제 플토 화면으로 이동하지 않습니다.")
    .replace("문자 작성 상태","업무 탭 안내 상태").replace("min(348px","min(448px")
  if(shipments) html=html.replace("문자 작성 · PLTO","송장 등록 · PLTO").replace("문자 작성과 전송 결과","송장 등록 화면")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","파일 넣기부터 접수 결과까지의 상태입니다. 예시 주문으로 동작하며 실제 접수나 다운로드는 진행하지 않습니다.")
    .replace("문자 작성 상태","송장 등록 상태").replace("min(348px","min(960px").replace("max-width:320px","max-width:960px")
  if(orderStatus) html=html.replace("문자 작성 · PLTO","주문 상태 변경 · PLTO").replace("문자 작성과 전송 결과","보류와 출고지시")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","예시 주문으로 동작합니다. 실제 주문 상태는 바뀌지 않습니다.")
    .replace("문자 작성 상태","주문 상태 변경 창").replace("min(348px","min(512px")
  if(statusColors) html=html.replace("문자 작성 · PLTO","상태 색 · PLTO").replace("문자 작성과 전송 결과","주문과 상품의 상태 색")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","위는 머리말 상태 줄, 아래는 표에 보이는 점과 뜻입니다. 건수는 예시입니다.")
    .replace("문자 작성 상태","상태 색").replace("min(348px","min(640px").replace("max-width:320px","max-width:960px")
  if(dispatch) html=html.replace("문자 작성 · PLTO","통합 출고 관리 · PLTO").replace("문자 작성과 전송 결과","통합 출고 관리 화면")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","실제 출고 표에서 주문을 선택하고 탭을 오가며 처리 대상과 상세 패널을 확인하세요. 모두 예시 주문입니다.")
    .replace("문자 작성 상태","통합 출고 관리 상태").replace("min(348px","min(1324px").replace("max-width:320px","max-width:1504px")
  if(selection) html=html.replace("문자 작성 · PLTO","선택 표시 · PLTO").replace("문자 작성과 전송 결과","선택 표시와 호버")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","선택은 검정과 회색 면으로, 지금 조작하는 곳은 선으로 보입니다. 선택된 줄과 그 안의 버튼에 마우스를 올려 색을 비교해 보세요. 내용은 모두 예시입니다.")
    .replace("문자 작성 상태","선택 표시 상태").replace("min(348px","min(640px").replace("max-width:320px","max-width:720px")
  if(category) html=html.replace("문자 작성 · PLTO","상품 분류 · PLTO").replace("문자 작성과 전송 결과","상품 분류 폴더")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","폴더 선택, 찾기, 접기, 폭 조절을 해 볼 수 있습니다. 분류 이름과 건수, 상품은 모두 예시이고 표는 자리를 보기 위한 간단한 표입니다.")
    .replace("문자 작성 상태","상품 분류 상태").replace("min(348px","min(960px").replace("max-width:320px","max-width:1504px")
  if(imageDrawer) html=html.replace("문자 작성 · PLTO","상세설명 이미지 드로어 · PLTO").replace("문자 작성과 전송 결과","상세설명 이미지 드로어")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","상품 수정 창의 상세설명에서 이미지를 넣고, 순서를 바꾸고, 빼 볼 수 있습니다. 이미지와 상품은 모두 예시이고 고른 파일은 어디로도 보내지 않습니다. 편집기는 플토의 것이라 간단한 편집 영역으로 대신합니다.")
    .replace("문자 작성 상태","상세설명 이미지 드로어 상태").replace("min(348px","min(1080px").replace("max-width:320px;margin:12px auto","max-width:1440px;margin:0 auto")
  else if(productTools) html=html.replace("문자 작성 · PLTO","상품 저장과 일괄 수정 · PLTO").replace("문자 작성과 전송 결과","쇼핑몰 표시, 마스터상품 저장, 일괄 수정, SKU상품 매칭")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","항목과 쇼핑몰을 골라 볼 수 있습니다. 상품과 쇼핑몰은 모두 예시이고, 일괄 수정과 SKU상품 매칭은 플토 양식을 줄여 만든 것이라 실제 항목은 더 많습니다. 저장은 어디로도 보내지 않습니다.")
    .replace("문자 작성 상태","상품 작업 창 상태").replace("min(348px","min(840px").replace("max-width:320px;margin:12px auto","max-width:1200px;margin:0 auto")
  else if(productAdd) html=html.replace("문자 작성 · PLTO","상품 등록 · PLTO").replace("문자 작성과 전송 결과","상품 등록과 추가 화면")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","쇼핑몰 상품 등록, SKU상품 등록과 상세, 쇼핑몰 상품 추가 창입니다. 상품은 모두 예시이고, 양식은 플토 양식을 줄여 만든 것이라 실제 항목은 더 많습니다. 등록은 어디로도 보내지 않습니다.")
    .replace("문자 작성 상태","상품 등록 상태").replace("min(348px","min(1080px").replace("max-width:320px;margin:12px auto","max-width:1440px;margin:0 auto")
  else if(productForm) html=html.replace("문자 작성 · PLTO","상품 수정 창 · PLTO").replace("문자 작성과 전송 결과","쇼핑몰·마스터 상품 수정 창")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","왼쪽 구역 목록으로 옮겨 다니고 값을 고쳐 볼 수 있습니다. 상품은 모두 예시이고, 양식은 플토 양식을 줄여 만든 것이라 실제 항목은 더 많습니다. 저장은 어디로도 보내지 않습니다.")
    .replace("문자 작성 상태","상품 수정 창 상태").replace("min(348px","min(1080px").replace("max-width:320px;margin:12px auto","max-width:1440px;margin:0 auto")
  if(categoryTemplate) html=html.replace("문자 작성 · PLTO","카테고리 템플릿 설정 · PLTO").replace("문자 작성과 전송 결과","카테고리 템플릿 설정 창")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","템플릿 선택, 검색, 후보 고르기, 펼치기를 해 볼 수 있습니다. 템플릿과 쇼핑몰은 모두 예시이고, 쇼핑몰 상세는 플토가 그리는 양식이라 자리만 보입니다.")
    .replace("문자 작성 상태","카테고리 템플릿 설정 상태").replace("min(348px","min(960px").replace("max-width:320px","max-width:1280px")
  if(imageLibrary) html=html.replace("문자 작성 · PLTO","이미지 보관함 · PLTO").replace("문자 작성과 전송 결과","이미지 보관함")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","이미지를 고르고, 찾고, 정리하고, 새로 올려 볼 수 있습니다. 브랜드와 상품, 이미지는 모두 예시이고 고른 파일은 어디로도 보내지 않습니다.")
    .replace("문자 작성 상태","이미지 보관함 상태").replace("min(348px","min(1080px").replace("max-width:320px;margin:12px auto","max-width:1360px;margin:0 auto")
  if(imageStore) html=html.replace("문자 작성 · PLTO","이미지 저장소 설정 · PLTO").replace("문자 작성과 전송 결과","시스템 관리의 이미지 저장소")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","계정과 버킷, 키는 모두 예시입니다. 입력한 값은 어디로도 보내지 않습니다.")
    .replace("문자 작성 상태","이미지 저장소 설정 상태").replace("min(348px","min(640px").replace("max-width:320px","max-width:600px")
  if(detailImage) html=html.replace("문자 작성 · PLTO","상세설명 이미지 · PLTO").replace("문자 작성과 전송 결과","상세설명 이미지 넣기")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","파일을 골라 진행 과정을 볼 수 있습니다. 고른 이미지는 어디로도 보내지 않습니다. 편집기는 플토가 그리므로 자리만 보입니다.")
    .replace("문자 작성 상태","상세설명 이미지 상태").replace("min(348px","min(640px").replace("max-width:320px","max-width:800px")
  if(priceAdjust) html=html.replace("문자 작성 · PLTO","가격 일괄 조정 · PLTO").replace("문자 작성과 전송 결과","가격 일괄 조정 창")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","예시 상품으로 쇼핑몰, 할인율, 끝수를 바꿔 볼 수 있습니다. 실제 가격은 바뀌지 않습니다.")
    .replace("문자 작성 상태","가격 일괄 조정 상태").replace("min(348px","min(1080px")
  if(icons) html=html.replace("문자 작성 · PLTO","아이콘 · PLTO").replace("문자 작성과 전송 결과","아이콘")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","화면에서 쓰는 Hugeicons 아이콘을 모두 모았습니다. 이름은 components/icons.tsx에서 가져다 쓰는 이름입니다.")
    .replace("문자 작성 상태","아이콘 상태").replace("min(348px","min(640px").replace("max-width:320px","max-width:960px")
  if(panels) html=html.replace("문자 작성 · PLTO","패널과 조작 영역 · PLTO").replace("문자 작성과 전송 결과","작업 창의 패널과 조작 영역")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","규칙을 적용한 예시 화면입니다. 실제 기능이 아니며 직접 눌러 볼 수 있습니다. 번호는 아래 설명과 짝을 이룹니다.")
    .replace("문자 작성 상태","예시 종류").replace("min(348px","min(900px")
  if(shopTemplate) html=html.replace("문자 작성 · PLTO","템플릿 설정 · PLTO").replace("문자 작성과 전송 결과","쇼핑몰별 템플릿 설정 창")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","쇼핑몰마다 템플릿을 고르거나 다른 상품에서 가져와 볼 수 있습니다. 쇼핑몰과 상품은 모두 예시이고 저장은 어디로도 보내지 않습니다.")
    .replace("문자 작성 상태","템플릿 설정 상태").replace("min(348px","min(900px")
  if(recheck) html=html.replace("문자 작성 · PLTO","주문재확인 처리 · PLTO").replace("문자 작성과 전송 결과","주문재확인 처리 흐름")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","첫 카드에서 전체 흐름을 직접 해 볼 수 있습니다. 주문과 직원은 모두 예시이고 실제 주문 상태는 바뀌지 않습니다.")
    .replace("문자 작성 상태","주문재확인 처리 상태").replace("min(348px","min(900px").replace("max-width:320px;margin:12px auto","max-width:none;margin:0")
  if(claims) html=html.replace("문자 작성 · PLTO","클레임과 알림 · PLTO").replace("문자 작성과 전송 결과","클레임 버튼과 오른쪽 아래 알림")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","버튼을 눌러 목록을 열고 알림에 마우스를 올려 볼 수 있습니다. 클레임은 모두 예시이고, 비교할 수 있도록 「8초 뒤 사라짐」을 뺀 알림은 계속 표시합니다.")
    .replace("문자 작성 상태","클레임과 알림 상태").replace("min(348px","min(416px").replace("max-width:320px;margin:12px auto","max-width:none;margin:0")
  if(addressSearch) html=html.replace("문자 작성 · PLTO","주소 검색 · PLTO").replace("문자 작성과 전송 결과","주소 검색 창")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","가상 주소로 검색, 페이지 이동, 선택을 해 볼 수 있습니다. 실제 주소를 조회하지 않습니다.")
    .replace("문자 작성 상태","주소 검색 상태").replace("min(348px","min(480px").replace("max-width:320px","max-width:600px")
  if(address) html=html.replace("문자 작성 · PLTO","주소 수정 · PLTO").replace("문자 작성과 전송 결과","주소 수정과 주소 검색")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","주소 검색은 가상 주소로 동작합니다. 실제 주소를 조회하거나 주문을 바꾸지 않습니다.")
    .replace("문자 작성 상태","주소 수정 상태").replace("min(348px","min(384px")
  if(menu) html=html.replace("문자 작성 · PLTO","사이드바 · PLTO").replace("문자 작성과 전송 결과","사이드바와 화면 찾기")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","레일을 눌러 메뉴를 열고, 화면 찾기는 「화면 찾기」 버튼이나 Ctrl+K로 엽니다. 실제 화면과 같은 컴포넌트이고 건수는 예시입니다.")
    .replace("문자 작성 상태","사이드바 상태").replace("min(348px","min(480px").replace("max-width:320px;margin:12px auto","max-width:none;margin:0")
  // 플토 양식의 ng-* 조건을 그대로 계산하는 미리보기만 허용한다. 틀 안에서만 돌고 외부 연결은 여전히 막힌다.
  if(productAdd||productTools) html=html.replace("script-src 'unsafe-inline'","script-src 'unsafe-inline' 'unsafe-eval'")
  writeFileSync(path(file),html)
  const pick=re=>html.match(re)?.[1]??""
  built.push({file,
    // 창이 실제 폭으로 놓이는 데 필요한 폭. 창 양옆과 카드의 여백 84px을 더한다.
    width:screen?screen.width:dispatch?1324:shopTemplate?924:productTools?1284:productForm||imageDrawer||imageLibrary?1524:0,
    title:pick(/<h1>([^<]*)<\/h1>/),about:pick(/<h1>[^<]*<\/h1>\s*<p>([^<]*)<\/p>/),count:states.length,ids:states.map(s=>s[2])})
  console.log(path(file)+" · "+states.length+"개 상태")
}
