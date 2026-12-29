// 이미지 드로어 미리보기의 가상 머리말·꼬리말 템플릿. 플토에는 아무것도 보내지 않는다.
import {imageTag} from "@/lib/detail-image"

export function createTemplates(scenario,images,onEdit) {
  const tag=name=>{const i=images.find(i=>i.name===name);return `<p>${imageTag(i.url,i.width)}</p>`}
  const list=[
    {no:101,name:"기본 배송·교환 안내",type:"기타",header:tag("예시브랜드 브랜드 소개"),footer:tag("배송 안내")+tag("교환·반품 안내"),applied:128},
    {no:102,name:"신정 휴무 안내",type:"공지사항",header:tag("신정 휴무 안내"),footer:tag("배송 안내"),applied:37},
    {no:103,name:"추석 배송 지연",type:"배송지연",header:tag("추석 배송 안내"),footer:"",applied:0},
    {no:104,name:"글로 적은 문의 안내",type:"기타",header:"",footer:"<p><strong>문의 안내</strong><br>평일 오전 9시부터 오후 6시까지 답변합니다.</p>",applied:12},
    {no:105,name:"신학기 할인",type:"이벤트",header:tag("신학기 할인"),footer:tag("교환·반품 안내"),applied:7},
  ]
  const no=["notemplate","templatelist"].includes(scenario)?null:scenario==="headeronly"?103:scenario==="deleted"?999:101
  let view={status:scenario==="templateloading"?"loading":scenario==="templateerror"?"error":"ready",message:"플토에서 템플릿을 불러오지 못했습니다.",list:[],chosen:no,saved:no}
  if(view.status==="ready") view.list=list
  const listeners=new Set(),set=next=>{view={...view,...next};listeners.forEach(l=>l())}
  return {
    subscribe:l=>{listeners.add(l);return()=>listeners.delete(l)},view:()=>view,
    reload(){set({status:"loading"});setTimeout(()=>set({status:"ready",list}),700)},
    choose:chosen=>set({chosen}),edit:onEdit,
  }
}
