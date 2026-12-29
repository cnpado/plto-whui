// 이미지 드로어 미리보기의 가상 머리말·꼬리말 템플릿. 플토에는 아무것도 보내지 않는다.
import {imageTag} from "@/lib/detail-image"
import {wait} from "./image-library-fixture.js"

export function createTemplates(scenario,images) {
  const tag=name=>{const i=images.find(i=>i.name===name);return `<p>${imageTag(i.url,i.width)}</p>`}
  const list=[
    {no:101,name:"기본 배송·교환 안내",type:"기타",header:tag("예시브랜드 브랜드 소개"),footer:tag("배송 안내")+tag("교환·반품 안내"),applied:128},
    {no:102,name:"신정 휴무 안내",type:"공지사항",header:tag("신정 휴무 안내"),footer:tag("배송 안내"),applied:37},
    {no:103,name:"추석 배송 지연",type:"배송지연",header:tag("추석 배송 안내"),footer:"",applied:0},
    {no:104,name:"글로 적은 문의 안내",type:"기타",header:"",footer:"<p><strong>문의 안내</strong><br>평일 오전 9시부터 오후 6시까지 답변합니다.</p>",applied:12},
    {no:105,name:"신학기 할인",type:"이벤트",header:tag("신학기 할인"),footer:tag("교환·반품 안내"),applied:7},
  ]
  // 마스터 상품: 연결된 쇼핑몰 상품 13개의 템플릿
  const master={"t-master":[],"t-master-dialog":[],"t-master-pick":[],"t-master-confirm":[],"t-master-applying":[],"t-master-failed":[],"t-master-all":Array(13).fill(101),
    "t-master-some":Array(5).fill(101),"t-master-mixed":[101,101,101,102,102],"t-master-change":[101,101,101,102,102],"t-master-release":[101,101,101,102,102]}[scenario]
  const linked=scenario==="t-master-noshop"?[]:master&&Array.from({length:13},(_,i)=>({id:String(i),template:master[i]??null,name:""}))
  const uniform=linked?.length&&linked.every(p=>p.template===linked[0].template)?linked[0].template:null
  const no=linked?uniform:["t-none","t-first"].includes(scenario)?null:scenario==="t-deleted"?999:101
  let view={status:scenario==="t-loading"?"loading":scenario==="t-error"?"error":"ready",message:"플토에서 템플릿을 불러오지 못했습니다.",list:[],chosen:no,saved:no,...(linked&&{linked})}
  if(view.status==="ready") view.list=list
  const listeners=new Set(),set=next=>{view={...view,...next};listeners.forEach(l=>l())}
  return {
    ...(linked&&{async apply(no){
      await wait(scenario==="t-master-applying"?1e9:500)
      if(scenario==="t-master-failed") throw Error("플토가 적용하지 못했습니다. 잠시 후 다시 시도해 주세요.")
      set({linked:view.linked.map(p=>({...p,template:no})),chosen:no,saved:no})
    }}),
    subscribe:l=>{listeners.add(l);return()=>listeners.delete(l)},view:()=>view,
    reload(){set({status:"loading"});setTimeout(()=>set({status:"ready",list}),700)},
    async read(no){
      if(scenario==="t-reading") await new Promise(()=>{})
      if(scenario==="t-unread") throw Error("플토에서 템플릿 내용을 불러오지 못했습니다.")
      return list.find(t=>t.no===no)
    },
    choose:chosen=>set({chosen}),
    async save(no,draft){
      await wait(scenario==="t-saving"?1e9:500)
      if(scenario==="t-conflict") throw Error("편집하는 동안 다른 곳에서 이 템플릿을 고쳤습니다. 새 템플릿으로 저장하거나, 취소하고 다시 열어 주세요.")
      if(scenario==="t-failed") throw Error("플토가 템플릿을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.")
      const saved=no??Math.max(...view.list.map(t=>t.no))+1
      set({list:no===null?[...view.list,{...draft,no:saved,applied:0}]:view.list.map(t=>t.no===no?{...t,...draft}:t)})
      return saved
    },
  }
}
