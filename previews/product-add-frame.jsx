import {type} from "./preview-input"
import {installProductAdd} from "@/bridge/product-add"
import {openReference} from "@/bridge/product-reference"
import {syncDetailDialogs} from "@/content/detail-dialog"
import {overlayCss} from "@/content/overlays"
import {after,button,field,help,nativeBase,radios,row,select,shadowParts} from "./product-form-kit"

const scenario=location.hash.slice(1)
const [kind,state]=scenario.split("-")
const photo="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#dfe7ee"/><rect x="20" y="16" width="40" height="48" rx="4" fill="#5b7f9c"/></svg>')
const upload="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><path d="M40 20v40M20 40h40" stroke="#777" stroke-width="8"/></svg>')

// 플토 양식에서 줄마다 쓰는 구조와 클래스를 그대로 따른 가상 양식. 구역 나누기와 배치는 실제 코드(bridge/product-add.ts)가 한다.
const count=(n,max)=>`<span class="input-group-btn"><span class="help-inline">${n} / ${max}</span></span>`
const col=(n,html)=>`<div class="col-xs-${n} no-padding">${html}</div>`
const line=html=>`<div class="row">${html}</div>`
const unit=(name,value="",last="")=>`<div class="input-group"><span class="input-group-addon">${name}</span>${field(value)}${last&&`<span class="input-group-addon">${last}</span>`}</div>`
const error=(label,when)=>`<span class="validation-error-label" ng-show="${when}">${label}</span>`
const each=name=>`<div class="panel-group mt-5"><div class="panel panel-white"><div class="panel-heading"><div class="panel-title"><a class="collapsed">${name} 개별입력</a></div></div></div></div>`
const bind=path=>`ng-model="data.${path}"`
const price=(name,path,must)=>`<th>${must?'<div class="ast"></div>':""}${name}</th><td>${line(`<div class="no-padding"><div class="input-group full-width">${field("",bind(path))}</div></div>`)}${line(`<div class="no-padding">${each(name)}</div>`)}</td>`
const search=label=>`<div class="row mb-10 p-10 grey"><div class="col-xs-10" style="line-height:36px">${label}</div><div class="col-xs-2"><div class="input-group"><span class="input-group-addon no-border no-bg">쇼핑몰 검색</span>${select("전체","가상스토어")}</div></div></div>`
const notice=text=>`<div class="alert alert-info mt-20"><h6 class="alert-heading">안내</h6>${text}</div>`

const mall=(name,id,cate,message="")=>`<div><div class="row white p-10"><div class="col-xs-2">${name}${message&&`<div class="text-danger">${message}</div>`}</div><div class="col-xs-2">${id}</div><div class="col-xs-8"><div class="input-group input-xs no-padding">${select(cate,"생활 > 예시 분류")}<span class="input-group-btn">${button("펼치기")}</span></div></div></div></div>`
const pick=(path,...items)=>`<select class="form-control full-width" ${bind(path)}><option value="">선택</option>${items.map(i=>`<option value="${i}">${i}</option>`).join("")}</select>`
const register=()=>`<div><form id="prodform_add" name="prodAddForm" onsubmit="return false">
  <div class="box-tab"><ul class="nav nav-tabs nav-tabs-lg"><li><a>카테고리</a></li><li class="fl-r">
    <button type="button" class="btn btn-default btn-lg">임시저장 불러오기</button><button type="button" class="btn bg-grey-300 btn-lg">임시저장</button>
    <button type="button" class="btn btn-primary btn-lg" ng-disabled="tabDisabled || flag.submit">등록하기</button><button type="button" class="btn btn-default btn-lg"><i class="icon-cross2"></i></button></li></ul></div>
  <div class="box-content box-content-tabon"><div class="white p-20"><div class="tabbable"><div class="tab-content">
    <div class="prodform_add" ng-show="tabActive==1"><h6>상품이 전시될 쇼핑몰과 카테고리를 선택합니다.</h6>${notice("- 카테고리 템플릿이나 마스터상품을 불러오면 쇼핑몰과 카테고리를 한 번에 정할 수 있습니다.")}
      <table class="table table-p"><tbody><tr><th><div class="ast"></div>등록 쇼핑몰 선택${help("상품을 올릴 쇼핑몰입니다.")}</th><td><div class="col-xs-9 no-padding"><div class="input-group" style="width:100%"><span class="input-group-addon"><i class="icon-search4"></i></span>
        <span class="select2-container"><span class="select2-selection--multiple" style="display:block">${state==="locked"?"작업을 실행할 쇼핑몰 선택 또는 검색해 주세요.":"가상스토어(demo_store), 예시마켓(demo_market)"}</span></span></div></div>
        <div class="col-xs-3">${button("카테고리 템플릿 불러오기")}${button("마스터상품 불러오기")}</div></td></tr></tbody></table>
      <div class="row mt-20" ng-if="data.site_list.length"><div class="row mb-5"><div class="col-xs-4"><div class="fl-r">카테고리명 검색</div></div><div class="col-xs-5"><div class="input-group">${field()}${after("검색")}</div></div><div class="col-xs-3">${button("카테고리 템플릿 저장")}</div></div>
        <div class="col-xs-12 no-padding"><div class="row p-10" id="headerHeight"><div class="col-xs-2">쇼핑몰</div><div class="col-xs-2">아이디</div><div class="col-xs-8">카테고리</div></div>
        <div class="row" id="infoSidebar" style="overflow:scroll;height:120px">${mall("가상스토어","demo_store","디지털 > 주변기기 > 마우스")}${mall("예시마켓","demo_market","컴퓨터 > 입력장치 > 무선마우스")}</div></div></div></div>
    <div class="prodform_add" ng-show="tabActive==2"><table class="table table-p"><tbody>${[
      row("판매자관리코드"+help("상품을 구분하는 코드입니다."),`<div class="no-padding"><div class="input-group full-width"><span class="input-group-addon"><label class="checkbox-inline"><input type="checkbox">자동생성</label></span>${field("",bind("c_sale_cd"))}${after("중복확인")}</div></div>`,true),
      row("상품명",`${line(`${`<div class="col-xs-8 no-padding"><div class="input-group full-width">${field("",bind("prodall.name")+' name="prodall_name"')}${button("AI 상품명 최적화하기")}${count(17,"100자")}</div>${error("상품명을 입력해주세요.","failed")}</div>`}<div class="fl-r">${button("머리말/꼬리말 템플릿")}</div>`)}${each("상품명")}`,true),
      row("키워드",`<div style="display:flex"><div style="flex:1">${field("",bind("keyword"))}</div><div>${button("키워드 최적화하기")}</div></div>`),
      `<tr>${price("판매가","prodall.sale_price",true)}${price("공급가","prodall.supply_price")}</tr>`,`<tr>${price("원가","prodall.cost_price")}${price("시중가","prodall.street_price")}</tr>`,
      row("쇼핑몰 판매수량",`<div class="input-group">${field("",bind("prodall.cnt"))}<span class="input-group-addon">개</span></div>`,true),
      row("단위 가격",`<div class="no-padding"><span class="text-muted">표시 대상 아님</span> ${button("수정")}</div>`),
      row("옵션설정 (SKU상품 매칭)",`<div class="radio-list">${radios("opt",["옵션 없음","조합형","독립형"],0)}<div class="fl-r">${button("옵션 불러오기")}</div></div><table class="table table-gmp"><tbody><tr><th>SKU코드</th><th>상품명</th><th>출고수량</th></tr><tr><td>${field("DEMO-SKU-01")}</td><td>예시 무선 마우스</td><td>${field("1")}</td></tr></tbody></table>`),
      row("모델명",field("",bind("prodall.market.model_name"))),row("브랜드",field("",bind("prodall.market.brand_name"))),row("제조사",field("",bind("prodall.market.maker_name"))),
      row("추가구매 옵션",`<div class="ml-10">${radios("extra",["없음","있음"],0)}</div>`),
      row("원산지",`${col(2,pick("madein_type","국내","해외"))}${col(2,pick("madein_group","아시아","유럽"))}${col(2,pick("madein_name","중국","베트남"))}`,true),
      row("과세여부",`<div class="no-padding">${pick("tax_type","과세","면세")}</div>`,true),row("HS코드",`<div class="input-group">${field("",bind("hscd"))}${after("검색")}</div>`),
      row("배송비 종류",col(2,pick("ship_price_type","무료","선결제","착불"))+col(2,`<div class="input-group">${field("",bind("ship_price"))}<span class="input-group-addon">원</span></div>`),true),
      row("상품정보제공고시",`<label>공통입력(필수)</label><div class="input-group">${field("",bind("prod_noti_data_new[0].infoName")+" readonly")}${after("입력하기")}</div>`,true),
      row("인증정보",[["인증유형등록","인증유형 등록"],["인증대상아님","인증대상 아님"],["상세설명내등록","상세설명 내 등록"]].map(([v,l])=>`<label class="radio-inline"><input type="radio" name="cert" value="${v}" ${bind("cert_info.cert_type")}>${l}</label>`).join(" ")),
      row("모델번호",field("",bind("prodall.model_no"))),row("사은품",`<div class="input-group">${field("",bind("gift_name"))}<span class="help-inline">0 / 40byte</span></div>`),
    ].join("")}</tbody></table></div>
    <div class="prodform_add" ng-show="tabActive==3"><table class="table table-p"><tbody>${row("이미지",line(`<div class="col-xs-12 default-imgbox">${Array.from({length:6},(_,i)=>`<div class="subimgbox"><div><div class="subimgbox-p ${i?"is-empty":"is-added"}"><div class="thumbnail btn"><img src="${i?upload:photo}" style="width:100%;height:100%"></div></div></div><span>${i?"추가이미지"+i:"대표이미지"}</span></div>`).join("")}</div>`),true)}</tbody></table>
      ${notice("- 미설정한 쇼핑몰은 기본 이미지가 순서대로 등록됩니다.")}${search("쇼핑몰 개별 이미지")}<div class="box-content"><div class="panel"><div class="accordion-control-g"><div class="row p-10"><div class="col-xs-8">가상스토어(demo_store)</div></div></div></div></div></div>
    <div class="prodform_add" ng-show="tabActive==4"><table class="table table-p"><tbody><tr><th><div><div class="ast"></div>상세설명</div><div>${button("머리말/꼬리말 템플릿")}</div></th></tr></tbody></table><textarea class="form-control" rows="8">플토 편집기가 보이는 자리</textarea>${notice("- 미설정한 쇼핑몰은 기본 상세설명이 등록됩니다.")}${search("쇼핑몰 개별 상세설명")}</div>
    <div class="prodform_add" ng-show="tabActive==5">${notice("- 템플릿을 설정하면 쇼핑몰로 보낼 때 저장된 값이 적용됩니다.")}${search("템플릿 그룹")}<div class="box-content"><table class="table table-p"><tbody><tr><th width="20%">쇼핑몰(계정)</th><th>템플릿</th><th width="20%">추가항목</th></tr>
      <tr><td>가상스토어(demo_store)</td><td><div class="input-group">${field("",'ng-model="data.site_list[0].template_name" placeholder="템플릿을 선택하세요"')}${after("상세")}</div></td><td><span class="btn defalut-btn" ng-click="demo()">추가항목 입력</span></td></tr></tbody></table></div></div>
  </div></div></div></div></form></div>`

const tabPane=(n,html,when="")=>`<div class="tab-pane" id="prodform_detail-tabs-${n}" ng-class="{active: tabActive == ${n}}" ${when&&`ng-if="${when}"`}>${html}</div>`
const rows=(...list)=>`<table class="table table-p"><tbody>${list.join("")}</tbody></table>`
const edit="detailType === 'edit'"
const sku=()=>`<div><form id="prodform_detail" name="prodForm" valid-tab="tabActive" onsubmit="return false"><div class="modal-content style_b">
  <div class="modal-header" ng-if="isModal && detailType === 'add'"><h5 class="modal-title">SKU상품 등록</h5><button type="button" class="close">×</button></div>
  <div class="modal-header" ng-if="${edit}"><button type="button" class="close">×</button><h5 class="modal-title">{{prodData.prod_name}}</h5></div>
  <div class="modal-body"><ul class="nav nav-tabs nav-tabs-lg"><li class="active"><a>기본정보</a></li><li class="fl-r"></li></ul><div class="box-content box-content-tabon"><div class="white p-20" ng-class="{}"><div class="tab-content">
    <div class="box-content-p">상품코드</div>
    ${tabPane(0,rows(
      row("SKU상품명",`<div class="input-group">${field("{{prodData.prod_name}}",'name="prod_name"')}${count(9,"150 자")}</div>${error("SKU상품명을 입력해주세요.","failed")}`,true),
      row("매입처(사입처)",line(col(3,select("선택","예시 매입처"))+col(4,button("새로고침")))),
      row("모델명",`<div class="input-group">${field("DEMO-100")}${count(8,"100 byte")}</div>`),row("모델번호",`<div class="input-group half-width">${field()}</div>`),
      row("영문 제조사",`<div class="input-group">${field()}${count(0,"40 byte")}</div>`),row("브랜드/제조사",line(col(3,field("예시브랜드"))+col(3,field("예시제조")))),row("사용 연령",line(col(3,select("선택","성인")))),
      row("속성",`<div ng-if="detailType === 'add'"><div class="p-10">${radios("type",["1개 등록","일괄 등록"],state==="multi"?1:0)}</div><table class="table table-gmp"><tbody><tr><th>속성구분</th><th>속성값</th></tr><tr><td>${select("색상","크기")}</td><td>${field(state==="multi"?"검정, 흰색":"검정")}</td></tr></tbody></table>${state==="multi"?`<div class="mt-10">${button("속성 생성")}</div>`:""}</div><div ng-if="${edit}">${line(col(3,select("색상","크기"))+col(3,field("검정")))}</div>`),
      row("배송처(출고처)",`<div style="width:100%;overflow:auto"><table class="table table-gmp"><tbody><tr>${state==="multi"?"<th>색상</th>":""}<th>SKU코드</th><th>배송처</th><th>실재고</th><th>안전재고</th></tr>${(state==="multi"?["검정","흰색"]:["검정"]).map((name,i)=>`<tr>${state==="multi"?`<td>${name}</td>`:""}<td>${field("DEMO-SKU-0"+(i+1))}</td><td>${select("예시 창고","예시 위탁")}</td><td>${field("120")}</td><td>${field("10")}</td></tr>`).join("")}</tbody></table></div>`,true)))}
    ${tabPane(1,rows(
      row("합포장 여부",`<div class="p-10">${radios("pack",["가능","불가(개별배송)"],0)}</div>`,true),
      row("규격",line(col(3,unit("가로","10"))+col(3,unit("세로","6"))+col(3,unit("높이","4","CM")))+line(col(3,unit("무게","0.2","KG"))+col(3,""))),
      row("입고단위",line(col(3,field("1"))+col(3,select("EA","Box")))),
      row("금액",line(`<div class="no-padding" style="display: flex; justify-content: space-between"><table class="table-gmp-detail"><tbody><tr><th>원가</th><th>공급가</th><th>판매가</th><th>기준통화</th></tr><tr><td>${field("18,000")}</td><td>${field("0")}</td><td>${field("29,000")}</td><td>${select("KRW","USD")}</td></tr></tbody></table><div>${button("원가 템플릿")}</div></div>`))))}
    ${tabPane(2,rows(row("실재고",`<table class="table table-gmp"><tbody><tr><th>배송처</th><th>실재고</th><th>안전재고</th><th>수량</th><th>사유</th></tr><tr><td>예시 창고</td><td>120</td><td>${field("10")}</td><td>${field()}</td><td>${field()}</td></tr></tbody></table>`),
      ...["출고 예정수량","미출고","누적 입고 수량","누적 출고 수량"].map((n,i)=>row(n,field(String(i*3),'readonly')))),edit)}
    ${tabPane(3,rows(row("대표 이미지",line(`<div class="col-xs-2"><img src="${photo}" width="100" height="100"></div><div class="col-xs-10">${button("파일찾기")}<span class="help-block">권장 사이즈 : 1,000 x 1,000 px</span></div>`)),
      row("상세설명",'<textarea class="form-control" rows="6">플토 편집기가 보이는 자리</textarea>'),row("원산지",line(col(3,select("해외","국산"))+col(3,select("아시아","유럽"))+col(3,select("중국","베트남")))),
      row("취급주의 여부",radios("care",["예","아니오"],1)),row("과세여부",select("과세","면세")),row("HS코드",line(col(3,field()))),row("제조일자",line(col(3,field()))),row("유효일자",line(col(3,select("없음","직접입력")))),
      row("상품정보제공고시",select("소형전자(예시)")),row("표준상품코드",line(col(3,select("선택해주세요","GTIN"))+col(3,field()))),row("ISBN 코드",line(col(3,field())))))}
    ${tabPane(6,rows(row("예시 추가항목",`<div class="input-group">${field()}${count(0,"50 byte")}</div>`)))}
    ${tabPane(4,"플토의 메모가 보이는 자리",edit)}${tabPane(5,"플토의 로그가 보이는 자리",edit)}
  </div></div></div></div>
  <div class="modal-footer" ng-if="isModal"><button class="btn btn-primary">{{detailType === 'add' ? '등록하기' : '수정하기'}}</button><button type="button" class="btn btn-default">닫기</button></div></div></form></div>`

const notes=(...list)=>`<ul class="text-box">${list.map(t=>`<li>- ${t}</li>`).join("")}</ul>`
const steps=(title,content)=>`<form onsubmit="return false"><div class="modal-content modal-style"><div class="modal-header"><button type="button" class="close">×</button><h5 class="modal-title">${title}</h5></div>
  <div class="modal-body"><h1>선택한 마스터상품 <span>3건</span>을 쇼핑몰 상품으로 추가합니다.</h1>${notes("추가한 상품은 쇼핑몰 상품 탭에서 확인할 수 있습니다.")}${content}</div>
  <div class="modal-footer"><button type="button" class="btn btn-primary">추가하기</button><button type="button" class="btn btn-default">닫기</button></div></div></form>`
const template=(name,value="")=>`<tr><th>${name}</th><td><div class="row"><div class="col-xs-12"><div class="input-group">${field(value,'placeholder="템플릿을 선택하세요"')}${after("찾기")}</div></div></div></td></tr>`
const part=html=>`<div class="general-prod-add-section">${html}</div>`
const general=()=>steps("쇼핑몰 상품(일반) 추가",part(`<h5>1. 쇼핑몰 계정을 선택하세요.</h5>${notes("선택한 계정에 연동된 상품이 있으면 추가되지 않습니다.")}<table class="table table-p"><tbody><tr><th><div class="ast"></div>쇼핑몰(계정)</th><td><span class="select2-container"><span class="select2-selection--multiple" style="display:block">가상스토어(demo_store)</span></span></td><td>${button("전체해제")}</td></tr></tbody></table>`)+
  (state==="options"?part(`<h5>2. 옵션을 재설정하세요.</h5><div class="pl-20 mb-10">${radios("reset",["마스터상품에서 선택하기","새로 입력하기"],0)}</div><table class="table table-gmp"><tbody><tr><th>선택</th><th>옵션명</th><th>옵션값</th></tr><tr><td><input type="checkbox" checked></td><td>색상</td><td>검정, 흰색</td></tr></tbody></table>`):"")+
  part(`<div class="row"><h5>${state==="options"?3:2}. 템플릿을 선택하세요.</h5>${notes("템플릿은 쇼핑몰별 판매기간, 배송비 정책을 모아둔 판매 정보입니다.",'<span style="color:red">원산지가 원양산이면 스마트스토어를 뺀 쇼핑몰에는 원산지가 반영되지 않습니다.</span>')}</div><div class="col-xs-12 text-right"><div class="col-xs-2">템플릿 그룹 사용</div><div class="col-xs-10" style="display:flex">${select("템플릿 그룹을 선택하세요","예시 그룹")}${button("템플릿 그룹 관리")}</div></div><table class="table table-p"><tbody>${template("가상스토어(demo_store)","예시 무료배송 템플릿")}</tbody></table>`))
const single=()=>steps("쇼핑몰 상품(단일) 추가",`<h5>1. 쇼핑몰 계정 및 카테고리를 선택하세요.</h5>${notes("쇼핑몰(계정)은 1개만 선택할 수 있습니다.",'<span style="color:red">* 선택한 마스터상품 정보로 단일(그룹)상품이 생성됩니다.</span>')}
  <table class="table table-p"><tbody><tr><th><div class="ast"></div>쇼핑몰(계정)</th><td><div class="row"><div class="col-xs-14p">${select(state==="matched"?"가상스토어(demo_store)":"쇼핑몰을 선택하세요","예시마켓(demo_market)")}</div></div></td></tr></tbody></table>
  ${state==="matched"?`<table class="table table-p"><tbody><tr><th>가상스토어(demo_store)</th><td>디지털 > 주변기기 > 마우스 ${button("정보 수정하기")}</td></tr></tbody></table>`:""}
  <h5>2. 옵션을 재설정하세요.</h5>${state==="matched"?`<table class="table table-gmp"><tbody><tr><th>색상</th><th>판매수량</th></tr><tr><td>${field("검정")}</td><td>${field("99")}</td></tr></tbody></table>`:'<ul class="text-box" ng-if="true"><li><span>1번 항목에서 쇼핑몰 및 카테고리를 선택하면 추천 옵션을 확인할 수 있습니다.</span></li></ul>'}
  <h5>3. 템플릿을 선택하세요.</h5>${notes("템플릿은 쇼핑몰별 판매기간, 배송비 정책을 모아둔 판매 정보입니다.")}${state==="matched"?`<table class="table table-p"><tbody>${template("가상스토어(demo_store)")}</tbody></table>`:""}<i id="add_shop"></i>`)

const base=document.createElement("style")
base.textContent=nativeBase+".tab-content>.tab-pane:not(.active){display:none}.select2-container{display:inline-block}"+overlayCss("html")
document.head.append(base)

// 참고 상품. 찾기와 넣기는 실제 코드(bridge/product-reference.ts)가 하고, 플토 응답만 지어낸 값으로 대신한다.
const names=["예시브랜드 M100 무선 마우스 저소음 블랙","예시브랜드 M100 무선 마우스 저소음 화이트","예시브랜드 M200 블루투스 마우스 충전식 블랙","예시브랜드 K87 기계식 키보드 저소음 적축","예시브랜드 P10 마우스패드 대형 블랙"]
const listed=names.flatMap((name,i)=>[
  {sale_no:i+1,ol_shop_no:i*10+1,shop_cd:"Z000",shop_id:"",shop_name:"마스터상품",shop_sale_name:name,c_sale_cd:`DEMO-${i+1}`,sale_img_url:"",template_no:null},
  {sale_no:i+1,ol_shop_no:i*10+2,shop_cd:"D001",shop_id:"demo_store",shop_name:"가상스토어",shop_sale_name:name,c_sale_cd:`DEMO-${i+1}`,sale_img_url:"",template_no:3,template_name:"예시 선결제 3,000원"},
])
const detail=no=>({...listed.find(v=>String(v.ol_shop_no)===String(no)),brand:"예시브랜드",maker:"예시제조",model:"M100",keyword:"무선마우스,저소음,사무용",sale_price:29000,supply_price:0,cost_price:18000,street_price:35000,sale_cnt_limit:999,
  ship_price_type:"선결제",ship_price:3000,madein_type:"해외",madein_group:"아시아",madein_name:"중국",tax_type:"과세",cert_type:"상세설명내등록",opt_type:"옵션없음",sol_cate_no:7,
  prod_noti_data1_new:{infoCode:"DEMO2023",infoName:"소형전자(예시)",infoDetail:{}},sale_img1:photo,detail_desc:'<div style="padding:24px;background:#eef2f5"><h2>소리 없이 누르는 마우스</h2><p>저소음 스위치 · 한 번 충전으로 60일</p></div>'})
const wait=state==="loading"?()=>new Promise(()=>{}):async run=>{await new Promise(done=>setTimeout(done,150));if(state==="failed")throw Error("예시 오류");return {data:{results:run()}}}
const onlineProductModel={
  detail:(cd,account,no)=>wait(()=>detail(no)),
  onlineProductList:query=>query.search_word||query.multi_search_word||state==="empty"?wait(()=>state==="empty"?[]:listed.filter(v=>query.multi_search_word?String(v.sale_no)===query.multi_search_word:(v.shop_sale_name+v.c_sale_cd).toLowerCase().includes(query.search_word.toLowerCase()))):wait(()=>listed),
}
const common={openModal:()=>({result:Promise.resolve({message:"cancel"})})}
const account={sol_no:"demo",user_m_no:scenario}
// 틀을 막아 두어 브라우저 저장소를 쓸 수 없다. 이 화면 안에서만 남는 저장소로 대신한다.
const kept=new Map()
Object.defineProperty(window,"localStorage",{configurable:true,value:{getItem:k=>kept.get(k)??null,setItem:(k,v)=>void kept.set(k,String(v)),removeItem:k=>void kept.delete(k)}})
localStorage.setItem("whui:product-reference-open",state==="folded"?"0":"1")

const watchers=[]
const root={}
const locked=state==="locked"
const scope={
  $root:root,$on(){},$watch:(get,run)=>watchers.push({get,run,last:get()}),$apply:fn=>{fn();digest()},failed:false,
  ...(kind==="register"?{
    tabActive:{info:2,some:2,filled:2,folded:2,loading:2,failed:2,invalid:2,leave:2,image:3,detail:4,shop:5,busy:2}[state]??1,tabDisabled:locked,uid_tooptip_custom:"",flag:{submit:state==="busy"},
    data:{site_list:locked?[]:[{shop_cd:"D001",shop_id:"demo_store"},{shop_cd:"D002",shop_id:"demo_market"}],c_sale_cd:"",keyword:"",hscd:"",gift_name:"",tax_type:"과세",over_delivery:"N",minor:0,prod_condition:"new",
      madein_type:"",madein_group:"",madein_name:"",ship_price_type:"",ship_price:"",cert_info:{},prod_noti_data_new:[],
      prodall:{name:"",cnt:null,sale_price:null,supply_price:"",cost_price:"",street_price:"",model_no:"",market:{model_name:"",brand_name:"",maker_name:""}}},
    categoryCode:locked?"":7,categoryName:locked?"":"예시 마우스",categoryList:{all:[{id:7,name:"예시 마우스"}]},
    async infoLoad(){
      const picked=await common.openModal("xg",{data:{cateList:scope.categoryList}},"LoadCateTemplateCtrl").result
      if(picked.message!=="cancel") Object.assign(scope,{categoryCode:picked.id,categoryName:picked.name,tabDisabled:false})
      if(picked.message!=="cancel") scope.data.site_list=[{shop_cd:"D001",shop_id:"demo_store"},{shop_cd:"D002",shop_id:"demo_market"}]
    },$applyAsync:()=>digest(),
    changeTab:n=>{scope.tabActive=n},validTab:n=>scope.failed&&n===2,
  }:{
    tabActive:0,clickSubmit:false,isModal:state!=="page",detailType:state==="edit"||state==="soldout"?"edit":"add",
    prodData:{prod_name:"예시 무선 마우스",brand:"예시브랜드",sku_cd:"DEMO-SKU-01",stock_status:state==="soldout"?"품절":"정상"},
  }),
}
// 플토(Angular)가 하는 일 가운데 이 양식에 필요한 것만 대신한다.
const read=code=>new Function("scope","with(scope){return ("+code.replaceAll("this","scope")+")}")(scope)
const fill=el=>{
  for(const node of el.querySelectorAll("[ng-if]")) if(!read(node.getAttribute("ng-if"))) node.remove()
  for(const node of el.querySelectorAll("*")) {
    for(const {name,value} of [...node.attributes]) if(value.includes("{{")) node.setAttribute(name,value.replace(/\{\{(.+?)\}\}/g,(_,code)=>read(code)))
    for(const child of node.childNodes) if(child.nodeType===3&&child.nodeValue.includes("{{")) child.nodeValue=child.nodeValue.replace(/\{\{(.+?)\}\}/g,(_,code)=>read(code))
  }
}
const render=()=>{
  for(const el of document.querySelectorAll("[ng-show]")) el.classList.toggle("ng-hide",!read(el.getAttribute("ng-show")))
  for(const el of document.querySelectorAll("[ng-class]")) for(const [name,on] of Object.entries(read(el.getAttribute("ng-class")))) el.classList.toggle(name,!!on)
  for(const el of document.querySelectorAll("[ng-disabled]")) el.disabled=!!read(el.getAttribute("ng-disabled"))
  for(const el of document.querySelectorAll("[ng-model]")) {
    let value;try{value=read(el.getAttribute("ng-model"))}catch{value=""}
    if(el.type==="radio") el.checked=el.value===value
    else if(el!==document.activeElement) el.value=value==null?"":/price|cnt/.test(el.getAttribute("ng-model"))&&value!==""&&!isNaN(value)?Number(value).toLocaleString():value
  }
}
const digest=()=>{watchers.forEach(w=>{const v=w.get();if(v!==w.last){w.last=v;w.run(v)}});render()}

const defaults={transformResponse:[]}
installProductAdd({get:name=>({$http:{defaults},$rootScope:root,commonSVC:common,$q:Promise,userInfo:{user:account},onlineProductModel})[name]},()=>true,e=>{throw e})
const source=(kind==="register"?register:kind==="sku"?sku:state==="general"||state==="options"?general:single)()
const content=defaults.transformResponse[0](source)
if(content===source) throw Error("양식을 구역으로 묶지 못했습니다.")
const page=kind==="register"||state==="page"
const place=document.createElement("div")
if(!page) {
  place.className="modal in"
  place.innerHTML=`<div class="modal-dialog modal-full"><div class="modal-content"></div></div>`
}
;(place.querySelector(".modal-content")??place).innerHTML=content
fill(place)
document.body.append(place)
render()
for(const type of ["input","change"]) place.addEventListener(type,e=>{
  const model=e.target.getAttribute?.("ng-model")
  if(!model||e.target.readOnly) return
  new Function("scope","value","with(scope){"+model+"=value}")(scope,/price|cnt/.test(model)?e.target.value.replaceAll(",",""):e.target.value)
  digest()
})
if(kind==="register"&&["some","filled","invalid","leave"].includes(state)) Object.assign(scope.data.prodall,{name:"예시브랜드 M300 무선 마우스 저소음 그레이",sale_price:"32000"})
render()
// 상품 목록에서 「참고해서 등록」을 누른 것과 같다.
if(kind==="register"&&!["locked","find","empty","search"].includes(state)) openReference(listed[0])
// 업무 탭은 왼쪽 레일 옆에 그려진다. 미리보기에는 레일이 없어 자리만 비워 둔다.
let remember
const top=page?place.querySelector("form"):place
const listen=top.addEventListener
top.addEventListener=function(type,run,...rest){if(type==="focusin")remember??=run;return listen.call(this,type,run,...rest)}
syncDetailDialogs(true,shadowParts)
parent.postMessage({type:"preview-size",height:824},"*")

const submit=()=>{
  scope.failed=true
  const name=place.querySelector("[name=prodall_name],[name=prod_name]")
  name.value=""
  name.classList.add("ng-invalid")
  if(kind==="register") scope.changeTab(2)
  else {scope.clickSubmit=true;place.querySelector("form").dispatchEvent(new Event("submit",{cancelable:true}))}
  digest()
}
setTimeout(()=>{
  if(kind==="register"&&state==="search"){
    const aside=place.querySelector("[data-whui-product-aside]").shadowRoot
    type(aside.querySelector('input[aria-label="참고 상품 찾기"]'),"M100")
  }
  if(state==="invalid") submit()
  if(state==="filled") {
    const press=()=>{
      const button=[...place.querySelector("[data-whui-product-aside]").shadowRoot.querySelectorAll("button")].find(b=>b.textContent.startsWith("빈 항목"))
      if(button) button.click()
      else setTimeout(press,100)
    }
    press()
  }
  if(state==="leave"&&kind==="register") {
    const name=place.querySelector("[name=prodall_name]")
    remember({isTrusted:true,target:name})
    name.value="예시브랜드 M300 무선 마우스 새 이름"
    name.dispatchEvent(new Event("input",{bubbles:true}))
    place.querySelector("[data-whui-product=register] > .modal-header").querySelectorAll("div").forEach(host=>host.shadowRoot?.querySelector("button[aria-label=닫기]")?.click())
  } else if(state==="leave") {
    const name=place.querySelector("[name=prod_name]")
    remember({isTrusted:true,target:name})
    name.value="예시 무선 마우스 새 이름"
    name.dispatchEvent(new Event("input",{bubbles:true}))
    for(const type of ["pointerdown","click"]) place.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,button:0}))
  }
},400)
