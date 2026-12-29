import {useState,useEffect,useRef} from "react"
import {ShoppingBasket,MessageCircleQuestionMark,Warehouse,Package2,ChartPie,Wallet,Database,Logs,Settings,CreditCard,LayoutGrid,X,Search,BookOpen,ChevronDown,Check,ArrowRight} from "../../src/components/icons"
import {pages,sections,pattern} from "./catalog"
import {Workspace} from "./Workspace"

const icons=[ShoppingBasket,MessageCircleQuestionMark,Warehouse,Package2,ChartPie,Wallet,Database,Logs,Settings,CreditCard]
const home=["작업 관리","문의 관리","템플릿 관리","쇼핑몰 상품 관리","주문 SKU상품 매칭","정산 현황"]
export function App({initial="작업 관리"}){
  const [name,setName]=useState(initial)
  const [tabs,setTabs]=useState([...new Set([...home,initial])])
  const [nav,menu]=useState("")
  const [word,find]=useState("")
  const [dialog,modal]=useState(null)
  const [feedback,record]=useState({})
  const [visited,visit]=useState([initial])
  const p=pages.find(x=>x.name===name)
  const ref=useRef()
  function open(target){
    setName(target); menu("");find("");modal(null)
    setTabs(list=>list.includes(target)?list:[...list,target])
    visit(v=>[...v.filter(t=>t!==target),target].slice(-6))
  }
  function choose(s){find("");menu(nav===s?"":s)}
  function show(title,body,items){modal({title,body,items})}
  useEffect(()=>{
    ref.current?.querySelector(".active")?.scrollIntoView({block:"nearest",inline:"nearest"})
    const key=e=>{
      if(e.key==="Escape"){menu("");modal(null)}
      if(e.ctrlKey&&e.key.toLowerCase()==="k"){e.preventDefault();choose("전체 화면")}
    }
    document.addEventListener("keydown",key)
    return ()=>document.removeEventListener("keydown",key)
  },[name,nav])
  const [keep,extra]=pattern(p)
  const all=nav==="전체 화면"
  return <div id="shell">
    <nav>
      <button className="brand" title="전체 화면 (Ctrl+K)" onClick={()=>choose("전체 화면")}><LayoutGrid/>전체</button>
      {sections.map((s,i)=>{const Icon=icons[i];return <button key={s} onClick={()=>choose(s)} className={(s===p.section?"active ":"")+(i===6?"bottom":"")}><Icon/>{s}</button>})}
    </nav>
    <main>
      <header className="top line">
        <div className="tabs line" ref={ref}>{tabs.map(t=><div className={"line tab "+(t===name?"active":"")} key={t}>
          <button onClick={()=>open(t)}>{t}</button>
          {tabs.length>1&&<button aria-label={t+" 닫기"} onClick={()=>{
            const left=tabs.filter(x=>x!==t)
            setTabs(left);visit(v=>v.filter(x=>x!==t))
            if(t===name)open(left[Math.max(0,tabs.indexOf(t)-1)])
          }}><X/></button>}
        </div>)}</div>
        <button className="all" onClick={()=>choose("전체 화면")} title="전체 화면"><ChevronDown/></button>
        <span className="sample">가상 시안</span>
        <button className="notes" onClick={()=>modal({note:true,title:p.name})}><BookOpen/>설계 메모</button>
      </header>
      {visited.map(t=><article key={t} hidden={t!==name}><Workspace p={pages.find(x=>x.name===t)} show={show}/></article>)}
    </main>
    {nav&&<div className="veil" onMouseDown={e=>{if(e.target===e.currentTarget)menu("")}}>
      <div className={"drawer "+(all?"directory":"")}>
        <div className="line spread"><h2>{nav} {all&&<span className="dim">{pages.length}</span>}</h2><button aria-label="닫기" onClick={()=>menu("")}><X/></button></div>
        <label className="line"><Search/><input autoFocus type="search" placeholder="화면 찾기" value={word} onChange={e=>find(e.target.value)}/></label>
        <div className="directoryList">
          {sections.filter(s=>all||word||nav===s).map(s=>{
            const links=pages.filter(x=>x.section===s&&(s+x.name).toLowerCase().includes(word.trim().toLowerCase()))
            return links.length>0&&<div className="links" key={s}><strong>{s}</strong>{links.map(x=><button key={x.name} className={name===x.name?"active":""} onClick={()=>open(x.name)}>{x.name}{name===x.name&&<Check/>}</button>)}</div>
          })}
          {!pages.some(x=>(x.section+x.name).toLowerCase().includes(word.trim().toLowerCase()))&&<p>일치하는 화면이 없습니다.</p>}
        </div>
        {!all&&<button className="wide outline" onClick={()=>choose("전체 화면")}><LayoutGrid/>전체 화면 보기</button>}
      </div>
    </div>}
    {dialog&&<div className="shade" onMouseDown={e=>{if(e.currentTarget===e.target)modal(null)}}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={dialog.title}>
        <div className="line spread"><h2>{dialog.title}</h2><button autoFocus aria-label="닫기" onClick={()=>modal(null)}><X/></button></div>
        {dialog.note?<><span className="sample">{p.basis}</span>
          <section><h3>유지</h3><p>{keep}</p></section>
          <section><h3>변경 제안</h3><p>{p.note}</p>{extra!==p.note&&<p>{extra}</p>}</section>
          <section><h3>검토할 점</h3><p>{({
            work:"처리 내역을 행 선택과 동시에 열까요? 실패 건만 먼저 표시할까요?",
            inquiry:"유형별 탭과 미답변 필터를 함께 둘까요? 답변 작성도 패널에서 진행할까요?",
            template:"계정별 그룹으로 유지할까요? 그룹 복사와 삭제를 더보기 메뉴에 둘까요?",
            match:"후보를 비교하는 동안 원본 목록과 선택을 유지할까요?",
            order:"단계별 상태 탭과 우측 요약의 우선순위가 적절한가요?",
            product:"마스터 행의 가격과 계정별 가격을 함께 비교하기 편한가요?",
            config:"개인 설정과 전체 설정의 구분이 충분한가요?",
          })[p.kind]||"목록의 기본 열과 상세 영역을 나눈 기준이 실제 확인 순서에 맞나요?"}</p></section>
          <textarea aria-label="검토 의견" style={{height:76}} placeholder="남길 기능이나 바꾸고 싶은 점을 적어 두세요." value={feedback[name]||""} onChange={e=>record({...feedback,[name]:e.target.value})}/>
          <small>의견은 이 창에서만 유지됩니다. 새로고침하면 사라집니다.</small>
          {Object.values(feedback).some(Boolean)&&<button className="outline wide" onClick={()=>modal({title:"검토 의견 모아보기",feedback:true})}>검토 의견 모아보기</button>}
          <small>모든 값은 예시입니다. 저장·전송·삭제는 실행되지 않습니다.</small>
          <button className="primary wide" onClick={()=>open(pages[(pages.indexOf(p)+1)%pages.length].name)}>다음 화면 검토 <ArrowRight/></button>
        </>:dialog.feedback?<><p>목록을 복사해 의견을 전달할 수 있습니다.</p><textarea readOnly style={{height:280}} onFocus={e=>e.target.select()} aria-label="전체 검토 의견" value={Object.entries(feedback).filter(([,text])=>text.trim()).map(([key,text])=>"["+key+"] "+text).join("\n\n")}/><button className="wide outline" onClick={()=>modal({note:true,title:p.name})}>다시 검토하기</button></>:<><p>{dialog.body}</p>{dialog.items?.map(item=><button className="wide outline" key={item} disabled>{item}</button>)}</>}
      </div>
    </div>}
  </div>
}
