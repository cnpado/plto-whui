import { useState } from "react"
import { createRoot } from "react-dom/client"
import { WorkTabs } from "../src/ui/shell/WorkTabs"
import { moveTab } from "../src/ui/shell/work-tabs"

const items = [["신규 주문","128"],["출고관리","7"],["배송관리","0"],["쇼핑몰 상품 관리","2478"],["SKU재고 현황","32160"]]
  .map(([label,tabCount],i)=>({label,tabCount,state:"demo"+i}))
function Demo() {
  const [state,visit] = useState("demo3")
  const [pins,set] = useState(["demo0","demo1","demo2","demo4"])
  const tabs={pins,visit:item=>visit(item.state),move:(a,b)=>set(moveTab(pins,a,b)),
    toggle:id=>set(pins.includes(id)?pins.filter(x=>x!==id):[...pins,id]),visibility:()=>location.reload()}
  return <>
    <aside className="fixed inset-y-0 left-0 w-16 bg-sidebar"/>
    <WorkTabs tabs={tabs} menu={[{key:"demo",title:"가상 업무",items}]} state={state} title="시안"/>
    <div style={{margin:"96px 0 0 88px",fontSize:14,lineHeight:1.8}}>
      <strong>업무 탭 모션 시안</strong>
      <p>탭 위에 마우스를 올렸다가 옆 탭으로 옮겨 보세요. Tab 키로도 확인할 수 있습니다.</p>
      <p>표시된 건수는 예시입니다. 새로고침하면 시안이 초기화됩니다.</p>
    </div>
  </>
}
const host=document.querySelector("main").attachShadow({mode:"open"})
host.append(document.querySelector("#app-css"))
const app=document.createElement("div")
host.append(app)
createRoot(app).render(<Demo/>)
