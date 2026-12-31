import {useState} from "react"
import {createTable,mode} from "./tables-data"
import {renderPreview,shadow,steps,type} from "./preview-root"
import {notify} from "@/lib/ask"
import {EditStore} from "@/bridge/order-edit"
import {AskHost} from "@/ui/AskHost"
import {CategoryFrame} from "@/ui/CategoryFrame"
import {Workspace} from "@/ui/Workspace"
import {NoticeProvider} from "@/components/ui/notice"

document.documentElement.dataset.whuiShell="on"
const {ctx,grid,product,search}=createTable(mode)
const store=new EditStore("demo:tables:drafts")
function Example(){
  const [active,setActive]=useState(null)
  return <div className="bg-background px-4 py-2 text-foreground" style={{height:720}}>
    <CategoryFrame enabled={product} search={search} tabs={null}>
      <Workspace grid={grid} editStore={store} framed frameSearch={search} active={active} setActive={setActive}
        onShowOriginal={grid.serviceKind?()=>notify("예시에서는 원래 표로 이동하지 않습니다."):undefined}/>
    </CategoryFrame>
  </div>
}
renderPreview(<NoticeProvider><AskHost/><Example/></NoticeProvider>,744)

const find=selector=>()=>shadow.querySelector(selector)
const cell=(id,key)=>find('[data-cell="'+id+"|"+key+'"]')
const key=value=>el=>el.dispatchEvent(new KeyboardEvent("keydown",{key:value,bubbles:true,cancelable:true}))
const table=find('[role="grid"]')
const field=find("tbody td input:not([type=checkbox])")
const review=[find('button[aria-keyshortcuts="Control+s"]')]
const edit=(id,col,text)=>[[cell(id,col)],[table,key("F2")],[field,el=>type(el,text)],[field,key("Enter")]]
const order=edit(1001,"shop_opt_name","화이트")
const orderSave=[...order,review,["주문 1건 저장"]]
const closeResult=[find('dialog[aria-label="주문 정보 저장 결과"] header [aria-label="닫기"]')]
const second=edit(1002,"shop_opt_name","그레이")
const pages=[...order,["다음 페이지"],...edit(1021,"shop_opt_name","그린"),review]
const bundleReview=[...edit(1002,"to_name","예시 수령자"),...second,review]
const price=edit(11,"sale_price","42000")
const openMemo=id=>[find('[data-cell="'+id+'|__memo"] button')]
const prices=[...price,...edit(12,"cost_price","15000"),...edit(12,"sale_price","0"),...edit(14,"sale_price","54000"),review]
const checkedPrices=[...prices,[find("dialog [role=checkbox]")]]
const select=[find('tbody [role="checkbox"]')]
const context=id=>[cell(id,"__memo"),el=>el.dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true,button:2,clientX:320,clientY:168}))]
const memo=find('textarea[aria-label="새 주문 메모"]')
const save=[...price,review,["상품 1개 저장"]]
const mixed=[...price,...edit(12,"sale_price","41500"),review,["상품 2개 저장"]]
const otherProduct=[...mixed,["저장 결과 확인",()=>{}],...edit(14,"cost_price","18000")]
const shopFilter=[find('button[title="쇼핑몰(계정) 필터"]')]
const findShop=text=>[find('[data-slot="popover-content"] input'),el=>type(el,text)]
const scenarios={
  "order-filter":[shopFilter],
  "order-filter-search":[shopFilter,[find('[data-slot="popover-content"] section [role=checkbox]')],findShop("나래")],
  "order-filter-empty":[shopFilter,findShop("없는 계정")],
  selected:[select],
  "action-menu":[select,[()=>[...shadow.querySelectorAll("button")].find(b=>/^선택한 .* 처리/.test(b.textContent)&&!b.disabled),key("ArrowDown")]],
  "action-context":[select,context(1001)],
  "selection-cleared":[...order,select,["선택 해제"]],
  "order-pages-refresh":[select,[table,()=>{grid.loading=true;grid.schedule()}]],
  detail:[[cell(1001,"to_name")]],
  related:[["상품 정보 P-1"]],
  "order-width":[[find('[role="separator"][aria-label^="상품명 열 폭"]'),el=>{el.focus();key("ArrowRight")(el)}]],
  "order-layout":[["표 설정"]],
  "order-layout-search":[["표 설정"],[find('input[aria-label="열 이름 검색"]'),el=>type(el,"상품")]],
  "order-layout-empty":[["표 설정"],[find('input[aria-label="열 이름 검색"]'),el=>type(el,"없는 열")]],
  "order-edit":order.slice(0,3),
  "order-scroll":[...order.slice(0,3),[table,el=>{el.scrollTop=el.scrollHeight}]],
  "order-invalid":[...order.slice(0,2),[field,el=>type(el,"화이트🙂")]],
  "order-draft":order,
  "order-address":[[cell(1002,"to_name")],["주소 고치기"]],
  "order-single":edit(1001,"to_name","예시 수령자"),
  "order-bundle":edit(1002,"to_name","예시 수령자"),
  "order-bundle-review":bundleReview,
  "order-bundle-before":bundleReview,
  "order-bundle-revert":[...bundleReview,["수령 정보 되돌리기"]],
  "order-bundle-edit":edit(1002,"to_name","예시 수령자").slice(0,3),
  "order-review":[...order,review],
  "order-pages-away":[...order,["다음 페이지"]],
  "order-pages-empty":[...order,["다음 페이지"],review],
  "order-pages-split":[...edit(1002,"to_name","예시 수령자"),[table,()=>{
    // 재조회로 같은 합포장의 두 번째 주문만 다음 페이지로 옮겨졌다.
    const rows=[...grid.rows]
    rows.push(...rows.splice(2,1))
    grid.rows=rows
    grid.schedule()
  }],review],
  "order-pages":pages,
  "order-pages-saved":[...pages,["주문 1건 저장"]],
  "order-saved":orderSave,
  "order-report":[...orderSave,["결과 보기"]],
  "order-recheck":orderSave,
  "order-checked":[...orderSave,[find('dialog[aria-label="주문 정보 저장 결과"] footer button[data-variant="default"]')]],
  "order-unknown":[...orderSave,closeResult],
  "order-partial":[...order,...second,review,["주문 2건 저장"]],
  "order-mixed":[...orderSave,closeResult,...second],
  "order-blocked":[[cell(1005,"shop_opt_name")],[table,key("F2")]],
  "product-memo":[...price,openMemo(11)],
  "product-log":[openMemo(11),["로그"]],
  "product-collapsed":[openMemo(11),[find('button[data-panel-toggle="right"]')]],
  "sku-memo":[openMemo(20)],
  "product-selected":[select],
  "product-menu":[select,context(10)],
  "order-pages-menu":[select,["다음 페이지"],select,context(1021)],
  "product-all":[[find('thead [role="checkbox"]')]],
  "product-edit":price.slice(0,3),
  "product-invalid":[...price.slice(0,2),[field,el=>type(el,"-100")]],
  "product-draft":price,
  "product-other":[...price,[review[0],()=>{ctx.tab=1;grid.schedule()}]],
  "product-review":[...price,review],
  "product-warning":[...edit(11,"sale_price","0"),review],
  "product-prices":prices,
  "product-prices-checked":checkedPrices,
  "product-prices-revert":[...checkedPrices,[find("dialog ol li button")]],
  "product-saving":save,
  "product-saved":save,
  "product-unknown":save,
  "product-mixed":mixed,
  "product-mixed-edit":otherProduct,
  "product-mixed-tab":[...mixed,["저장 결과 확인",()=>{ctx.tab=1;grid.schedule()}]],
  "product-mixed-review":[...otherProduct,review],
  "product-mixed-revert":[...otherProduct,["모두 되돌리기"]],
  "product-mixed-saved":[...otherProduct,review,["상품 2개 저장"]],
  "product-partial":[...price,...edit(12,"sale_price","41500"),review,["상품 2개 저장"]],
  "sku-draft":edit(20,"prod_name","기계식 키보드 K7 화이트"),
  "inquiry-detail":[[cell(1001,"subject")]],
  "inquiry-summary":[[cell(1001,"subject")],["요약"]],
  "inquiry-missing":[[cell(1001,"subject")]],
  "work-detail":[[cell(1001,"job")]],
}
if(mode.startsWith("memo-")){
  const actions=[[cell(1001,"to_name")],[memo,el=>type(el,"출고 전 색상을 확인했습니다.")]]
  if(mode==="memo-pin-failed")actions.push(["진행 중으로 고정해 등록"])
  if(mode!=="memo-draft")actions.push(["메모 등록"])
  void steps(actions)
}else if(scenarios[mode])void steps(scenarios[mode])
