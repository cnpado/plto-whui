// 이미지 보관함과 드로어 미리보기가 함께 쓰는 가상 보관함. 서버에는 아무것도 보내지 않는다.
import {defaultPurpose} from "@/lib/image-library"

// 브랜드, 상품, 사람은 모두 지어낸 이름이다.
export const wait=ms=>new Promise(done=>setTimeout(done,ms))
const at=(month,day)=>new Date(2026,month-1,day).getTime()
export const draw=(title,lines,w,h,color,ink="#ffffff")=>"data:image/svg+xml,"+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${color}"/><g font-family="sans-serif" text-anchor="middle" fill="${ink}"><text x="${w/2}" y="${Math.min(h*.45,260)}" font-size="${w/11}" font-weight="700">${title}</text>${lines.map((l,i)=>`<text x="${w/2}" y="${Math.min(h*.45,260)+w/11*(i+1.1)}" font-size="${w/20}" opacity=".85">${l}</text>`).join("")}</g>${h>1200?Array.from({length:5},(_,i)=>`<rect x="${w*.1}" y="${560+i*340}" width="${w*.8}" height="260" rx="16" fill="${ink}" opacity=".18"/>`).join(""):""}</svg>`)
let n=0
const image=(name,purpose,brand,product,w,h,color,extra={},lines=[])=>({id:"i"+ ++n,url:draw(name,lines,w,h,color,extra.ink),name,purpose,brand,product,width:w,height:h,added:at(12,1+n%26),by:["박예시","최가상"][n%2],used:0,...extra})
export const PEN={brand:"가람",product:"가람 저소음 볼펜 0.5mm",short:"저소음 볼펜",kind:"필기구",guide:["볼펜 심 굵기 비교표","0.3 · 0.5 · 0.7 · 1.0mm"],use:"필기 예시"}
export const samples=t=>{n=0;return [
  image("배송 안내","shipping","","",860,520,"#334155",{used:128,lastUsed:at(12,28),shared:{version:3,at:at(12,1),by:"박예시",previous:[{version:2,at:at(9,2),by:"박예시",url:draw("배송 안내",["평일 오후 1시 이전 주문 당일 출고"],860,520,"#57534e"),width:860,height:520},{version:1,at:at(3,11),by:"최가상",url:draw("배송 안내",[],860,460,"#78716c"),width:860,height:460}]}},["평일 오후 2시 이전 주문 당일 출고"]),
  image("교환·반품 안내","shipping","","",860,520,"#475569",{used:121,lastUsed:at(12,27)},["받은 날부터 7일 이내"]),
  image("제주·도서산간 추가 배송비","shipping","","",860,420,"#64748b",{used:34,lastUsed:at(12,20)}),
  image("신정 휴무 안내","notice","","",860,360,"#b45309",{used:18,lastUsed:at(12,26)},["1월 1일 배송 없음"]),
  image("추석 배송 안내","notice","","",860,360,"#92400e",{used:41,lastUsed:at(9,18)}),
  image("신학기 할인","notice",t.brand,"",860,360,"#be185d",{used:7,lastUsed:at(2,20)}),
  image(t.brand+" 브랜드 소개","brand",t.brand,"",860,900,"#0f766e",{used:26,lastUsed:at(12,24)},["1978년부터 만든 "+t.kind]),
  image("나래 브랜드 소개","brand","나래","",860,900,"#4338ca",{used:15,lastUsed:at(12,11)}),
  image("다온 브랜드 소개","brand","다온","",860,900,"#7c2d12",{used:9,lastUsed:at(11,30)}),
  image("KC 인증 · "+t.kind,"cert",t.brand,"",860,480,"#e2e8f0",{ink:"#1e293b",used:22,lastUsed:at(12,23)}),
  image("원산지 대한민국","cert","","",860,240,"#dbeafe",{ink:"#1e3a8a",used:63,lastUsed:at(12,25)}),
  image(t.guide[0],"guide",t.brand,"",860,640,"#fef3c7",{ink:"#78350f",used:14,lastUsed:at(12,22)},[t.guide[1]]),
  image("노트 크기표","guide","나래","",860,640,"#dcfce7",{ink:"#14532d",used:6,lastUsed:at(12,3)}),
  image(t.short+" 상세","detail",t.brand,t.product,860,2400,"#134e4a",{used:3,lastUsed:at(12,21)},["딸깍 소리를 줄인 구조"]),
  image(t.short+" 색상표","detail",t.brand,t.product,860,1300,"#155e75",{used:2,lastUsed:at(12,19)},["검정 · 파랑 · 빨강"]),
  image("무지 노트 상세","detail","나래","나래 무지 노트 A5",860,2200,"#3730a3",{used:1,lastUsed:at(12,2)}),
  image(t.short+" 대표","thumbnail",t.brand,t.product,1000,1000,"#0d9488",{used:2,lastUsed:at(12,18)}),
  image(t.short+" 3색 묶음","thumbnail",t.brand,t.product,1000,1000,"#0891b2",{used:1,lastUsed:at(12,17)}),
  image(t.short+" "+t.use,"thumbnail",t.brand,t.product,1000,1000,"#0369a1",{used:1,lastUsed:at(12,16)}),
  image(t.brand+" 정품 로고","thumbnail",t.brand,"",1000,1000,"#f1f5f9",{ink:"#0f766e",used:8,lastUsed:at(12,12)}),
  image("무지 노트 대표","thumbnail","나래","나래 무지 노트 A5",1000,1000,"#6366f1",{used:1,lastUsed:at(12,2)}),
  image("IMG_2093",null,"","",860,700,"#a8a29e"),
  image("상단_최종_수정2",null,"","",860,500,"#78716c"),
  image("KakaoTalk_1204",null,"","",860,1500,"#57534e"),
  image("2025 휴무 안내","notice","","",860,360,"#a16207",{hidden:true,used:30,lastUsed:at(1,2)}),
]}

export const file=name=>new File(["x"],name,{type:"image/jpeg"})
const read=file=>new Promise((done,fail)=>{const r=new FileReader();r.onload=()=>done(r.result);r.onerror=()=>fail(Error("이미지를 읽지 못했습니다."));r.readAsDataURL(file)})
/** 실제 보관함과 같은 모양의 가상 보관함. add는 고른 파일을 이 화면에서만 읽어 보관함에 넣는다. */
export function createLibrary({context,unsaved=false,reach="soon",overwrite="",...start}) {
  let view={status:"ready",message:"메모 서버에 연결하지 못했습니다. 계속되면 관리자에게 알리세요.",images:[],sets:[],fresh:[],canReplace:true,...start}
  const listeners=new Set()
  const set=next=>{view={...view,...next};listeners.forEach(l=>l())}
  const edit=(ids,change)=>set({images:view.images.map(i=>ids.includes(i.id)?{...i,...change(i)}:i)})
  const next=(image,url)=>({url,shared:{version:(image.shared?.version??1)+1,at:Date.now(),by:"나",previous:[{version:image.shared?.version??1,at:image.shared?.at??image.added,by:image.shared?.by??image.by,url:image.url,width:image.width,height:image.height},...image.shared?.previous??[]]}})
  return {
    subscribe:l=>{listeners.add(l);return()=>listeners.delete(l)},
    view:()=>view,
    reload:()=>{set({status:"loading"});setTimeout(()=>set({status:"ready"}),700)},
    async update(ids,patch){await wait(200);if(unsaved)throw Error("메모 서버에 저장하지 못했습니다. 잠시 후 다시 시도하세요.");edit(ids,()=>patch)},
    async saveSet(name,images){await wait(300);set({sets:[...view.sets,{id:"s"+Date.now(),name,images}]})},
    async removeSet(id){await wait(200);set({sets:view.sets.filter(s=>s.id!==id)})},
    async replace(id,file){
      const url=await read(file)
      await wait(overwrite==="busy"?1e9:500)
      if(overwrite==="failed") throw Error("이미지를 덮어쓰지 못했습니다. 연결을 확인하고 다시 시도하세요.")
      edit([id],i=>next(i,url))
      return reach
    },
    async restore(id,version){await wait(500);edit([id],i=>next(i,i.shared.previous.find(p=>p.version===version).url??i.url));return reach},
    async add(file) {
      if(file.name==="너무 큰 이미지.jpg") throw Error("이미지는 10MB까지 넣을 수 있습니다.")
      await wait(400)
      const sample=file.size<2,name=file.name.replace(/\.\w+$/,"")
      const url=sample?draw(name,[],860,600,"#1d4ed8"):await read(file)
      const size=sample?{width:860,height:600}:await new Promise(done=>{const el=new Image();el.onload=()=>done({width:el.naturalWidth,height:el.naturalHeight});el.onerror=()=>done({width:0,height:0});el.src=url})
      const purpose=defaultPurpose(context.place)
      const added={id:"new"+ ++n,url,name,purpose,brand:purpose?context.brand??"":"",product:purpose?context.product??"":"",...size,added:Date.now(),by:"나",used:0}
      set({images:[added,...view.images],fresh:[...view.fresh,added.id]})
      return added
    },
  }
}
