import {useState, useRef, useEffect} from "react"
import {MessagesSquare, X, ArrowLeft, Plus, Search, Link2, Check, AtSign, Send, ChevronRight, Phone, ArrowUpRight} from "lucide-react"
import css from "./shared-memo.css"

const staff = {minsu:"김민수", sujin:"이수진", sjpark:"이수진", jihun:"박지훈"}
const now = () => new Date().toTimeString().slice(0,5)
const digits = s => s.replace(/\D/g,"")
const match = (s,q) => s.toLowerCase().replace(/[\s-]/g,"").includes(q.toLowerCase().replace(/[\s-]/g,""))
const seed = [
  {name:"김하늘",phone:"010-0000-1122",text:"MK295 블랙 구매 예정입니다. 안심번호로 주문하셔서 주문번호를 받으면 직접 연결해 주세요.",compare:true,auto:false,
    thread:[{by:"sujin",time:"10:24",text:"@minsu 고객님이 알려주신 주문번호 끝자리는 001입니다. 키스킨 동봉 여부 확인 부탁드려요.",to:["minsu"],seen:[]}]},
  {name:"박지우",phone:"010-0000-3344",text:"MK295 저소음 키보드 주문 시 출고 전 연락 요청.",compare:true,auto:true,thread:[]},
  {name:"한빛유통",phone:"02-000-7788",text:"다음 주 화요일 오전에 납품 수량과 입고 일정을 다시 확인하기로 했습니다.",compare:false,auto:false,thread:[]}
].map((c,i)=>({...c,id:i,by:["sujin","jihun","minsu"][i],time:["10:18","09:42","09:10"][i]}))

function Order({o}) {
  return <div className="sm-order">
    <div className="sm-row"><strong>{o.shop_ord_no}</strong><small>12.14 {o.time}</small></div>
    <div>{o.shop_sale_name} · {o.shop_opt_name} · {o.sale_cnt}개</div>
    <small>{o.shop_name} ({o.account}) · {o.order_name} → {o.to_name}</small>
    <small>{o.order_tel} · 관리번호 {o.uniq}</small>
  </div>
}

export function SharedMemo({records, notes, transfer, inspect, initial}) {
  const [open,show]=useState(initial)
  const [user,as]=useState("minsu")
  const [cases,set]=useState(seed)
  const [screen,go]=useState("native")
  const [all,showAll]=useState(false)
  const [word,query]=useState("")
  const [last,mark]=useState("")
  const scroll=useRef(0)
  const logs=records.flatMap(({entity:o})=>notes[o.uniq-1].map(m=>({o,m,key:o.uniq+"-"+m.no})))
    .sort((a,b)=>b.m.created.localeCompare(a.m.created))
  const visible=logs.filter(({o,m})=>(all||m.status!=="완료")&&match([o.order_name,o.to_name,o.shop_ord_no,o.shop_sale_name,m.content,m.author].join(" "),word))
  function jump(o,key){
    if(!inspect(o.uniq)){tell("주문을 찾지 못했습니다. 주문번호를 확인하세요.");return}
    mark(key)
    show(false)
  }
  const [id,pick]=useState(0)
  const [q,search]=useState("")
  const [inbox,filter]=useState(false)
  const [order,choose]=useState(null)
  const [drafts,write]=useState({})
  const [cursor,at]=useState(0)
  const [index,highlight]=useState(0)
  const [status,tell]=useState("")
  const input=useRef(null), body=useRef(null)
  const c=cases.find(x=>x.id===id)
  const orders=records.map(r=>r.entity)
  const linked=orders.find(o=>o.uniq===c.link)
  const key=user+"-"+id
  const draft=drafts[key]||""
  const pending=m=>m.to.includes(user)&&!m.seen.includes(user)
  const count=x=>x.thread.filter(pending).length
  const total=cases.reduce((n,x)=>n+count(x),0)
  const update=patch=>set(all=>all.map(x=>x.id===id?{...x,...patch}:x))
  function navigate(page) {go(page);search("");choose(null);tell("");at(0)}
  function detail(n){pick(n);navigate("detail")}
  useEffect(()=>{
    if(!open||!body.current)return
    body.current.scrollTop=screen==="native"?scroll.current:0
    if(screen==="detail") body.current.querySelector("[data-pending=true]")?.scrollIntoView({block:"nearest"})
  },[screen,id,user,open])
  const token=draft.slice(0,cursor).match(/(?:^|\s)@([^\s@]*)$/)?.[1]
  const options=token===undefined?[]:Object.keys(staff).filter(k=>k!==user&&match(staff[k]+k,token))
  function edit(value,pos){write({...drafts,[key]:value});at(pos);highlight(0)}
  function mention(k){
    const prefix=draft.slice(0,cursor-token.length)+k+" "
    edit(prefix+draft.slice(cursor),prefix.length)
    requestAnimationFrame(()=>{input.current?.focus();input.current?.setSelectionRange(prefix.length,prefix.length)})
  }
  function send(){
    const text=draft.trim()
    if(!text)return
    const to=[...new Set([...text.matchAll(/(?:^|\s)@([\w가-힣]+)/g)].map(v=>v[1]))]
    if(to.some(k=>!Object.hasOwn(staff,k)||k===user)){tell("목록에서 다른 직원의 이름을 선택해 주세요.");return}
    update({thread:[...c.thread,{by:user,time:now(),text,to,seen:[]}]})
    edit("",0);tell(to.length?"확인 요청을 보냈습니다. 가상 직원 계정을 바꿔 확인하세요.":"")
    requestAnimationFrame(()=>{if(body.current)body.current.scrollTop=body.current.scrollHeight})
  }
  function connect(o,copy,automatic=false){
    if(copy)transfer(o.uniq,c.text)
    const event={by:user,time:now(),system:true,text:(automatic?"연락처 일치 · ":"")+o.shop_ord_no+(copy?" 주문에 메모를 등록했습니다.":" 주문에 연결했습니다."),to:[],seen:[]}
    update({link:o.uniq,copied:copy,thread:[...c.thread,event]})
    navigate("detail")
  }
  const matches=orders.filter(o=>digits(c.phone)&&[o.order_tel,o.to_tel].some(n=>digits(n)===digits(c.phone)))
  const shown=cases.filter(x=>(!inbox||count(x))&&match([x.name,x.phone,x.text,...x.thread.map(m=>m.text)].join(" "),q))
  const candidates=orders.filter(o=>match(Object.values(o).join(" "),q))
  function back(){
    if(screen==="confirm"&&!linked){go("link");choose(null);return}
    navigate(screen==="link"||screen==="confirm"?"detail":"list")
  }
  const badge=n=>n>0?<b className="sm-count">{n}</b>:null
  return <div className="sm-root">
    <style>{css}</style>
    <button className="sm-launch" aria-label={open?"메모 닫기":"메모 열기"} onClick={()=>show(!open)}>
      {open?<X/>:<MessagesSquare/>}{!open&&badge(total)}
    </button>
    {open&&<aside className="sm-panel" aria-label="메모">
      <header className="sm-row">
        {screen!=="list"&&screen!=="native"&&<button aria-label="뒤로" onClick={back}><ArrowLeft/></button>}
        <strong>{{native:"메모",list:"메모",detail:c.name,link:"주문 연결",confirm:"연결 내용 확인",new:"새 공동 메모"}[screen]}</strong>
        <select aria-label="가상 직원 전환" value={user} onChange={e=>{as(e.target.value);filter(true);navigate("list")}}>
          {Object.entries(staff).map(([k,v])=><option key={k} value={k}>{v} @{k}</option>)}
        </select>
        <button aria-label="패널 닫기" onClick={()=>show(false)}><X/></button>
      </header>
      <div className="sm-demo">가상 데이터 · 직원 전환으로 수신 확인 · 새로고침 시 초기화</div>
      {(screen==="list"||screen==="native")&&<nav className="sm-row sm-pad">
        <button aria-pressed={screen==="list"&&!inbox} onClick={()=>{filter(false);navigate("list")}}>공동 메모</button>
        <button aria-pressed={screen==="native"} onClick={()=>navigate("native")}>주문 메모 {logs.filter(x=>x.m.status!=="완료").length}</button>
        <button aria-pressed={screen==="list"&&inbox} onClick={()=>{filter(true);navigate("list")}}>@멘션 {badge(total)}</button>
      </nav>}
      {screen==="list"&&<div className="sm-row sm-pad">
        <strong>{inbox?"내 확인 요청":"전체"} {shown.length}</strong>
        {!inbox&&<button className="sm-primary" onClick={()=>navigate("new")}><Plus/>새 메모</button>}
      </div>}
      {screen==="native"&&<>
        <label className="sm-search"><Search/><input type="search" value={word} onChange={e=>{query(e.target.value);body.current.scrollTop=0}} placeholder="주문번호, 이름, 상품명, 메모 검색"/></label>
        <div className="sm-row sm-filters">{[false,true].map(v=><button key={String(v)} aria-pressed={all===v}
          onClick={()=>{showAll(v);body.current.scrollTop=0}}>{v?"전체":"미완료"}</button>)}<small>{visible.length}건</small></div>
      </>}
      {["link","list"].includes(screen)&&<label className="sm-search"><Search/><input type="search" value={q} onChange={e=>search(e.target.value)} placeholder={screen==="link"?"주문번호, 상품명, 주문자, 수령자":"이름, 전화번호, 메모 검색"}/></label>}
      <div className="sm-body" ref={body} onScroll={e=>{if(screen==="native")scroll.current=e.currentTarget.scrollTop}}>
        {screen==="native"&&<>
          {!visible.length&&<p className="sm-empty">일치하는 주문 메모가 없습니다.</p>}
          {visible.map(({o,m,key})=><button key={key} className="sm-item sm-log" data-last={last===key} onClick={()=>jump(o,key)}>
            <div className="sm-row"><i data-done={m.status==="완료"}/><strong>{o.to_name}</strong><small>{o.shop_ord_no}</small><ArrowUpRight/></div>
            <small>{o.shop_sale_name} · {o.shop_opt_name}</small>
            <p>{m.content}</p>
            <div className="sm-row"><span className="sm-tag">{o.ord_status}</span><small>{o.shop_name} · {m.author} · {m.created.slice(11,16)}</small>
              {last===key&&<small>방금 본 메모</small>}</div>
          </button>)}
        </>}
        {screen==="list"&&<>
          {!shown.length&&<p className="sm-empty">{q?"검색 결과가 없습니다.":"남은 확인 요청이 없습니다."}</p>}
          {shown.map(x=><button className="sm-item" key={x.id} onClick={()=>detail(x.id)}>
            <div className="sm-row"><strong>{x.name}</strong>{badge(count(x))}<small>{x.phone}</small><ChevronRight/></div>
            <p>{x.text}</p>
            <div className="sm-row"><span className="sm-tag">{x.copied?"주문 메모 등록됨":x.link?"연결됨":x.compare?"주문 대기":"일반 메모"}</span>
              <small>{staff[x.by]} · {x.time}</small>{!!x.thread.length&&<small>기록 {x.thread.length}</small>}</div>
          </button>)}
        </>}
        {screen==="new"&&<form className="sm-form" onSubmit={e=>{
          e.preventDefault()
          const d=new FormData(e.currentTarget)
          const next={id:cases.length,name:d.get("name").trim(),phone:d.get("phone").trim(),text:d.get("text").trim(),by:user,time:now(),compare:d.has("compare"),auto:d.has("auto"),thread:[]}
          if(!next.name||!next.text||(next.compare&&!digits(next.phone)))return tell("이름과 내용, 연락처 대조 시 전화번호를 입력하세요.")
          set([next,...cases]);filter(false);detail(next.id)
        }}>
          <label>이름 또는 거래처<input name="name" required/></label>
          <label>전화번호<input name="phone" type="tel" placeholder="010-0000-0000"/></label>
          <label>상담 내용<textarea name="text" required rows={4} placeholder="주문에 전달할 내용을 입력하세요."/></label>
          <label><input type="checkbox" name="compare" defaultChecked/> 주문 접수 시 연락처 대조</label>
          <label><input type="checkbox" name="auto"/> 일치하는 주문이 하나면 주문 메모 자동 등록</label>
          <small>등록 후 내부 기록에서 @멘션할 수 있습니다.</small>
          <button className="sm-primary">메모 등록</button>
        </form>}
        {screen==="detail"&&<>
          <article>
            <small><Phone/>{c.phone||"연락처 없음"} · {staff[c.by]} · {c.time}</small>
            <p>{c.text}</p>
            {!linked?<><div className="sm-row">
              <button className="sm-outline" onClick={()=>navigate("link")}><Link2/>주문 직접 연결</button>
              {c.compare&&<button onClick={()=>{
                if(!matches.length)return tell("일치하는 번호가 없습니다. 안심번호라면 주문을 직접 연결하세요.")
                if(matches.length===1&&c.auto)return connect(matches[0],true,true)
                navigate("link")
              }}>가상 주문 접수</button>}
            </div>
            <small>{c.compare?"연락처 대조 켜짐 · 주문 메모 자동 등록 "+(c.auto?"켜짐":"꺼짐"):"연락처 대조 꺼짐"}</small></>:<>
              <Order o={linked}/>
              <div className="sm-row">
                <button className="sm-outline" onClick={()=>{jump(linked,last)}}>주문 보기<ArrowUpRight/></button>
                {!c.copied?<button onClick={()=>{navigate("confirm");choose(linked)}}>주문에 메모 등록</button>:<small><Check/>주문 메모 등록됨</small>}
              </div>
            </>}
          </article>
          <h4>내부 기록 · 주문 메모에 포함되지 않음</h4>
          {!c.thread.length&&<p className="sm-empty">@로 직원에게 확인을 요청하세요.</p>}
          {c.thread.map((m,i)=>m.system?<div key={i} className="sm-event">{m.text} · {m.time}</div>:
            <article key={i} data-pending={pending(m)}>
              <div className="sm-row"><strong>{staff[m.by]}</strong><small>@{m.by} · {m.time}</small></div>
              <p>{m.text.split(/(@\w+)/).map((v,j)=>v.startsWith("@")?<b key={j}>{v}</b>:v)}</p>
              {m.to.map(k=><div key={k} className="sm-row"><small>{staff[k]} @{k} · {m.seen.includes(k)?"확인 완료":"확인 대기"}</small>
                {k===user&&pending(m)&&<button className="sm-primary" onClick={()=>update({thread:c.thread.map(t=>t===m?{...t,seen:[...t.seen,user]}:t)})}><Check/>확인했습니다</button>}
              </div>)}
            </article>)}
        </>}
        {screen==="link"&&<>
          <h4>{c.name} · {c.phone} / 주문 {candidates.length}건</h4>
          {candidates.map(o=><button className="sm-item" key={o.uniq} onClick={()=>{choose(o);go("confirm");body.current.scrollTop=0}}>
            {matches.includes(o)&&<b>연락처 일치</b>}<Order o={o}/>
          </button>)}
          {!candidates.length&&<p className="sm-empty">일치하는 주문이 없습니다.</p>}
        </>}
        {screen==="confirm"&&<article>
          <strong>{c.name} · {c.phone}</strong>
          <p>{c.text}</p><Order o={order}/>
          <p>{matches.includes(order)?"연락처가 일치합니다.":"연락처가 다릅니다. 주문번호와 상품을 다시 확인하세요."}</p>
          <small>메모 등록 시 위 상담 내용만 가상 주문에 추가됩니다. 원문과 내부 기록은 유지됩니다.</small>
          <div className="sm-row">{!linked&&<button className="sm-outline" onClick={()=>connect(order,false)}>연결만</button>}
            <button className="sm-primary" onClick={()=>connect(order,true)}>{linked?"메모 등록":"연결하고 메모 등록"}</button></div>
        </article>}
      </div>
      {status&&<div role="status" className="sm-event">{status}</div>}
      {screen==="detail"&&<footer>
        {token!==undefined&&<div className="sm-options">
          {!options.length&&<small>일치하는 다른 직원이 없습니다.</small>}
          {options.map((k,i)=><button key={k} aria-label={staff[k]+" @"+k} aria-pressed={index===i} onMouseDown={e=>e.preventDefault()} onClick={()=>mention(k)}>{staff[k]} <small>@{k}</small></button>)}
        </div>}
        <div className="sm-row">
          <button aria-label="직원 멘션" onClick={()=>{const next=draft+(draft&&!draft.endsWith(" ")?" ":"")+"@";edit(next,next.length);input.current.focus()}}><AtSign/></button>
          <textarea ref={input} rows={2} value={draft} placeholder="내부 기록 작성 · @직원" onChange={e=>edit(e.target.value,e.target.selectionStart)}
            onKeyDown={e=>{
              if(e.nativeEvent.isComposing)return
              if(e.key==="Escape")at(0)
              if(options.length&&["ArrowUp","ArrowDown","Enter"].includes(e.key)){
                e.preventDefault()
                if(e.key==="Enter")mention(options[index])
                else highlight((index+(e.key==="ArrowDown"?1:-1)+options.length)%options.length)
              }else if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();send()}
            }}/>
          <button className="sm-primary" aria-label="내부 기록 등록" disabled={!draft.trim()} onClick={send}><Send/></button>
        </div>
      </footer>}
    </aside>}
  </div>
}
