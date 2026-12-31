import {createRoot} from "react-dom/client"
import {useState} from "react"
import {installProductTools} from "@/bridge/product-tools"
import {masterChanges,masterShops} from "@/bridge/master-save"
import {overlayCss} from "@/content/overlays"
import {Button} from "@/components/ui/button"
import {Table,TableBody,TableCell,TableHead,TableHeader,TableRow} from "@/components/ui/table"
import {cellValue} from "@/bridge/grid-cell"
import {CellContent} from "@/ui/Cell"
import {MasterSaveDialog} from "@/ui/MasterSaveDialog"
import {after,button,field,nativeBase,select,shadowParts} from "./product-form-kit"

const [kind,state]=location.hash.slice(1).split("-")
parent.postMessage({type:"preview-size",height:824},"*")

// ---- 마스터상품 저장: 실제 창에 가상 상품만 넣는다.
const malls=[["A112","예시스토어","#가상 메인"],["A112","예시스토어","#가상 공식파트너 온라인쇼핑몰 2호점"],["A112","예시스토어","#샘플 메인"],["A001","예시옥션","#가상 메인",1],["A006","예시마켓","#샘플 메인",1],
  ["B378","예시배송","#가상 메인",1],["A524","예시온","#가상 메인"],["A524","예시온","#샘플 메인"],["A011","예시홈","#가상 메인"],["P1","자사몰",""]]
const results=malls.map(([shop_cd,shop_name,seller_nick,std_ol_yn=0],i)=>({ol_shop_no:i+1,shop_cd,pa_shop_cd:shop_cd,shop_name,seller_nick,shop_id:"demo"+(i+1),std_ol_yn}))
const edited={
  changed:[{section:"price",label:"판매가"},{section:"option",label:"등록 상품 선택"},{section:"ship",label:"박스 사이즈"}],
  name:[{section:"info",label:"마스터 상품명"},{section:"category",label:"마스터상품 카테고리"}],
}
function Master() {
  const [message,show]=useState("")
  if(message) return <div className="flex items-center gap-3"><span>{message}</span><Button variant="outline" onClick={()=>show("")}>다시 열기</Button></div>
  return <MasterSaveDialog name="예시 무선 마우스" depot={false} close={()=>show("창을 닫았습니다.")}
    changes={masterChanges(edited[state]??(state==="unsure"?[]:edited.changed),state==="unsure")}
    load={async()=>state==="loading"?new Promise(()=>{}):state==="failed"?Promise.reject(Error("미리보기")):masterShops(state==="empty"?[]:results,r=>r.seller_nick)}
    finish={choice=>show(choice?`마스터상품과 쇼핑몰 상품 ${choice.shops.length}개를 저장했습니다.`:"마스터상품만 저장했습니다.")}/>
}

// ---- 쇼핑몰(계정) 칸: 실제 표의 칸 컴포넌트에 플토 칸 틀 두 가지(별칭이 글자에 있음, 없음)를 넣는다.
function Malls() {
  const inText=state==="nick"
  const grid={isOrderList:true,cellTemplate:()=>inText?"<span>{{shop}} {{nick}}</span>":null,plainValue:row=>row.entity.shop_name,
    interpolate:(text,row)=>text.replace("{{shop}}",row.entity.shop_name).replace("{{nick}}",row.entity.seller_nick)}
  const names=["예시스토어-B","예시온","예시배송(로켓)","예시옥션","예시홈쇼핑 통합","예시몰"]
  const rows=[...names.map((shop_name,i)=>({shop_name,seller_nick:["#KH 온라인스토어","#IP 메인"][i%2]})),{shop_name:"예시마켓",seller_nick:"#가상상사 메인"},{shop_name:"자사몰",seller_nick:"메인"}]
  return <div className="mx-auto w-160 rounded-lg bg-background p-4 text-table"><Table><TableHeader><TableRow><TableHead>쇼핑몰(계정)</TableHead><TableHead>상품명</TableHead></TableRow></TableHeader>
    <TableBody>{rows.map((entity,i)=><TableRow key={i}><TableCell><CellContent value={cellValue(grid,{entity},{key:"shop_name"},true)}/></TableCell><TableCell>예시 무선 마우스</TableCell></TableRow>)}</TableBody></Table></div>
}

// ---- 플토 창: 줄마다 쓰는 구조와 클래스를 따른 가상 양식. 표시와 배치는 실제 코드(bridge/product-tools.ts)가 한다.
const line=(model,name,body,more="")=>`<tr><td><div class="row mb-10"><div class="col-xs-3 pt-7">${model?`<label><input type="checkbox" ng-model="data.${model}"> ${name} :</label>`:name+" :"}</div><div class="col-xs-9">${body}</div>${more}</div></td></tr>`
const price=(model,name)=>line(model,name,`<div class="row"><div class="col-xs-5" style="width:200px">${field("10")}</div><div class="col-xs-3" style="width:120px">${select("원","%")}</div><div class="col-xs-3" style="width:120px">${select("인상","인하","고정")}</div></div>`)
const batch=`<form ng-submit="edit()"><div class="modal-content modal-style"><div class="modal-header"><button type="button" class="close">×</button><h5 class="modal-title">쇼핑몰 상품 정보 일괄 수정</h5></div>
  <div class="modal-body"><h1>선택한 <span>21개</span> 상품의 쇼핑몰 상품 정보를 일괄 수정합니다.</h1><span class="text-box"></span><ul class="text-box"><li>아래에서 수정할 항목을 선택 후 입력하시기 바랍니다.</li></ul>
  <ul class="text-box text-box-list mb-15"><li><b>[판매중], [종료대기] 상품의 경우 [수정대기]</b>상태로 변경됩니다.</li><li><b>가격 수정 시 주의 - 가격 인하 후 금액이 0원 미만이 되는 상품은 수정되지 않습니다.</b></li><li><b><font color="red">ESM마스터상품 공통 사용정보는 지마켓 상품으로 수정해 주세요.</font></b></li></ul>
  <table class="table modal-table"><tbody>${[
    line("shop_sale_name_yn","쇼핑몰 상품명",`${field("예시 무선 마우스")}<div class="help-block-line">쇼핑몰마다 상품명 길이 제한이 다릅니다.</div>`),line("","프로모션 상품명",field()),
    line("sale_cnt_limit_yn","쇼핑몰 판매수량",`<div class="input-group">${field("100")}<span class="input-group-addon">개</span></div>`),
    price("sale_price_yn","판매가"),price("supply_price_yn","공급가"),price("cost_price_yn","원가"),price("street_price_yn","시중가"),
    line("madein_yn","원산지",select("국내","해외")),line("tax_type_yn","과세여부",select("과세","면세")),line("keyword_yn","키워드",field()),line("model_yn","모델명",field()),line("brand_yn","브랜드",field()),line("maker_yn","제조사",field()),
    line("prod_info_opt_yn","상품정보제공고시",button("입력하기")),line("made_date_yn","제조일자",field()),line("ship_price_type_yn","배송비",select("무료","선결제")),
    line("image_yn","이미지",button("PC 업로드")),line("detail_desc_yn","상세설명",button("상세설명 등록")),
  ].join("")}</tbody></table></div>
  <div class="modal-footer"><button type="submit" class="btn btn-primary">수정</button><button type="button" class="btn btn-default">닫기</button></div></div></form>`
const noimage="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="25" height="25"/>')+"#noimage.png"
const goods=[["DEMO-SKU-09","예시 유선 키보드 DK200","0"],["DEMO-SKU-05","예시 마우스패드 DP30","48"],["DEMO-SKU-01","예시 무선 마우스 DM100","120"]].slice(state==="model"?2:0)
const sku=`<div class="modal-content modal-style"><div class="modal-header"><button type="button" class="close">×</button><h5 class="modal-title">SKU상품 매칭</h5></div>
  <div class="modal-body"><ul class="text-box text-box-list mb-35"><li>온라인 상품에 매칭할 SKU상품을 검색하여 선택하세요.</li></ul>
  <div class="box-tab no-margin"><ul class="nav nav-tabs nav-tabs-lg" data-when="tabActive == 'productGrid'"><li class="active"><a>SKU상품 검색</a></li><li><a>세트상품 검색</a></li><li class="fl-r"><button type="button" class="btn" ng-click="openProdAdd()">SKU상품 등록</button></li></ul>
  <div class="panel box-content-tabon"><div class="panel-body"><div style="display:flex;gap:8px;margin-bottom:12px"><div style="width:160px">${select("SKU상품명","SKU코드")}</div><div class="input-group" style="flex:1">${field(state==="model"?"DM100":"")}${after("검색")}</div></div>
  <table class="table table-gmp"><tbody><tr><th>선택</th><th>SKU코드</th><th>SKU상품명</th><th>판매가능재고</th></tr>${goods.map(([code,name,stock],i)=>`<tr><td><input type="radio" name="pick" ${i?"":"checked"}></td><td><div class="ui-grid-cell-contents"><a>${code}</a></div></td><td style="text-align:left"><img src="${noimage}" width="25" height="25" class="mr-10"> ${name}</td><td>${stock}</td></tr>`).join("")}</tbody></table>
  </div></div></div></div><div class="modal-footer row no-margin"><div class="text-right"><button type="button" class="btn btn-primary">매칭하기</button> <button type="button" class="btn btn-default">닫기</button></div></div></div>`

function openNative(content,width) {
  const base=document.createElement("style")
  base.textContent=nativeBase+".modal .modal-table td{padding:8px}.nav{list-style:none;margin:0;padding:0}.nav-tabs{display:flow-root}.nav-tabs>li{float:left}.nav-tabs>li.fl-r{float:right}.nav-tabs>li>a{display:block;padding:10px 16px}.close{padding:0;border:0;background:none;font-size:20px}.modal-footer{justify-content:flex-end}.input-group>.input-group-addon{display:table-cell;width:1%;padding:7px 12px}.modal-table .row .row{display:flow-root}.modal-table .row .row>[class*=col-]{float:left;padding-right:8px}"+overlayCss("html")
  document.head.append(base)
  const modal=document.createElement("div")
  const stack={open(_instance,{content:nodes}) {
    modal.className="modal in"
    modal.innerHTML=`<div class="modal-dialog" style="width:${width}px;margin:16px auto"><div class="modal-content"></div></div>`
    modal.querySelector(".modal-content").append(...nodes)
    document.body.append(modal)
  }}
  // 이전 모습은 표시를 붙이지 않은 양식을 그대로 연다.
  if(state==="before") stack.open({}, {content:[document.createRange().createContextualFragment(content)]})
  else {
    installProductTools({get:()=>stack},()=>true,e=>{throw e})
    stack.open({}, {content})
  }
  modal.querySelector(".modal-body").style.cssText="max-height:640px;overflow:auto"
  // 플토가 고른 항목에 따라 다시 그리는 부분을 대신한다.
  const data={sol_stock:1}
  const evaluate=code=>Function("data","return "+code)(data)
  const render=()=>{
    for(const el of modal.querySelectorAll("[ng-class]")) for(const [name,on] of Object.entries(evaluate("("+el.getAttribute("ng-class")+")"))) el.classList.toggle(name,!!on)
    for(const el of modal.querySelectorAll("[ng-show]")) el.classList.toggle("ng-hide",!evaluate(el.getAttribute("ng-show")))
    for(const el of modal.querySelectorAll("[data-whui-picked] > [ng-if]")) el.dataset.when=el.getAttribute("ng-if"),el.removeAttribute("ng-if")
    const picked=modal.querySelector("[data-whui-picked]")
    if(picked) {
      picked.all??=[...picked.children]
      picked.replaceChildren(...picked.all.filter(el=>evaluate(el.dataset.when)))
    }
  }
  const keyOf=el=>el.getAttribute("ng-model").slice(5)
  modal.addEventListener("change",e=>{if(e.target.matches("[type=checkbox][ng-model]")){data[keyOf(e.target)]=e.target.checked;render()}})
  modal.addEventListener("submit",e=>e.preventDefault())
  render()
  const fit=()=>parent.postMessage({type:"preview-size",height:modal.querySelector(".modal-dialog").offsetHeight+48},"*")
  new ResizeObserver(fit).observe(modal.querySelector(".modal-dialog"))
  if(state==="picked") for(const key of ["shop_sale_name_yn","sale_price_yn"]) modal.querySelector(`[ng-model="data.${key}"]`).click()
}

if(kind==="mall") createRoot(shadowParts(document.querySelector("main")).container).render(<Malls/>)
else if(kind==="master") {
  const {container}=shadowParts(document.querySelector("main"))
  createRoot(container).render(<Master/>)
  const press=()=>{
    const radio=container.querySelectorAll("[role=radio]")[1]
    if(radio) radio.click()
    else setTimeout(press,50)
  }
  if(state!=="only") press()
}
else if(kind==="batch") openNative(batch,800)
else openNative(sku,1100)
