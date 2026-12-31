import {Activity,useEffect,useState,useSyncExternalStore} from "react"
import {renderPreview,scenario,shadow,steps,type} from "./preview-root"
import {createTable} from "./tables-data"
import {currentState,workTabKey} from "./shell-fixture"
import {EditStore} from "@/bridge/order-edit"
import {Shell,ShellOffButton} from "@/ui/shell/Shell"
import {listNoticeCss} from "@/content/overlays"
import {nativeBase} from "./product-form-kit"
import {detailSearchCss} from "@/content/detail-search-css"
import {PageHeader} from "@/ui/shell/PageHeader"
import {AskHost} from "@/ui/AskHost"
import {CategoryFrame} from "@/ui/CategoryFrame"
import {Workspace} from "@/ui/Workspace"
import {NoticeProvider} from "@/components/ui/notice"
import {setPriceFeed} from "@/ui/price-feed"
import {PriceRestorer} from "@/ui/PriceRestorer"
import {notify} from "@/lib/ask"

document.documentElement.dataset.whuiShell="on"
if(scenario!=="no-pins")localStorage.setItem(workTabKey(),JSON.stringify({pins:["main.order_shipment_order_list","main.online_product_list","main.order_customer_inquiry_list"]}))
if(scenario==="seller-star")localStorage.setItem("example:seller",JSON.stringify(["A001|demo2"]))
if(scenario.startsWith("restore"))setPriceFeed({active:1,alert:0,due:["demo"]})
if(scenario.startsWith("update"))document.documentElement.dataset.whuiUpdate="예시"
const source={online_product_list:"products",prod_product_list:"sku",order_customer_inquiry_list:"inquiry",work:"work"}
const views=new Map()
function screen(state){
  if(!views.has(state.name)){
    const table=createTable(source[state.name.slice(5)]??"orders")
    const {grid,search}=table
    search.view.setAttribute("ui-view",state.name)
    if(state.name.endsWith("_unstoring_list"))grid.rows=grid.rows.filter(r=>r.entity.ord_status==="출고대기")
    const rows=grid.rows
    const form={search_key:"name",search_type:"partial",search_word:""}
    const snapshot=search.snapshot
    const category=search.setCategory
    search.snapshot=()=>({...snapshot(),form,total:grid.rows.length,tabs:[],dateTypes:[],actions:[]})
    search.set=patch=>{Object.assign(form,patch);grid.schedule()}
    search.search=()=>{
      const word=form.search_word.trim()
      const picked=search.categories().picked
      grid.rows=rows.filter(r=>{
        if(table.product&&picked!=="all"&&r.entity.category!==picked)return false
        const text=r.entity.prod_name??r.entity.shop_sale_name
        return !word||(form.search_type==="exact"?text===word:text.includes(word))
      })
      grid.seek(1)
    }
    search.setCategory=id=>{category(id);search.search()}
    search.reset=()=>{form.search_word="";search.setCategory(null)}
    search.reload=()=>grid.reloadData()
    search.showSearchTab=()=>notify("상세 검색은 플토에서 이용할 수 있습니다.")
    if((scenario==="detail-help" && table.product) || (scenario==="detail-options" && !views.size)){
      // 조건은 플토 원본 구조로 제공하고 여닫기와 위치는 실제 PageHeader가 맡는다.
      const view=document.createElement("div")
      view.dataset.whuiView="on"
      view.innerHTML='<left-content hidden><div class="tab-pane"><div class="a-search"><h6>조회 기간</h6><div class="search-help-text">※ 전체 검색 시 예시 기간에 해당하는 상품만 조회됩니다.</div></div></div></left-content>'
      if(scenario==="detail-options") {
        view.querySelector(".a-search").innerHTML='<h6>상세검색</h6><span class="select2-container select2-container--open">쇼핑몰</span>'
        const popup=document.createElement("span")
        popup.className="select2-container select2-container--default select2-container--open"
        popup.innerHTML=`<span class="select2-dropdown select2-dropdown--below">
          <span class="select2-search select2-search--dropdown"><input class="select2-search__field" placeholder="쇼핑몰 찾기"></span>
          <ul class="select2-results__options">
            <li class="select2-results__option" aria-selected="true">전체</li>
            <li class="select2-results__option select2-results__option--highlighted" aria-selected="false">예시 쇼핑몰</li>
            <li class="select2-results__option" aria-disabled="true">사용 중지</li>
          </ul></span>`
        // 플토가 제어하는 위치와 표시 여부만 모사한다.
        const place=()=>{
          popup.hidden=!view.hasAttribute("data-whui-detail")
          if(popup.hidden)return
          const rect=view.querySelector(".select2-container").getBoundingClientRect()
          popup.style.cssText=`position:fixed;top:${rect.bottom}px;left:${rect.left}px;width:240px;z-index:1021`
        }
        popup.querySelector(".select2-dropdown").style.display="block"
        popup.querySelector(".select2-search").style.display="block"
        popup.querySelector("ul").style.cssText="margin:0;list-style:none"
        new MutationObserver(place).observe(view,{attributes:true})
        document.body.append(popup)
        place()
      }
      const style=document.createElement("style")
      style.textContent=detailSearchCss('html[data-whui-shell="on"] [data-whui-view="on"]')
      document.head.append(style)
      document.body.append(view)
      search.view=view
      search.showSearchTab=()=>{}
    }
    views.set(state.name,{...table,...state,store:new EditStore("demo:"+state.name)})
  }
  return views.get(state.name)
}

function Content({data:{search,title,grid,store,product}}){
  const [active,setActive]=useState(null)
  useSyncExternalStore(grid.subscribe,grid.getVersion)
  return <div className="flex h-full flex-col bg-background">
    <PageHeader search={search} title={title} typeTabs={false}/>
    <div className="mx-4 mb-2 min-h-0 flex-1 overflow-hidden">
      <CategoryFrame enabled={product} search={search} tabs={null}>
        <Workspace grid={grid} editStore={store} framed frameSearch={search} active={active} setActive={setActive}
          onShowOriginal={()=>notify("예시에서는 원래 표로 이동하지 않습니다.")}/>
      </CategoryFrame>
    </div>
  </div>
}
function Example(){
  const [on,setOn]=useState(scenario!=="off")
  const [current,setCurrent]=useState(()=>screen(currentState()))
  useEffect(()=>{
    const visit=()=>setCurrent(screen(currentState()))
    window.addEventListener("hashchange",visit)
    return()=>window.removeEventListener("hashchange",visit)
  },[])
  if(!on)return <ShellOffButton onTurnOn={()=>setOn(true)}/>
  return <>
    <Shell onTurnOff={()=>setOn(false)}/>
    <div className="fixed top-12 right-0 bottom-0 left-16 text-foreground">
      {[...views.values()].map(data=><Activity key={data.name} mode={current===data?"visible":"hidden"}><Content data={data}/></Activity>)}
    </div>
    <PriceRestorer/>
  </>
}
// 플토가 주는 원본 구조만 대체한다. 안내의 표시와 접기 상태는 각 상자에서 독립적이다.
function ruleExample(gift){
  const style=document.createElement("style")
  style.textContent=nativeBase+listNoticeCss('html[data-whui-shell="on"] [data-whui-view="on"]')
  document.head.append(style)
  const view=document.createElement("div")
  view.dataset.whuiView="on"
  const box=(kind,title,body)=>`<div class="alert ${kind}">
    <div style="overflow:hidden"><label class="text-size-base no-margin">${title}</label>
    ${gift?'<span class="label cursor-pointer" ng-click="help" style="color:white!important">도움말 보기</span>':""}
    <button class="btn-xxs btn-default">⌃</button></div><div>${body}</div></div>`
  view.innerHTML='<div class="a-content-nav-tabs-box">'+(gift?
    box("a-content-hint","사은품규칙 안내","주문에 적용할 조건과 사은품을 확인하세요.")+
    '<div class="a-content-hint alert-primary" style="display:flex;justify-content:space-between;align-items:center">적용 조건<div class="btn-group"><select style="height:30px"><option>예시 조건</option></select></div></div>':
    box("a-content-hint","매칭규칙 안내",'<ul><li>쇼핑몰 상품과 연결할 SKU를 확인하세요.</li></ul>')+
    box("a-content-warn",'<span style="font-weight:bold;color: #e40028">적용 전 확인</span>','<span style="font-size:13px">같은 조건의 규칙이 있는지 확인하세요.</span>'))+'</div>'
  document.body.append(view)
  for(const button of view.querySelectorAll("button")){
    const body=button.parentElement.nextElementSibling
    button.onclick=()=>{body.hidden=!body.hidden;button.textContent=body.hidden?"⌄":"⌃"}
    if(button.offsetHeight!==28 || getComputedStyle(button).fontSize!=="12px")throw Error("규칙 안내 접기 버튼의 크기를 확인하세요.")
  }
  const action=view.querySelector(".cursor-pointer"),field=view.querySelector("select")
  if(gift && (action.offsetHeight!==28 || field.offsetHeight!==32))throw Error("도움말과 조건 선택의 크기를 확인하세요.")
  if(!gift && getComputedStyle(view.querySelector(".a-content-hint")).backgroundColor===getComputedStyle(view.querySelector(".a-content-warn")).backgroundColor)
    throw Error("규칙 안내와 주의 문구의 바탕을 구분하세요.")
  parent.postMessage({type:"preview-size",height:240},"*")
}
if(scenario.startsWith("rule-"))ruleExample(scenario==="rule-gift")
else renderPreview(<NoticeProvider><AskHost/><Example/></NoticeProvider>,760)
const find=s=>()=>shadow.querySelector(s)
const more=[find('[title="업무 탭 더보기"]')]
const open=["메뉴 열기"]
const reason=["원래 플토 화면으로 보기"]
const feedback=[open,reason,["찾기 어려워요"],[find("dialog input"),el=>type(el,"작업 메뉴를 찾기 어려웠습니다.")]]
const query=find('[aria-label="화면 이름"]')
const search=[[find("nav"),()=>window.dispatchEvent(new Event("whui:screen-search"))],[query,el=>type(el,"관리")]]
const cases={
  menu:[open],search,
  "detail-options":[["상세검색"],[()=>document.querySelector(".select2-dropdown")?.offsetWidth && document.querySelector(".select2-dropdown"),menu=>{
    const input=menu.querySelector("input"),row=menu.querySelector(".select2-results__option--highlighted")
    const trigger=document.querySelector('[data-whui-detail] .select2-container--open')
    const surface=getComputedStyle(menu).boxShadow
    trigger.classList.remove("select2-container--open")
    const closed=getComputedStyle(menu).boxShadow
    trigger.classList.add("select2-container--open")
    if(surface==="none" || closed!=="none")throw Error("상세검색을 펼친 동안에만 목록 스타일을 적용하세요.")
    if(input.offsetHeight!==32 || row.offsetHeight!==32 || getComputedStyle(row).fontSize!=="14px" ||
       getComputedStyle(row).backgroundColor==="rgba(0, 0, 0, 0)")throw Error("상세검색의 선택 목록과 입력칸 규격을 확인하세요.")
  }]],
  "detail-help":[[find('nav [title^="쇼핑몰 상품 관리 ·"]')],[()=>[...shadow.querySelectorAll("button")].find(b=>b.offsetWidth && b.textContent.trim()==="상세검색" && shadow.querySelector('[aria-label^="상품 표"]'))],
    [()=>document.querySelector('[data-whui-detail="open"] .search-help-text'),el=>{
      const style=getComputedStyle(el)
      if(!el.offsetWidth||style.fontSize!=="12px"||style.fontWeight!=="400"||style.lineHeight!=="16px"||
        style.color!==getComputedStyle(el.previousElementSibling).color)throw Error("상세검색 조회 범위의 보조 글자와 색을 확인하세요.")
    }]],
  "search-next":[...search,[query,el=>el.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowDown",bubbles:true}))]],
  "search-clear":[...search,[find('dialog [aria-label="검색어 지우기"]')]],
  "tab-return":[[find('input[aria-label="검색어"]'),el=>type(el,"거치대")],
    [find('input[aria-label="검색어"]'),el=>el.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))],
    [find('nav [title^="쇼핑몰 상품 관리 ·"]')],[find('[aria-label^="상품 표"]'),()=>shadow.querySelector('nav [title^="신규주문 ·"]').click()]],
  tabs:[more],manage:[more,["업무 탭 관리"]],
  "manage-empty":[more,["업무 탭 관리"],[find('[aria-label="업무 메뉴 검색"]'),el=>type(el,"없는 업무")]],
  seller:[["판매자센터"]],"seller-star":[["판매자센터"]],"seller-empty":[["판매자센터"]],
  "seller-no-match":[["판매자센터"],[find('[aria-label="판매자센터 검색"]'),el=>type(el,"없는 계정")]],
  "update-busy":[["업데이트"]],
  reason:[open,reason],"reason-picked":feedback.slice(0,3),"reason-note":feedback,
  "reason-close":[...feedback,["닫기"]],"reason-skip":[...feedback,["의견 없이 전환"]],
}
if(cases[scenario])void steps(cases[scenario])
