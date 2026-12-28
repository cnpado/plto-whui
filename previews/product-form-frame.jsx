import {installProductForm} from "@/bridge/product-form"
import {bridgeShadowFocus} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {syncDetailDialogs} from "@/content/detail-dialog"
import {overlayCss} from "@/content/overlays"

const scenario=location.hash.slice(1)
const master=scenario==="master",bare=scenario==="bare",many=scenario==="options"
const image="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#dfe7ee"/><rect x="20" y="16" width="40" height="48" rx="4" fill="#5b7f9c"/></svg>')
const upload="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><path d="M40 20v40M20 40h40" stroke="#777" stroke-width="8"/></svg>')

// 플토 양식에서 줄마다 쓰는 구조와 클래스를 그대로 따른 가상 양식. 구역 나누기와 배치는 실제 코드(bridge/product-form.ts)가 한다.
const field=(value="",attrs="")=>`<input type="text" class="form-control" value="${value}" ${attrs}>`
const button=(label,attrs="")=>`<button type="button" class="btn btn-default" ng-click="demo()" ${attrs}>${label}</button>`
const after=label=>`<span class="input-group-btn">${button(label)}</span>`
const help=text=>` <span class="fl-r" data-original-title="${text}"><i class="icon-help"></i></span>`
const row=(name,cell,must)=>`<tr><th>${must?'<div class="ast"></div>':""}${name}</th><td colspan="3">${cell}</td></tr>`
const money=(name,value,must)=>`<th>${must?'<div class="ast"></div>':""}${name}</th><td><div class="input-group"><span class="input-group-addon">KRW</span>${field(value)}</div></td>`
const radios=(name,labels,on)=>labels.map((l,i)=>`<label class="radio-inline"><input type="radio" name="${name}" ${i===on?"checked":""}>${l}</label>`).join(" ")
const select=(...items)=>`<select class="form-control full-width">${items.map(i=>`<option>${i}</option>`).join("")}</select>`
const skus=many?[["DEMO-SKU-01","검정"],["DEMO-SKU-02","흰색"],["DEMO-SKU-03","파랑"]]:[["DEMO-SKU-01","예시 무선 마우스"]]
const optionTable=`<div class="radio-list mb-5">${radios("opt",["옵션 없음","조합형","독립형"],many?1:0)}<div class="fl-r">${button("옵션 불러오기")}</div></div>
  <table class="table table-gmp"><tbody><tr><th width="240">SKU코드</th><th>${many?"색상":"상품명"}</th><th width="120">판매가능재고</th><th width="100">출고수량</th><th width="100">상태</th></tr>
  ${skus.map(([code,name])=>`<tr><td><div class="input-group full-width">${field(code)}</div></td><td>${name}</td><td>120</td><td>${field("1")}</td><td>${select("정상","품절")}</td></tr>`).join("")}</tbody></table>
  <div class="row border-on p-10" style="margin-top:20px"><div class="col-xs-2">대표 SKU상품 선택</div><div class="col-xs-10">${select(...skus.map(s=>"예시 무선 마우스 "+s[1]))}</div></div>`
const basic=[
  row("판매자관리코드"+help("상품을 구분하는 코드입니다."),`<div class="no-padding" style="width:400px"><div class="input-group full-width"><span class="input-group-addon"><label class="checkbox-inline"><input type="checkbox">수정</label></span>${field("demo-mouse-01","disabled")}</div></div>`,true),
  row(master?"마스터 상품명":"쇼핑몰 상품명",`<div class="row"><div class="${master?"":"no-padding col-xs-9"}"><div class="input-group" style="width:90%">${field(bare?"":"예시 무선 마우스 저소음 블루투스",'name="shop_sale_name" required')}${after("AI 상품명 최적화하기")}<span class="input-group-btn"><span class="help-inline">${bare?0:17} / 100자</span></span></div><span class="validation-error-label ng-hide">상품명을 입력해주세요.</span></div>${master?"":`<div class="fl-r">${button("머리말/꼬리말 템플릿")}</div>`}</div>`,true),
  row("키워드"+help("검색에 쓰는 낱말입니다."),`<div style="display:flex"><div style="flex:1">${field("무선마우스, 저소음")}</div><div>${button("키워드 최적화하기")}</div></div>`),
  row("원산지",`<div class="row"><div class="col-xs-2">${select("해외","국산","기타")}</div><div class="col-xs-2">${select("아시아","유럽")}</div><div class="col-xs-2">${select("중국","베트남")}</div><div class="col-xs-4"><div class="checkbox"><label class="checkbox-inline"><input type="checkbox">복수 원산지</label></div></div></div><div class="help-block">${button("도움말")}</div>`,true),
  row("상품정보제공고시",`<label>공통입력(필수)</label><div class="input-group" style="width:510px">${field("소형전자(예시)","readonly")}${after("입력하기")}</div>`,true),
  row("모델명/브랜드/제조사"+help("모델명, 브랜드, 제조사 순서입니다."),`<div><div class="input-group">${field("DEMO-100")}${field("예시브랜드")}${field("예시제조")}</div></div><div class="border-top mt-10 pt-10 pb-10"><div class="input-group">${button("검색입력")}<span class="label" ng-click="demo()">모델명/브랜드 등록 안내</span></div></div>`),
  row("모델번호",field("",'placeholder="한글, 영문, 숫자, 띄어쓰기, 특수문자 입력 가능"')),
  row("과세여부",`<div class="no-padding pr-5">${select("과세","면세","영세")}</div>`,true),
  row("배송비 종류",`<div class="row"><div class="col-xs-2 no-padding">${select("무료","선결제","착불")}</div></div>`,true),
  row("해외배송여부",`<div class="row"><div class="col-xs-3">${select("진행안함","진행함")}</div><div class="col-xs-2 no-padding"><div class="input-group">${field("0.5")}<span class="input-group-addon">Kg</span><div class="col-xs-auto"><span class="help-block">≒ 1.102lb.</span></div></div></div></div>`),
  row("박스 사이즈",`<div style="display:flex;gap:8px;align-items:center">${["가로","세로","높이"].map(n=>`<div class="input-group" style="width:236px">${field("",`placeholder="${n}"`)}<span class="input-group-addon">cm</span></div>`).join("<span>X</span>")}<span class="help-block ml-5 mt-10">≒ 0 X 0 X 0 in.</span></div>`),
  `<tr>${money("판매가","29,000",true)}${money("공급가","0")}</tr>`,
  `<tr>${money("원가","18,000")}${money("시중가","35,000")}</tr>`,
  row("쇼핑몰 판매수량",`<div class="input-group">${field("999")}<span class="input-group-addon">개</span></div>`,true),
  row("단위 가격",`<div class="no-padding"><span class="text-muted">표시 대상 아님</span> ${button("수정")}</div>`),
  row("등록 상품 선택 (SKU상품 매칭)",optionTable),
  row("추가구매 옵션",`<div class="radio-list">${radios("extra",["없음","있음"],0)}</div>`),
  row("미성년자 구매",radios("minor",["가능","불가"],0)),
  row("인증정보",radios("cert",["인증유형 등록","인증대상 아님","상세설명 내 등록"],2)),
  row("사은품",`<div class="input-group">${field()}<span class="help-inline">0 / 40byte</span></div>`),
  row("제조일자",`<div class="row"><div class="col-xs-2">${field("",'placeholder="YYYY-MM-DD"')}</div></div>`),
  row("유효일자",`<div class="row"><div class="col-xs-2">${select("없음","직접입력")}</div><div class="col-xs-2"></div></div><div class="help-block">유효일을 제조일로부터 00개월 선택 시, 제조일자는 필수입력항목입니다.</div>`),
  row("HS코드",`<div class="input-group">${field()}${after("검색")}</div>`),
  row("바코드",field()),
  row("표준상품코드",`<div class="no-padding" style="display:flex">${select("선택해주세요","GTIN")}${field("",'style="margin-left:5px"')}</div>`),
  row("ISBN 코드",field("",'placeholder="13자리 숫자"')),
].join("")
const pics=Array.from({length:6},(_,i)=>`<div class="subimgbox"><div><div class="subimgbox-p ${i===0&&!bare?"is-added":"is-empty"}"><div class="thumbnail btn"><img src="${i===0&&!bare?image:upload}" style="width:100%;height:100%"></div></div></div><span><span>${i?"추가이미지"+i:"대표이미지"}</span></span></div>`).join("")
const notice=text=>`<div class="alert alert-info"><h6 class="alert-heading">유의사항</h6>${text}</div>`
const pane=(n,html)=>`<div class="prodform_add" ng-show="tabActive==${n}">${html}</div>`
const template=`<form id="prodform_edit" onsubmit="return false"><div class="modal-content grey style_b">
  <div class="modal-header"><button type="button" class="close">×</button><h5 class="modal-title">상품 수정</h5></div>
  <div class="modal-body"><ul class="nav nav-tabs nav-tabs-lg"><li class="active"><a>기본정보</a></li></ul>
    <div class="box-content-tabon"><div class="tabbable"><div class="tab-content">
      ${pane(1,notice("<div>개별 카테고리를 설정하면 쇼핑몰상품 카테고리보다 먼저 적용됩니다.</div><div>카테고리를 바꾸면 추가항목을 다시 확인해야 합니다.</div>")+`<table class="table table-p"><tbody>${row("마스터상품 솔루션 카테고리","표준분류: 예시 주변기기")}${row("쇼핑몰상품 카테고리","디지털 > 주변기기 > 마우스")}${row("개별 상품 카테고리(직접 설정)",button("설정하기")+" "+button("쇼핑몰상품 카테고리로 복구","disabled"))}</tbody></table>`)}
      ${pane(2,`<table class="table table-p"><tbody>${basic}</tbody></table>`)}
      ${pane(3,`<div class="alert alert-info">* 업로드 가능 파일 형식 : JPG, JPEG, PNG<br>* 권장사이즈 : 1,000 x 1,000 px * 용량 : 최대 3MB</div><div class="default-imgbox">${pics}</div>`)}
      ${pane(4,`<table class="table table-p"><tbody><tr><th><div class="ast"></div>상세설명 ${button("머리말/꼬리말 템플릿")}</th></tr></tbody></table><textarea class="form-control" rows="8">플토 편집기가 보이는 자리</textarea>`)}
      ${pane(5,notice("<div>템플릿을 바꾸면 쇼핑몰별 추가항목을 다시 확인하세요.</div>")+`<div class="box-content"><div><table class="table table-p"><tbody><tr><th width="17%">쇼핑몰(계정)</th><th>탬플릿</th><th width="17%">추가항목</th></tr>
        <tr><td>기존 템플릿</td><td><div class="input-group" style="margin:0 10px">${field("예시 무료배송 템플릿","readonly")}${after("상세")}</div></td><td></td></tr>
        <tr><td>가상스토어(demo_store)</td><td><div class="input-group" style="margin:0 10px">${field("예시 무료배송 템플릿")}${after("상세")}</div></td><td><span class="btn defalut-btn" ng-click="demo()">추가항목 입력</span></td></tr></tbody></table></div></div>`)}
      <div class="prodform_add" ng-show="tabActive==6">플토의 메모가 보이는 자리</div>
      <div class="prodform_add" ng-show="tabActive==7">플토의 로그가 보이는 자리</div>
    </div></div></div></div>
  <div class="modal-footer"><button type="button" class="btn btn-primary" ${scenario==="blocked"?"disabled":""}>수정</button><button type="button" class="btn btn-default">취소</button></div>
</div></form>`

// 플토가 원래 가진 기본 스타일. 실제 창에서 잰 값이며, 새 화면이 따로 정하지 않은 것만 둔다.
const base=document.createElement("style")
base.textContent=`*{box-sizing:border-box}html,body{height:100%;margin:0}.ng-hide{display:none!important}.modal{position:fixed;inset:0;overflow:hidden}.modal-dialog{position:relative}
.modal table{width:100%;border-collapse:collapse}.modal th{text-align:left}.modal-header,.modal-footer{display:flex;align-items:center}.modal-body{font-size:14px;line-height:1.54}.form-control{display:block;width:100%;padding:7px 12px;font-family:inherit}
.btn{padding:7px 12px;border:1px solid transparent}.table-gmp th,.table-gmp td{text-align:center;font-size:13px}.table-gmp>tbody>tr>td{vertical-align:middle}.input-group{display:table;border-collapse:separate;width:100%}.input-group-btn{display:table-cell;white-space:nowrap;vertical-align:middle}
.input-group>.form-control{display:table-cell}.radio-inline,.checkbox-inline{display:inline-block;margin:0;font-size:13px;line-height:24px}.text-muted{font-size:13px}.help-block,.help-inline{display:block;color:#777;font-size:13px;line-height:20px}.help-block{margin:7px 0}.fl-r{float:right}.mb-5{margin-bottom:5px}
.subimgbox{display:inline-block;width:100px;margin:0 8px 8px 0;text-align:center;vertical-align:top}.subimgbox-p{height:90px;margin-bottom:4px}.subimgbox .thumbnail{display:block;width:100px;height:90px;padding:4px}[hidden]{display:none!important}[data-whui-replaced]{display:none!important}`+overlayCss("html")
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
  name.closest("td").querySelector(".help-inline").textContent=name.value.length+" / 100자"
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
