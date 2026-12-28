import {installProductForm} from "@/bridge/product-form"
import {bridgeShadowFocus} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {syncDetailDialogs} from "@/content/detail-dialog"
import {overlayCss} from "@/content/overlays"

const scenario=location.hash.slice(1)
const master=scenario==="master",bare=scenario==="bare",many=scenario==="options"
const image="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#dfe7ee"/><rect x="20" y="16" width="40" height="48" rx="4" fill="#5b7f9c"/></svg>')
const upload="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><path d="M40 20v40M20 40h40" stroke="#777" stroke-width="8"/></svg>')

// 플토 양식의 뼈대만 옮긴 가상 양식. 구역 나누기와 배치는 실제 코드(bridge/product-form.ts)가 한다.
const field=(value="",attrs="")=>`<input type="text" class="form-control" value="${value}" ${attrs}>`
const row=(name,cell,must)=>`<tr><th>${must?'<div class="ast"></div>':""}${name}</th><td colspan="3">${cell}</td></tr>`
const money=(name,value,must)=>`<th>${must?'<div class="ast"></div>':""}${name}</th><td><div class="input-group"><span class="input-group-addon">KRW</span>${field(value)}</div></td>`
const radios=(name,labels,on)=>labels.map((l,i)=>`<label class="radio-inline"><input type="radio" name="${name}" ${i===on?"checked":""}> ${l}</label>`).join(" ")
const select=(...items)=>`<select class="form-control">${items.map(i=>`<option>${i}</option>`).join("")}</select>`
const skus=many?[["DEMO-SKU-01","검정"],["DEMO-SKU-02","흰색"],["DEMO-SKU-03","파랑"]]:[["DEMO-SKU-01","예시 무선 마우스"]]
const optionTable=`${radios("opt",["옵션 없음","조합형","독립형"],many?1:0)}
  <table class="table table-gmp"><thead><tr><th>SKU코드</th><th>${many?"색상":"상품명"}</th><th>판매가능재고</th><th>출고수량</th><th>상태</th></tr></thead>
  <tbody>${skus.map(([code,name])=>`<tr><td>${field(code)}</td><td>${name}</td><td>120</td><td>${field("1")}</td><td>${select("정상","품절")}</td></tr>`).join("")}</tbody></table>`
const basic=[
  row("판매자관리코드",field("demo-mouse-01","disabled"),true),
  row(master?"마스터 상품명":"쇼핑몰 상품명",`<div class="row"><div class="${master?"":"no-padding col-xs-9"}"><div class="input-group">${field(bare?"":"예시 무선 마우스 저소음 블루투스",'name="shop_sale_name" required')}<span class="input-group-btn"><button type="button" class="btn btn-default">AI 상품명 최적화하기</button></span></div><span class="validation-error-label ng-hide">상품명을 입력해주세요.</span></div></div>`,true),
  row("원산지",`<div class="row"><div class="col-xs-2 no-padding">${select("국산","해외","기타")}</div></div>`,true),
  row("상품정보제공고시",`<div class="input-group">${field("소형전자(예시)","readonly")}<span class="input-group-btn"><button type="button" class="btn btn-default">입력하기</button></span></div>`,true),
  row("모델명/브랜드/제조사",`<div class="row"><div class="col-xs-9">${field("DEMO-100")}</div></div>`),
  row("모델번호",field()),
  row("과세여부",select("과세","면세","영세"),true),
  row("배송비 종류",`<div class="row"><div class="col-xs-2 no-padding">${select("무료","선결제","착불")}</div></div>`,true),
  `<tr>${money("판매가","29,000",true)}${money("공급가","0")}</tr>`,
  `<tr>${money("원가","18,000")}${money("시중가","35,000")}</tr>`,
  row("쇼핑몰 판매수량",`<div class="input-group">${field("999")}<span class="input-group-addon">개</span></div>`,true),
  row("단위 가격",'표시 대상 아님 <button type="button" class="btn btn-default">수정</button>'),
  row("등록 상품 선택 (SKU상품 매칭)",optionTable),
  row("추가구매 옵션",radios("extra",["없음","있음"],0)),
  row("미성년자 구매",radios("minor",["가능","불가"],0)),
  row("인증정보",radios("cert",["인증유형 등록","인증대상 아님","상세설명 내 등록"],2)),
  row("사은품",field()),row("HS코드",field()),row("바코드",field()),row("ISBN 코드",field("",'placeholder="13자리 숫자"')),
].join("")
const pics=Array.from({length:6},(_,i)=>`<div class="subimgbox-p ${i===0&&!bare?"is-added":"is-empty"}" style="display:inline-block;width:100px;margin-right:8px;text-align:center"><div class="thumbnail btn" style="width:100px;height:88px"><img src="${i===0&&!bare?image:upload}" style="width:100%;height:100%"></div>${i?"추가이미지"+i:"대표이미지"}</div>`).join("")
const notice=text=>`<div class="alert alert-info"><h6 class="alert-heading">유의사항</h6>${text}</div>`
const pane=(n,html)=>`<div class="prodform_add" ng-show="tabActive==${n}">${html}</div>`
const template=`<form id="prodform_edit" onsubmit="return false"><div class="modal-content grey style_b">
  <div class="modal-header"><button type="button" class="close">×</button><h5 class="modal-title">상품 수정</h5></div>
  <div class="modal-body"><ul class="nav nav-tabs nav-tabs-lg"><li class="active"><a>기본정보</a></li></ul>
    <div class="box-content-tabon"><div class="tabbable"><div class="tab-content">
      ${pane(1,notice("<div>개별 카테고리를 설정하면 쇼핑몰상품 카테고리보다 먼저 적용됩니다.</div><div>카테고리를 바꾸면 추가항목을 다시 확인해야 합니다.</div>")+`<table class="table table-p"><tbody>${row("마스터상품 솔루션 카테고리","표준분류: 예시 주변기기")}${row("쇼핑몰상품 카테고리","디지털 > 주변기기 > 마우스")}${row("개별 상품 카테고리(직접 설정)",'<button type="button" class="btn btn-default">설정하기</button>')}</tbody></table>`)}
      ${pane(2,`<table class="table table-p"><tbody>${basic}</tbody></table>`)}
      ${pane(3,`<div class="default-imgbox">${pics}</div>`)}
      ${pane(4,'<table class="table table-p"><tbody><tr><th><div class="ast"></div>상세설명 <button type="button" class="btn btn-default">머리말/꼬리말 템플릿</button></th></tr></tbody></table><textarea class="form-control" rows="8">플토 편집기가 보이는 자리</textarea>')}
      ${pane(5,notice("<div>템플릿을 바꾸면 쇼핑몰별 추가항목을 다시 확인하세요.</div>")+`<table class="table table-gmp"><thead><tr><th>쇼핑몰(계정)</th><th>탬플릿</th></tr></thead><tbody><tr><td>가상스토어(demo_store)</td><td>${field("예시 무료배송 템플릿")}</td></tr></tbody></table>`)}
      <div class="prodform_add" ng-show="tabActive==6">플토의 메모가 보이는 자리</div>
      <div class="prodform_add" ng-show="tabActive==7">플토의 로그가 보이는 자리</div>
    </div></div></div></div>
  <div class="modal-footer"><button type="button" class="btn btn-primary" ${scenario==="blocked"?"disabled":""}>수정</button><button type="button" class="btn btn-default">취소</button></div>
</div></form>`

// 플토가 원래 가진 기본 스타일 가운데 배치에 필요한 것만 둔다.
const base=document.createElement("style")
base.textContent=`*{box-sizing:border-box}html,body{height:100%;margin:0}.ng-hide{display:none!important}.modal{position:fixed;inset:0;overflow:hidden}.modal-dialog{position:relative}
.modal table{width:100%;border-collapse:collapse}.modal th{text-align:left}.modal-header,.modal-footer{display:flex;align-items:center}.form-control{display:block;width:100%}[hidden]{display:none!important}[data-whui-replaced]{display:none!important}`+overlayCss("html")
document.head.append(base)

const watchers=[]
const render=()=>{
  for(const el of document.querySelectorAll("[ng-show^=tabActive]")) {
    const [,op,n]=/tabActive\s*(==|<)\s*(\d)/.exec(el.getAttribute("ng-show"))
    el.classList.toggle("ng-hide",!(op==="<"?scope.tabActive<+n:scope.tabActive===+n))
  }
}
const digest=()=>{watchers.forEach(w=>{const v=w.get();if(v!==w.last){w.last=v;w.run(v)}});render()}
let failed=false
const scope={
  tabActive:master?2:1,prodOpt:{},modal_title:"가상스토어 - demo_store",modal_title_sub:"",
  data:{pa_shop_cd:"DEMO",shop_cd:master?"Z000":"DEMO",shop_sale_name:bare?"":"예시 무선 마우스 저소음 블루투스",c_sale_cd:"demo-mouse-01",shop_sale_no:master?"":"1234567890",sale_status:master?"":bare?"판매중지":"판매중"},
  $watch:(get,run)=>watchers.push({get,run,last:get()}),$apply:fn=>{fn();digest()},
  changeTab:n=>{scope.tabActive=n},validTab:n=>failed&&n===2,submitListner(){},
}
let modal
const stack={
  open(_instance,{content}) {
    modal=document.createElement("div")
    modal.className="modal in"
    modal.innerHTML='<div class="modal-dialog modal-full"><div class="modal-content"></div></div>'
    modal.querySelector(".modal-content").append(...content)
    document.body.append(modal)
  },
  getTop:()=>({value:{modalDomEl:[modal]}}),
}
installProductForm({get:()=>stack},()=>true,e=>{throw e})
stack.open({}, {content:template,scope})
if(master) modal.querySelectorAll('[data-whui-section="category"],[data-whui-section="shop"]').forEach(el=>el.parentElement.remove())
render()

const shadowParts=el=>{
  const shadow=el.attachShadow({mode:"open"})
  installScrollbars(shadow)
  bridgeShadowFocus(shadow)
  const style=document.createElement("style")
  style.textContent=document.querySelector("#production").textContent
  const container=document.createElement("div"),portal=document.createElement("div")
  shadow.append(style,container,portal)
  return {container,portal}
}
// 수정 전 값은 사용자가 창을 처음 건드릴 때 기억한다. 미리보기에서는 그 순간을 대신 불러 준다.
let remember
const listen=modal.addEventListener
modal.addEventListener=function(type,run,...rest){if(type==="focusin")remember??=run;return listen.call(this,type,run,...rest)}
syncDetailDialogs(true,shadowParts)
parent.postMessage({type:"preview-size",height:824},"*")

const name=modal.querySelector("[name=shop_sale_name]")
const change=(el,value)=>{remember({isTrusted:true,target:el});el.value=value;el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}))}
const inNav=label=>[...modal.querySelector("[data-whui-product-nav]").shadowRoot.querySelectorAll("nav button")].find(b=>b.textContent.startsWith(label))?.click()
// 수정 버튼: 상품명이 비었으면 플토처럼 고칠 곳으로 보내고, 아니면 아무것도 하지 않는다.
const save=()=>{
  failed=!name.value.trim()
  name.closest("td").querySelector(".validation-error-label").classList.toggle("ng-hide",!failed)
  name.classList.toggle("ng-invalid",failed)
  if(failed) scope.changeTab(2)
  digest()
}
modal.querySelector(".modal-footer .btn-primary").addEventListener("click",save)
setTimeout(()=>{
  if(scenario==="notice") modal.querySelector(".whui-note").open=true
  if(scenario==="options") inNav("옵션")
  if(scenario==="memo"||scenario==="log") inNav(scenario==="memo"?"메모":"로그")
  if(scenario==="changed"||scenario==="leave") {
    const price=modal.querySelector('[data-whui-section="price"] input')
    change(name,"예시 무선 마우스 저소음 새 이름")
    change(price,"27,000")
  }
  if(scenario==="leave") for(const type of ["pointerdown","click"]) modal.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,button:0}))
  if(scenario==="invalid") {name.value="";save()}
},400)
