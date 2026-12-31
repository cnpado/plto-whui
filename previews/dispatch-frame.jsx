import {mode,search,source} from "./dispatch-fixture"
import {renderPreview,shadow,steps as play} from "./preview-root"
import {EditStore} from "@/bridge/order-edit"
import {AskHost} from "@/ui/AskHost"
import {NoticeProvider} from "@/components/ui/notice"
import {Dispatch} from "@/ui/Dispatch"
import {DispatchWorkspace} from "@/ui/Workspace"

document.documentElement.dataset.whuiShell="on"
const editStore=new EditStore("demo:dispatch:drafts")
renderPreview(<NoticeProvider><AskHost/>
  <div className="flex flex-col bg-background text-foreground" style={{height:720}}>
    <Dispatch account="demo" source={source} search={search}>
      {(grid,tabs)=><div className="mx-4 mb-2 flex min-h-0 flex-1 flex-col overflow-hidden">
        {tabs}
        <div className="min-h-0 flex-1"><DispatchWorkspace grid={grid} editStore={editStore} search={search}/></div>
      </div>}
    </Dispatch>
  </div>
</NoticeProvider>,744)

const button=text=>Array.from(shadow.querySelectorAll("button")).find(b=>(b.getAttribute("aria-label")??b.textContent).startsWith(text))
const change="CJ KH 탭 수정"
const steps={add:["탭 추가"],edit:[change],conditions:[change],"edit-overlap":[change],leave:[change],bundle:["로젠 프린터 탭 수정"],invalid:["탭 추가"],delete:["CJ KH 탭 삭제"],status:["출고대기"],unsaved:["CJ KH"]}[mode]
if(steps) setTimeout(()=>steps.forEach(text=>button(text)?.click()),500)
// 창이 열린 뒤 이어서 누른다. 저장은 빈 채로, 닫기는 값을 바꾼 채로 누른다.
const inDialog=text=>{
  const found=Array.from(shadow.querySelectorAll("dialog button")).find(b=>(b.getAttribute("aria-label")??b.textContent)===text)
  found?.click()
  return !!found
}
const follow={invalid:["추가"],leave:["IP","닫기"]}[mode]
if(follow) {
  const timer=setInterval(()=>{
    // 주문을 불러와 버튼이 생길 때까지 기다린다.
    if(!inDialog(follow[0])) return
    follow.shift()
    if(!follow.length) clearInterval(timer)
  },400)
}
if(["work","excluded","returned"].includes(mode)) {
  let attempts=0
  const pick=()=>{
    const box=shadow.querySelector("tbody [role=checkbox]")
    if(!box && ++attempts<180) return requestAnimationFrame(pick)
    if(!box) throw Error("출고 표의 선택 칸을 찾지 못했습니다.")
    box.click()
    if(mode==="excluded") requestAnimationFrame(()=>button("출고대기")?.click())
    if(mode==="returned") requestAnimationFrame(()=>{
      button("CJ KH")?.click()
      requestAnimationFrame(()=>shadow.querySelector('[aria-label="출고 탭"] button')?.click())
    })
  }
  requestAnimationFrame(pick)
}
if(mode==="across-pages")void play([
  [()=>shadow.querySelector("tbody [role=checkbox]")],
  ["다음 페이지"],
  [()=>shadow.querySelector('tbody [data-cell^="1021|"]')?.closest("tr")?.querySelector('[role="checkbox"]')],
])
const pick=id=>[()=>shadow.querySelector('tbody [data-cell^="'+id+'|"]')?.closest("tr")?.querySelector('[role="checkbox"]')]
if(mode==="mixed-work")void play([pick(1004)])
if(mode==="invoice-sent")void play([pick(1012)])
if(mode.startsWith("check-"))void play([pick(1001),pick(1002),["선택 상태 갱신"]])
if(mode.startsWith("stages-")){
  const actions=[pick(1001),pick(1002),pick(1007)]
  if(mode!=="stages-selected")actions.push([()=>shadow.querySelector('[aria-label="선택한 주문 상태"] button')])
  if(mode==="stages-back")actions.push(["전체 상태 보기"])
  void play(actions)
}
