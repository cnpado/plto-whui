// 상품 수정 창 미리보기의 가상 연결. 플토와 메모 서버에는 아무것도 보내지 않는다.
export const injector=()=>null,openErpTab=()=>null,memoIdentity=()=>null,currentState=()=>"online.product.list"
export const request=async()=>({}),register=async()=>{},connectOrder=async()=>{},connectTeamServer=async()=>{throw Error("미리보기")}
// 상품 상세를 연 행과 메모·로그의 응답만 제공한다. 실제 탭, 패널, 조회와 등록 흐름은 유지한다.
const targetRow = {uid:"sample-product",isSelected:true,entity:{
  ol_shop_no:7,sol_no:9,memo_yn:1,memo_complete_yn:0,
  shop_sale_name:"주방 수납용기",shop_name:"예시몰",sku_cd:"SAMPLE-007",
}}
const notes = [{no:1,writer:"7",author:"예시 담당자",created:"2026-12-30 10:00:00",modified:"",status:"등록",
  content:"새 포장 사진을 등록한 뒤 확인해 주세요."}]
const grid = {
  subscribe:()=>()=>{},getVersion:()=>0,refreshedAt:1,stillAttached:()=>true,
  snapshot:()=>({loading:false,rows:[targetRow]}),
  templateButton:()=>({disabled:false}),
  loadLogs:async()=>[{wm_name:"예시 담당자",wdate:"2026-12-30 09:50:00",content:"상품명을 수정했습니다."}],
  loadMemos:async()=>notes.slice(),
  memoActions:()=>({edit:false,delete:false,toggle:false}),
  async addMemo(id,content,code){
    if(id!==7||code!=="ol_shop_no")throw Error("잘못된 예시 대상")
    notes.push({...notes[0],no:notes.length+1,content,created:"2026-12-30 11:00:00"})
  },
}
const target = {grid,row:targetRow,code:"ol_shop_no",id:"7",solution:9}
export const currentDetail=value=>value===target
export const modalTarget=()=>/^#(memo|log)$/.test(location.hash)?target:undefined
export const imageServer=()=>new Promise(()=>{}),imageRequest=async()=>({}),measureImage=async()=>({width:0,height:0}),uploadDetailImage=async()=>{throw Error("미리보기에서는 이미지를 올리지 않습니다.")}
export class SessionExpired extends Error {}
export class ErpSearch {}
export const COLUMN_EDITS={},EDIT_FIELDS={},editTargets=()=>[],validate=()=>null,editBlockReason=()=>null
export const cleanText=v=>String(v??""),htmlToText=v=>String(v??""),labelOf=()=>"",textOf=()=>"",toneOf=()=>undefined,parseTemplate=()=>[]
export const samePhone=()=>false,automaticOrder=()=>null,checkAccount=()=>{},lookup=async()=>[],saveMessage=async()=>{}
export const canDismiss=()=>false,recentHistory=()=>[],recentNotes=()=>[],consultationReceipt=()=>""
export const changeErpMemo=async()=>{},loadErpMemos=async()=>[],memoActions=()=>({})
export const refreshImage=()=>{}
