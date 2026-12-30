import {useContext,useSyncExternalStore} from "react"
import {createRoot} from "react-dom/client"
import {mode,search,source} from "./dispatch-fixture"
import {LoadFailed} from "@/components/ui/load-failed"
import {Checkbox} from "@/components/ui/checkbox"
import {Table,TableBody,TableCell,TableHead,TableHeader,TableRow} from "@/components/ui/table"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {bridgeShadowFocus,PortalContainerContext} from "@/lib/portal"
import {AskHost} from "@/ui/AskHost"
import {NoticeProvider} from "@/components/ui/notice"
import {Dispatch} from "@/ui/Dispatch"
import {DispatchToolbarActions} from "@/ui/DispatchFlow"
import {OrderStatus} from "@/ui/StatusBadge"

const shadow=document.querySelector("main").attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const container=document.createElement("div"),portal=document.createElement("div")
shadow.append(style,container,portal)

// 표는 자리와 탭별 결과를 보기 위한 간단한 표다. 머리말·상태 줄·출고 탭·편집 창은 실제 화면과 같다.
function Orders({grid}) {
  useSyncExternalStore(grid.subscribe,grid.getVersion)
  const actions=useContext(DispatchToolbarActions)
  return <div>
    <div className="flex min-h-11 flex-wrap items-center gap-2 text-table">
      <span className="text-muted-foreground">선택 {grid.selectedIds().length} / <b className="font-semibold text-foreground">{grid.rows.length}</b>건</span>
      <span className="ml-auto flex flex-wrap items-center gap-2">{actions}</span>
    </div>
    {grid.loading?<p className="py-12 text-center text-muted-foreground">주문을 불러오는 중입니다.</p>
      :grid.failure?<LoadFailed className="py-12" reload={grid.failure.reload}>{grid.failure.message}</LoadFailed>
      :!grid.rows.length?<p className="py-12 text-center text-muted-foreground">조건에 맞는 주문이 없습니다.</p>
      :<Table className="text-table">
        <TableHeader><TableRow><TableHead className="w-8"/><TableHead>출고 탭</TableHead><TableHead>주문상태</TableHead><TableHead>법인</TableHead><TableHead>상품명</TableHead></TableRow></TableHeader>
        <TableBody>{grid.rows.map(r=><TableRow key={r.uniq}>
          <TableCell><Checkbox aria-label={r.shop_sale_name+" 선택"} checked={grid.selected.has(r.uniq)} onCheckedChange={()=>grid.toggle(r.uniq)}/></TableCell>
          <TableCell>{r.dispatch_templates}</TableCell><TableCell><OrderStatus status={r.ord_status}/></TableCell>
          <TableCell>{r.corp}</TableCell><TableCell className="font-medium">{r.shop_sale_name}</TableCell>
        </TableRow>)}</TableBody>
      </Table>}
  </div>
}
createRoot(container).render(<PortalContainerContext.Provider value={portal}><NoticeProvider><AskHost/></NoticeProvider>
  <div className="overflow-auto bg-background text-foreground" style={{height:640}}>
    <Dispatch account="demo" source={source} search={search}>
      {(grid,tabs)=><div className="mx-4 mb-2 flex flex-col">{tabs}<Orders grid={grid}/></div>}
    </Dispatch>
  </div>
</PortalContainerContext.Provider>)
parent.postMessage({type:"preview-size",height:664},"*")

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
  const pick=()=>{
    const box=shadow.querySelector("tbody [role=checkbox]")
    if(!box) return requestAnimationFrame(pick)
    box.click()
    if(mode==="excluded") requestAnimationFrame(()=>button("출고대기")?.click())
    if(mode==="returned") requestAnimationFrame(()=>{
      button("CJ KH")?.click()
      requestAnimationFrame(()=>shadow.querySelector('[aria-label="출고 탭"] button')?.click())
    })
  }
  requestAnimationFrame(pick)
}
