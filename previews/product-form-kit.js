// 상품 수정 창과 상품 등록 화면 미리보기가 함께 쓰는 플토 양식 조각과 기본 스타일
import {bridgeShadowFocus} from "@/lib/portal"
import {installScrollbars} from "@/lib/overlay-scrollbars"

export const field=(value="",attrs="")=>`<input type="text" class="form-control" value="${value}" ${attrs}>`
export const button=(label,attrs="")=>`<button type="button" class="btn btn-default" ng-click="demo()" ${attrs}>${label}</button>`
export const after=label=>`<span class="input-group-btn">${button(label)}</span>`
export const help=text=>` <span class="fl-r" data-original-title="${text}"><i class="icon-help"></i></span>`
export const row=(name,cell,must)=>`<tr><th>${must?'<div class="ast"></div>':""}${name}</th><td colspan="3">${cell}</td></tr>`
export const money=(name,value,must)=>`<th>${must?'<div class="ast"></div>':""}${name}</th><td><div class="input-group"><span class="input-group-addon">KRW</span>${field(value)}</div></td>`
export const radios=(name,labels,on)=>labels.map((l,i)=>`<label class="radio-inline"><input type="radio" name="${name}" ${i===on?"checked":""}>${l}</label>`).join(" ")
export const select=(...items)=>`<select class="form-control full-width">${items.map(i=>`<option>${i}</option>`).join("")}</select>`

// 플토가 원래 가진 기본 스타일. 실제 창에서 잰 값이며, 새 화면이 따로 정하지 않은 것만 둔다.
export const nativeBase=`*{box-sizing:border-box}html,body{height:100%;margin:0}.ng-hide{display:none!important}.modal{position:fixed;inset:0;overflow:hidden}.modal-dialog{position:relative}
.modal table{width:100%;border-collapse:collapse}.modal th{text-align:left}.modal-header,.modal-footer{display:flex;align-items:center}.modal-body{font-size:14px;line-height:1.54}.form-control{display:block;width:100%;padding:7px 12px;font-family:inherit}
.btn{padding:7px 12px;border:1px solid transparent}.table-gmp th,.table-gmp td{text-align:center;font-size:13px}.table-gmp>tbody>tr>td{vertical-align:middle}.input-group{display:table;border-collapse:separate;width:100%}.input-group-btn{display:table-cell;white-space:nowrap;vertical-align:middle}
.input-group>.form-control{display:table-cell}.radio-inline,.checkbox-inline{display:inline-block;margin:0;font-size:13px;line-height:24px}.text-muted{font-size:13px}.help-block,.help-inline{display:block;color:#777;font-size:13px;line-height:20px}.help-block{margin:7px 0}.fl-r{float:right}.mb-5{margin-bottom:5px}
.subimgbox{display:inline-block;width:100px;margin:0 8px 8px 0;text-align:center;vertical-align:top}.subimgbox-p{height:90px;margin-bottom:4px}.subimgbox .thumbnail{display:block;width:100px;height:90px;padding:4px}[hidden]{display:none!important}[data-whui-replaced]{display:none!important}`

export const shadowParts=el=>{
  const shadow=el.attachShadow({mode:"open"})
  installScrollbars(shadow)
  bridgeShadowFocus(shadow)
  const style=document.createElement("style")
  style.textContent=document.querySelector("#production").textContent
  const container=document.createElement("div"),portal=document.createElement("div")
  shadow.append(style,container,portal)
  return {container,portal}
}
