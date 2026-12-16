import {useState,useMemo,useEffect,useRef} from "react"
import {ArrowDown,ArrowUp,ArrowUpDown,Search,PanelRightOpen,PanelRightClose,RefreshCw,ChevronDown,ChevronUp,Folder,MoreHorizontal,ChevronLeft,ChevronRight,SlidersHorizontal,Check,RotateCcw,Clock3,ChevronsUp,ChevronsDown} from "lucide-react"
import {dataset} from "./records"
import {Badge,Detail} from "./detail"
import {money} from "./catalog"

const compare=(a,b)=>String(a).localeCompare(String(b),"ko",{numeric:true})
const numeric=/금액|수량|가용|재고|입금액|수수료|공제액|예정액|차액|매출|클릭|변동|건수|세트 수|주문 수|판매가|시중가|원가|공급가|노출/
const label=/^(상태|주문 상태|상품 상태|진행 상태|직전 결과)$/
const withTotals=["balance","stock","sales","keyword","usage","billing","plan"]
export function Summary({kind,rows}){
  const total=i=>rows.reduce((a,r)=>a+Number(r.values[i]),0)
  const pairs=({balance:[[2,"판매 금액"],[3,"수수료"],[5,"정산 예정액"],[6,"입금액"],[7,"차액"]],stock:[[3,"실재고"],[4,"할당 수량"],[5,"가용 재고"]],sales:[[1,"주문 수"],[2,"판매 수량"],[3,"매출"]],keyword:[[1,"노출"],[2,"클릭"],[3,"주문 수"]],billing:[[5,"결제 합계"]],plan:[[3,"다음 이용료"]],usage:[[3,"순변동"]]}[kind]||[])
  return <div className="summary">{pairs.map(([i,title])=><div key={i}><small>{title}</small><strong>{money(total(i))}{["balance","billing","plan"].includes(kind)||title==="매출"?"원":""}</strong></div>)}
    {kind==="stock"&&<div><small>재고 부족</small><strong className="red">{rows.filter(r=>r.values[7]==="부족").length}종</strong></div>}
    {kind==="usage"&&<div><small>최근 잔여 건수</small><strong>{money(rows[0]?.values[4]||0)}</strong></div>}
    {kind==="keyword"&&<div><small>전환율</small><strong>{total(2)?(total(3)/total(2)*100).toFixed(1):0}%</strong></div>}
  </div>
}

function Cell({text,word}){
  const str=String(text),i=str.toLowerCase().indexOf(word.toLowerCase())
  return word&&i>=0?<>{str.slice(0,i)}<b>{str.slice(i,i+word.length)}</b>{str.slice(i+word.length)}</>:str
}
export function Workspace({p,show,initialTab}){
  const k=p.kind
  const exclusive=["work","sales","keyword","product","usage"].includes(k)||p.name==="정산 현황"||k==="log"&&p.tabs.length>0
  const tabs=exclusive?p.tabs:p.tabs.length?["전체",...p.tabs]:[]
  const [tab,tabTo]=useState(initialTab||(k==="product"?p.tabs[1]:tabs[0]))
  const [region,setRegion]=useState("국내")
  const [filter,setFilter]=useState("전체")
  const [query,search]=useState("")
  const [field,column]=useState("전체 검색")
  const [selected,select]=useState([])
  const [focus,activate]=useState(0)
  const [sort,order]=useState(null)
  const [closed,collapse]=useState([])
  const [notes,note]=useState({})
  const [open,panel]=useState(["work","inquiry","order","claim","match","config","log","schedule","import"].includes(k))
  const [size,resize]=useState(25),[page,toPage]=useState(0)
  const [editor,edit]=useState(null)
  const [flash,announce]=useState("")
  const scroll=useRef()
  useEffect(()=>{if(!flash)return;const t=setTimeout(()=>announce(""),2200);return ()=>clearTimeout(t)},[flash])
  const {columns:cols,rows}=useMemo(()=>dataset(p,tab),[p,tab])
  const valid=initialTab||(k==="product"?p.tabs[1]:tabs[0])
  const update=(id,val)=>note(prev=>({...prev,[id]:val}))
  const word=query.trim()
  const grouped=["template","set","product"].includes(k)
  const branch=grouped||k==="order"
  const hasHeads=["set","product"].includes(k)
  const modes=({work:["전체","일부 실패","진행중","완료","대기","실패"],inquiry:["전체","미답변","답변완료","보류"],claim:["전체","요청","처리중","완료"],sku:["전체","판매중","판매중지"],stock:["전체","부족","정상"],product:["전체","판매중","수정대기","품절"]})[k]
  const value=(r,i)=>notes["price"+r.id+"-"+i]??r.values[i]
  const match=r=>r.values.some((v,i)=>(field==="전체 검색"||field===cols[i])&&String(value(r,i)).toLowerCase().includes(word.toLowerCase()))
  const byTab=(r,t)=>!t||t==="전체"||exclusive&&k!=="product"&&k!=="log"||(t==="마스터상품"?r.head:r.category===t)
  const base=rows.filter(r=>byTab(r,tab)&&region==="국내")
  const matched=base.filter(r=>match(r)&&(filter==="전체"||r.values.includes(filter)))
  const groups=new Set(matched.map(r=>r.group).filter(Boolean))
  const found=base.filter(r=>matched.includes(r)||(r.group&&groups.has(r.group)&&(r.head||k==="order")))
  const ids=[...new Set(found.map(r=>r.group).filter(Boolean))]
  const allClosed=ids.length>0&&ids.every(g=>closed.includes(g))
  const groupName=r=>r.group||"single"+r.id
  const list=new Map()
  for(const r of found){
    const key=groupName(r)
    if(!list.has(key))list.set(key,[])
    list.get(key).push(r)
  }
  const sorter=(a,b)=>sort?sort.dir*compare(value(a,sort.i),value(b,sort.i)):0
  const sorted=[...list.values()].sort((a,b)=>sorter(a[0],b[0])).flatMap(group=>{
    if(k==="order"&&word)group.sort((a,b)=>Number(match(b))-Number(match(a)))
    else if(group.length>1)group.sort((a,b)=>Number(!!b.head)-Number(!!a.head)||sorter(a,b))
    return group.filter((r,i)=>!closed.includes(r.group)||k!=="template"&&i===0)
  })
  const max=Math.max(1,Math.ceil(sorted.length/size))
  const pg=Math.min(page,max-1)
  const shown=branch?sorted:sorted.slice(pg*size,pg*size+size)
  const current=shown.find(r=>r.id===focus)||shown[0]
  const index=shown.indexOf(current)
  const canSelect=!["config","log","sales","keyword","plan"].includes(k)
  const all=found.length>0&&found.every(r=>selected.includes(r.id))
  function reset(){select([]);activate(-1);toPage(0);edit(null);if(scroll.current)scroll.current.scrollTop=0}
  function change(t){tabTo(t);setFilter("전체");collapse([]);order(null);reset()}
  function toggle(group){collapse(prev=>prev.includes(group)?prev.filter(x=>x!==group):[...prev,group])}
  function pick(row){activate(row.id);if(!grouped)panel(true)}
  function openRow(row){activate(row.id);panel(true)}
  const ncols=cols.length+Number(canSelect)+Number(branch)
  const totalSales=found.reduce((a,r)=>k==="sales"?a+r.values[3]:a,0)
  const painted=[]
  function renderRow(r,head){
    const isActive=current===r&&open
    return <tr key={r.id} className={[isActive?"current":"",selected.includes(r.id)?"selected":"",r.head?"master":"",r.group&&!head&&hasHeads?"child":""].join(" ")}
      tabIndex={0} aria-selected={isActive} onClick={()=>pick(r)} onKeyDown={e=>{if(e.target===e.currentTarget&&e.key==="Enter")openRow(r)}}
      onContextMenu={e=>{e.preventDefault();openRow(r)}}>
      {canSelect&&<td className="check" onClick={e=>e.stopPropagation()}><input type="checkbox" checked={selected.includes(r.id)} aria-label={r.values[0]+" 행 선택"} onChange={()=>select(selected.includes(r.id)?selected.filter(i=>i!==r.id):[...selected,r.id])}/></td>}
      {branch&&<td className="toggle" onClick={e=>e.stopPropagation()}>{head&&k!=="template"&&list.get(groupName(r)).length>1?<button aria-label={closed.includes(r.group)?"펼치기":"접기"} onClick={()=>toggle(r.group)}>{closed.includes(r.group)?<ChevronDown/>:<ChevronUp/>}</button>:null}</td>}
      {r.values.map((v,i)=>{
        const text=value(r,i)
        const editable=k==="product"&&[1,3,4,5,6].includes(i)&&["쇼핑몰 상품(일반)","마스터상품"].includes(tab)
        const klass=[numeric.test(cols[i])?"right":"",i===1&&k==="work"||cols[i]==="문의 제목"?"subject":"",text!==v?"edited":""].join(" ")
        return <td key={i} title={String(text)} className={klass} onDoubleClick={()=>{if(editable)edit([r.id,i]);else openRow(r)}}>
          {editor?.[0]===r.id&&editor[1]===i?<input className="inline" autoFocus defaultValue={text} onFocus={e=>e.target.select()} onBlur={()=>edit(null)} onKeyDown={e=>{
            if(e.nativeEvent.isComposing)return
            if(e.key==="Escape")edit(null)
            if(e.key==="Enter"){
              const t=e.target.value.trim()
              if(!t||i!==1&&!/^\d+$/.test(t.replaceAll(",","")))return announce("입력값을 확인해 주세요.")
              update("price"+r.id+"-"+i,i===1?t:money(Number(t.replaceAll(",",""))));edit(null);announce("예시 표에만 변경했습니다.")
            }
          }}/>:label.test(cols[i])?<Badge>{text}</Badge>:k==="sales"&&i===4?<div className="share"><i style={{width:100*r.values[3]/totalSales+"%"}}/>{(100*r.values[3]/totalSales).toFixed(1)}%</div>:<>
          {k==="order"&&i===0&&r.id%4===0&&<em title="미확인 메모"/>}
          {k==="work"&&i===4&&<span className="mini"><i style={{width:r.done/r.total*100+"%"}}/></span>}
          <Cell text={typeof text==="number"?money(text):text} word={word}/>
          {k==="match"&&i===2&&notes["연결"+r.id]&&<Check className="green"/>}
          </>}
        </td>
      })}
    </tr>
  }
  if(k==="template"){
    for(const [name,group] of list){
      painted.push(<tr key={name} className="folder"><td colSpan={ncols}><div className="line">
        <button onClick={()=>toggle(name)}>{closed.includes(name)?<ChevronDown/>:<ChevronUp/>}<Folder/>{name}<span className="dim">{group.length}</span></button>
        <button className="push" title="그룹 작업" onClick={()=>show(name,"그룹 제목에서 복사와 삭제에 접근합니다. 예시 화면에서는 실행되지 않습니다.",["그룹 복사","그룹 삭제"])}><MoreHorizontal/></button>
      </div></td></tr>)
      if(!closed.includes(name))group.forEach(r=>painted.push(renderRow(r,false)))
    }
  }else shown.forEach(r=>painted.push(renderRow(r,r.group&&list.get(groupName(r))[0]===r)))
  return <>
    <div className="title line"><h1>{p.name}</h1><b className="blue">{found.length.toLocaleString()}</b>
      <div className="push line">
        {k==="work"&&<button className="outline" onClick={()=>announce("예시 목록을 새로 확인했습니다.")}><RefreshCw/>새로고침</button>}
        {k==="work"&&<button title="작업 도구" className="outline" onClick={()=>show("작업 관리","전체삭제는 목록 새로고침과 구분해 별도 메뉴에 배치합니다. 시안에서는 실행되지 않습니다.",["전체삭제"])}><MoreHorizontal/></button>}
        {k==="inquiry"&&<button className="outline" title="문의 도구" onClick={()=>show("문의 도구","엑셀과 삭제는 일괄 답변 동작에서 분리했습니다. 시안에서는 실행하지 않습니다.",["엑셀","삭제"])}><MoreHorizontal/></button>}
        {k==="inquiry"&&["답변 템플릿 설정","문의수집"].map(t=><button key={t} className={t==="문의수집"?"primary":"outline"} onClick={()=>show(t,"원본의 상단 버튼 위치를 유지합니다. 시안에서는 설정 변경이나 수집을 실행하지 않습니다.")}>{t}</button>)}
        {k==="product"&&<span className="dim">국내 일반상품의 상품명·가격은 더블클릭 후 Enter</span>}
        {k==="order"&&<button className="outline" onClick={()=>show("주문 도구","실행 위치를 확인하는 시안입니다.",["주문서 인쇄","데이터 정렬","엑셀 다운로드"])}>업무 도구<ChevronDown/></button>}
      </div>
    </div>
    <div className="line search">
      <select aria-label="검색 열" value={field} onChange={e=>{column(e.target.value);reset()}}>{["전체 검색",...cols].map(c=><option key={c}>{c}</option>)}</select>
      <label className="line"><Search/><input type="search" placeholder={k==="work"?"작업번호, 작업명, 쇼핑몰, 작업자 검색":k==="inquiry"?"문의 제목, 쇼핑몰, 문의자 검색":"목록에서 검색"} value={query} onChange={e=>{search(e.target.value);collapse([]);reset()}}/></label>
      {["order","claim"].includes(k)&&!p.name.startsWith("물류")&&<select aria-label="주문 지역" value={region} onChange={e=>{setRegion(e.target.value);reset()}}><option>국내</option><option>해외</option></select>}
      {modes&&<select aria-label="상태" value={filter} onChange={e=>{setFilter(e.target.value);reset()}}>{modes.map(m=><option key={m} value={m}>{m==="전체"?"상태 전체":m}</option>)}</select>}
      <button className="outline" onClick={()=>{column("전체 검색");search("");setRegion("국내");change(valid)}}><RotateCcw/>초기화</button>
    </div>
    {tabs.length>0&&<div className="line categories">{tabs.map(t=><button className={tab===t?"active":""} key={t} onClick={()=>change(t)}>{p.name==="주문 SKU상품 매칭"?t+" 주문":t}{region==="국내"&&(!exclusive||k==="product")&&<span>{rows.filter(r=>byTab(r,t)).length}</span>}</button>)}</div>}
    {withTotals.includes(k)&&<Summary kind={k} rows={found}/>}
    <div className={"body "+(k==="match"?"compare":"")}>
      <div className="grid">
        <div className="tools line">
          {canSelect?<><span>선택 <strong>{selected.length}</strong> / {found.length}건</span>{selected.length>0&&<button onClick={()=>select([])}>선택 해제</button>}</>:<span>{found.length}건</span>}
          {k==="inquiry"&&selected.length>0&&["확인 처리","답변 작성","답변 전송"].map(t=><button key={t} onClick={()=>show(t+"(일괄)",selected.length+"건 선택됨. 일괄 작업은 실제로 실행되지 않습니다.")}>{t}</button>)}
          {k==="template"&&<span className="dim">쇼핑몰 계정 {ids.length}개</span>}
          {k==="work"&&<span className="toolhint"><Clock3/>12.16 기준</span>}
          <div className="push line">
            {sort&&<button onClick={()=>order(null)}>정렬 해제</button>}
            <button title={open?"상세 닫기":"상세 열기"} disabled={!current} onClick={()=>panel(!open)}>{open?<PanelRightClose/>:<PanelRightOpen/>}상세</button>
          </div>
        </div>
        <div className="scroll" ref={scroll}>
          <table><thead><tr>
          {canSelect&&<th className="check"><input aria-label="조회 결과 전체 선택" type="checkbox" checked={all} disabled={!found.length} ref={el=>{if(el)el.indeterminate=selected.length>0&&!all}} onChange={()=>select(all?[]:found.map(r=>r.id))}/></th>}
          {branch&&<th className="toggle"><button title={allClosed?"모두 펼치기":"모두 접기"} onClick={()=>collapse(allClosed?[]:ids)}>{allClosed?<ChevronsDown/>:<ChevronsUp/>}</button></th>}
          {cols.map((c,i)=><th key={c} className={numeric.test(c)?"right":""}><button onClick={()=>{order({i,dir:sort?.i===i?-sort.dir:1});toPage(0)}}>{c}{sort?.i===i?sort.dir===1?<ArrowUp/>:<ArrowDown/>:<ArrowUpDown/>}</button></th>)}
          </tr></thead><tbody>{painted}</tbody></table>
          {!found.length&&<div className="empty"><Search/>조건에 맞는 항목이 없습니다.<button className="outline" onClick={()=>{search("");column("전체 검색");setRegion("국내");change(valid)}}>조건 초기화</button></div>}
        </div>
        <footer className="line"><span>{branch?"그룹별 보기":found.length+"건"}</span>
          {!branch&&<div className="line"><button aria-label="이전 페이지" disabled={!pg} onClick={()=>{toPage(pg-1);activate(-1)}}><ChevronLeft/></button>{pg+1} / {max}<button aria-label="다음 페이지" disabled={pg+1>=max} onClick={()=>{toPage(pg+1);activate(-1)}}><ChevronRight/></button></div>}
          {branch?<span>{shown.length}행 표시</span>:<select aria-label="표시 건수" value={size} onChange={e=>{resize(+e.target.value);reset()}}>{[10,25,50].map(n=><option key={n} value={n}>{n}건씩 보기</option>)}</select>}
        </footer>
      </div>
      {current&&open&&<Detail key={tab} p={p} r={current} cols={cols} show={show} notes={notes} update={update} first={!index} last={index===shown.length-1} close={()=>panel(false)} move={d=>{
        activate(shown[index+d].id)
        requestAnimationFrame(()=>scroll.current?.querySelector(".current")?.scrollIntoView({block:"nearest"}))
      }}/>}
    </div>
    {flash&&<div role="status" className="flash">{flash}</div>}
  </>
}
