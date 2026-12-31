// 상품 수정 창 미리보기의 가상 연결. 플토와 메모 서버에는 아무것도 보내지 않는다.
export const injector=()=>null,openErpTab=()=>null,memoIdentity=()=>null,currentState=()=>"online.product.list"
export const request=async()=>({}),register=async()=>{},connectOrder=async()=>{},connectTeamServer=async()=>{throw Error("미리보기")}
export const currentDetail=()=>undefined,modalTarget=()=>undefined
export const imageServer=()=>new Promise(()=>{}),imageRequest=async()=>({}),measureImage=async()=>({width:0,height:0}),uploadDetailImage=async()=>{throw Error("미리보기에서는 이미지를 올리지 않습니다.")}
export class SessionExpired extends Error {}
export class ErpSearch {}
export const COLUMN_EDITS={},EDIT_FIELDS={},editTargets=()=>[],validate=()=>null,editBlockReason=()=>null
export const cleanText=v=>String(v??""),htmlToText=v=>String(v??""),labelOf=()=>"",textOf=()=>"",toneOf=()=>undefined,parseTemplate=()=>[]
export const samePhone=()=>false,automaticOrder=()=>null,checkAccount=()=>{},lookup=async()=>[],saveMessage=async()=>{}
export const canDismiss=()=>false,recentHistory=()=>[],recentNotes=()=>[],consultationReceipt=()=>""
export const changeErpMemo=async()=>{},loadErpMemos=async()=>[],memoActions=()=>({})
