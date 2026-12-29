import {useState, useRef, useEffect} from "react"
import {MessagesSquare, X, ArrowLeft, Plus, Search, Link2, Check, AtSign, Send, ChevronRight, Phone, ArrowUpRight} from "../src/components/icons"
import css from "./shared-memo.css"

const staff = {minsu:"김민수", sujin:"이수진", sjpark:"이수진", jihun:"박지훈"}
// 예시 주문과 동일한 가상 업무일의 11시부터 시작한다.
const start=Date.now()
export const mockTime=()=>new Date(Date.UTC(2026,11,14,11)+Date.now()-start).toISOString().slice(11,23)
const now=()=>mockTime().slice(0,5)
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

const lines={minsu:1,sujin:1,sjpark:2,jihun:2}
const scenarios=[
  ["기존 고객 · 번호 일치","010-0000-3344"],
  ["안심번호 · 직접 연결","010-0000-1122"],
  ["신규 고객 · 주문 전","010-0000-5566"]
]
const samePhone=(o,phone)=>digits(phone)&&[o.order_tel,o.order_htel,o.to_tel,o.to_htel].some(n=>n&&digits(n)===digits(phone))

function Duration({call}){
  const [tick,refresh]=useState(Date.now)
  useEffect(()=>{
    if(call.end)return
    const timer=setInterval(()=>refresh(Date.now()),1000)
    return ()=>clearInterval(timer)
  },[call.end])
  const seconds=Math.max(0,Math.floor(((call.end||tick)-call.start)/1000))
  return <span>{String(Math.floor(seconds/60)).padStart(2,"0")}:{String(seconds%60).padStart(2,"0")}</span>
}

function CallPreview({user,switchUser,orders,cases,save,open,show}){
  const [scenario,select]=useState(0)
  const [call,setCall]=useState(null)
  const [expanded,expand]=useState(false)
  const [discard,ask]=useState(false)
  const assigned=call&&lines[user]===call.line
  const mine=assigned&&call.owner===user
  const canAnswer=assigned&&!call.owner&&!call.dismissed.includes(user)

  const history=cases.filter(x=>call&&digits(x.phone)===digits(call.phone))
  const candidates=orders.filter(o=>samePhone(o,call?.phone||"")||history.some(x=>x.link===o.uniq))
  const recent=cases.filter(x=>!x.link).sort((a,b)=>
    Number(history.includes(b))-Number(history.includes(a))||(b.updated||b.created||b.time).localeCompare(a.updated||a.created||a.time)
  ).slice(0,3)
  const parent=recent.find(x=>x.id===call?.parent)
  const note=useRef(null)
  function decline(){
    const dismissed=[...call.dismissed,user]
    if(Object.keys(lines).every(k=>lines[k]!==call.line||dismissed.includes(k)))setCall(null)
    else patch({dismissed})
    expand(false)
  }
  function ring(){
    const phone=scenarios[scenario][1]
    const known=cases.find(x=>digits(x.phone)===digits(phone))
    const o=orders.find(o=>samePhone(o,phone))
    setCall({phone,dismissed:[],parent:null,line:lines[user],name:known?.name||o?.order_name||"",text:"",time:now(),compare:false,auto:false})
    expand(true);ask(false);show(false)
  }
  function patch(data){setCall(prev=>({...prev,...data}))}
  function finish(link){
    if(!mine||!call.text.trim())return
    save(call,link)
    setCall(null);expand(false);ask(false)
  }
  return <>
    <div className="sm-sim sm-row">
      <strong><Phone/> 전화 시뮬레이션</strong>
      <select aria-label="가상 전화 상황" value={scenario} disabled={!!call} onChange={e=>select(Number(e.target.value))}>
        {scenarios.map(([label],i)=><option key={i} value={i}>{label}</option>)}
      </select>
      {!call?<button className="sm-primary" onClick={ring}>가상 전화 수신</button>:
        canAnswer||mine?<button className="sm-primary" onClick={()=>{show(false);expand(true)}}>{mine?(call.end?"상담 메모 계속 작성":"통화 중 · 상담 열기"):"수신 화면 열기"}</button>:
        assigned&&!call.owner?<><small>다른 직원 응답 대기</small><button onClick={()=>setCall(null)}>가상 수신 종료</button></>:
        <small>{assigned?staff[call.owner]+" 담당 · "+(call.end?"기록 중":"통화 중"):"이 전화기에 수신된 전화 없음"}</small>}
      <select aria-label="가상 직원 전환" value={user} onChange={e=>{
        switchUser(e.target.value);ask(false);expand(true)
      }}>
        {Object.entries(staff).map(([k,v])=><option key={k} value={k}>{v} @{k} · 온라인팀 {lines[k]}번</option>)}
      </select>
    </div>
    {!open&&expanded&&(mine||canAnswer)&&<aside aria-label="전화 상담" className="sm-panel sm-call">
      <header className="sm-row">
        <Phone/><strong>{canAnswer?"통화 중인가요?":call.end?"통화 종료":"통화 중"}</strong>
        <small>온라인팀 {call.line}번 · {call.time}</small>
        {mine&&<Duration call={call}/>}
        <button aria-label="전화 알림 접기" onClick={()=>expand(false)}><X/></button>
      </header>
      <div className="sm-body">
        <article>
          <div className="sm-row"><strong>{call.name||"신규 연락처"}</strong>{call.phone}</div>
          {mine&&candidates.map(o=><Order key={o.uniq} o={o}/>)}
        </article>
        {mine&&<div className="sm-form">
          {!candidates.length&&<>
            <small>연결된 주문 없음</small>
            {!!recent.length&&<div className="sm-recent">
              <small>최근 메모 · 선택하면 해당 건에 이어 씁니다</small>
              {recent.map(x=><button key={x.id} aria-pressed={parent===x}
                title={x.name+" · "+x.phone+" · "+(x.latestCall?.text||x.text)}
                onClick={()=>{patch({parent:parent===x?null:x.id});note.current?.focus()}}>
                <span>{x.name}</span><span>{x.latestCall?.text||x.text}</span><time>{x.latestCall?.time||x.time}</time>
                {parent===x&&<Check/>}
              </button>)}
            </div>}
          </>}
          <label>{parent?parent.name+" · 추가 기록":candidates.length?"상담 내용":"일반 메모"}
            <textarea ref={note} autoFocus rows={3} value={call.text} onChange={e=>patch({text:e.target.value})} placeholder="요청사항과 약속한 내용을 기록하세요."/>
          </label>
          {!parent&&!call.name&&<small>고객명 없이 저장하면 전화번호로 표시됩니다.</small>}
          {!parent&&!candidates.length&&<>
            <label>고객명<input aria-label="고객명" value={call.name} onChange={e=>patch({name:e.target.value})} placeholder="선택 입력"/></label>
            <label><input type="checkbox" checked={call.compare} onChange={e=>patch({compare:e.target.checked,auto:false})}/> 주문 접수 시 연락처 대조</label>
            <label><input type="checkbox" disabled={!call.compare} checked={call.auto} onChange={e=>patch({auto:e.target.checked})}/> 하나만 일치하면 주문 메모 자동 등록</label>
          </>}
          <small>담당 {staff[user]} @{user} · 저장한 메모는 모든 직원에게 공개됩니다.</small>
        </div>}
      </div>
      <footer>
        {canAnswer?<div className="sm-row">
          <button onClick={decline}>다른 직원이 통화 중</button>
          <button className="sm-primary" onClick={()=>patch({owner:user,start:Date.now()})}><Phone/>통화 중</button>
        </div>:!call.end?<div className="sm-row"><small>통화 종료 후 메모를 저장하세요.</small>
          <button className="sm-end" onClick={()=>patch({end:Date.now()})}>통화 종료</button></div>:
          discard?<div className="sm-row">작성 내용을 버릴까요?<button onClick={()=>ask(false)}>취소</button><button className="sm-end" onClick={()=>{ask(false);setCall(null)}}>저장 없이 종료</button></div>:
          <div className="sm-row">
            <button onClick={()=>call.text.trim()?ask(true):setCall(null)}>기록 안 함</button>
            {parent?<button className="sm-primary" disabled={!call.text.trim()} onClick={()=>finish(false)}>선택한 메모에 추가</button>:<>
              <button className={candidates.length?"sm-outline":"sm-primary"} disabled={!call.text.trim()} onClick={()=>finish(false)}>일반 메모 저장</button>
              {!!candidates.length&&<button className="sm-primary" disabled={!call.text.trim()} onClick={()=>finish(true)}>주문 연결</button>}
            </>}
          </div>}
      </footer>
    </aside>}
  </>
}

export function SharedMemo({records, notes, transfer, inspect, receiveOrder, initial}) {
  const [open,show]=useState(initial)
  const [user,as]=useState("minsu")
  const [cases,set]=useState(seed)
  const [screen,go]=useState("list")
  const [onlyOpen,limit]=useState(false)
  const [word,query]=useState("")
  const [last,mark]=useState("")
  const scroll=useRef(0)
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
    body.current.scrollTop=screen==="list"?scroll.current:0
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
  function connect(o,automatic=false){
    transfer(o.uniq,c.text,{sourceId:c.id,author:staff[user]})
    const event={by:user,time:now(),system:true,text:(automatic?"연락처 일치 · ":"")+o.shop_ord_no+" 주문에 메모를 등록했습니다.",to:[],seen:[]}
    update({link:o.uniq,thread:[...c.thread,event]})
    navigate("detail")
  }
  const matches=orders.filter(o=>samePhone(o,c.phone))
  function receive(){
    const hits=!matches.length&&c.phone===scenarios[2][1]?[receiveOrder(c)]:matches
    if(!hits.length)return tell("일치하는 번호가 없습니다. 안심번호라면 주문을 직접 연결하세요.")
    if(hits.length===1&&c.auto)return connect(hits[0],true)
    if(hits.length===1){navigate("confirm");choose(hits[0]);return}
    navigate("link")
  }
  // 연결 시 생성한 주문 메모의 원본 ID로 대화와 확인 요청을 이어 붙인다.
  const logs=records.flatMap(({entity:o})=>notes[o.uniq-1].map(m=>({
    o,m,x:cases.find(x=>x.id===m.sourceId),key:o.uniq+"-"+m.no,time:m.created.slice(11)
  })))
  const timeline=[...logs,...cases.filter(x=>!x.link).map(x=>({x,key:"case-"+x.id,time:x.updated||x.created||x.time}))]
    .filter(({x,o,m})=>{
      if(inbox&&(!x||!count(x)))return false
      if(!inbox&&onlyOpen&&m?.status==="완료")return false
      return match([x?.name,x?.phone,x?.text,...(x?.thread.map(t=>t.text)||[]),o?.order_name,o?.to_name,
        o?.shop_ord_no,o?.shop_sale_name,m?.content,m?.author].join(" "),word)
    }).sort((a,b)=>b.time.localeCompare(a.time))
  function changeFilter(mentions,unfinished){
    filter(mentions);limit(unfinished);scroll.current=0;if(body.current)body.current.scrollTop=0
  }
  const prior=c.phone&&cases.filter(x=>x.phone===c.phone).flatMap(x=>[...x.thread].reverse()).find(m=>!m.system)
  const candidates=orders.filter(o=>match(Object.values(o).join(" "),q)).sort((a,b)=>Number(matches.includes(b))-Number(matches.includes(a)))
  function back(){
    if(screen==="confirm"&&!linked){go("link");choose(null);return}
    navigate(screen==="link"||screen==="confirm"?"detail":"list")
  }
  const badge=n=>n>0?<b className="sm-count">{n}</b>:null
  return <div className="sm-root">
    <style>{css}</style>
    <CallPreview user={user} orders={orders} cases={cases} open={open} show={show}
      switchUser={k=>{as(k);query("");changeFilter(false,false);navigate("list");show(false)}}
      save={(call,link)=>{
        const seconds=Math.floor((call.end-call.start)/1000)
        const next={id:cases.length,name:call.name.trim()||call.phone,phone:call.phone,text:call.text.trim(),
          created:mockTime(),time:now(),by:user,compare:call.compare,auto:call.auto,
          thread:[{system:true,by:user,time:now(),to:[],seen:[],
            text:call.phone+" · "+call.time+" · 온라인팀 "+call.line+"번 수신 · "+staff[user]+" · "+Math.floor(seconds/60)+"분 "+seconds%60+"초"}]}
        if(call.parent!=null){
          const entry={by:user,time:now(),text:next.text,to:[],seen:[]}
          set(prev=>prev.map(x=>x.id===call.parent?{...x,updated:next.created,latestCall:entry,thread:[...x.thread,...next.thread,entry]}:x))
          query("");changeFilter(false,false);detail(call.parent);show(true)
          tell("선택한 메모에 상담 내용을 추가했습니다.")
          return
        }
        set([next,...cases]);pick(next.id);query("");changeFilter(false,false);show(true)
        const hits=orders.filter(o=>samePhone(o,call.phone)||cases.some(x=>x.link===o.uniq&&digits(x.phone)===digits(call.phone)))
        if(link&&hits.length===1){navigate("confirm");choose(hits[0])}
        else navigate(link?"link":"detail")
        tell(link?"상담 메모를 저장했습니다. 연결할 주문을 확인하세요.":"상담 메모를 저장했습니다.")
      }}/>
    <button className="sm-launch" aria-label={open?"메모 닫기":"메모 열기"} onClick={()=>show(!open)}>
      {open?<X/>:<MessagesSquare/>}{!open&&badge(total)}
    </button>
    {open&&<aside className="sm-panel" aria-label="메모">
      <header className="sm-row">
        {screen!=="list"&&<button aria-label="뒤로" onClick={back}><ArrowLeft/></button>}
        <strong>{{list:"메모",detail:c.name,link:"주문 연결",confirm:"연결 내용 확인",new:"새 메모"}[screen]}</strong>
        <small style={{marginLeft:"auto"}}>{staff[user]} @{user}</small>
        <button aria-label="패널 닫기" onClick={()=>show(false)}><X/></button>
      </header>
      <div className="sm-demo">가상 데이터 · 모든 직원에게 공개 · 새로고침 시 초기화</div>
      {screen==="list"&&<>
        <nav className="sm-row sm-pad">
          <button aria-pressed={!inbox&&!onlyOpen} onClick={()=>changeFilter(false,false)}>전체</button>
          <button aria-pressed={!inbox&&onlyOpen} onClick={()=>changeFilter(false,true)}>미완료</button>
          <button aria-pressed={inbox} onClick={()=>changeFilter(true,false)}>내 멘션 {badge(total)}</button>
          <button className="sm-primary" onClick={()=>navigate("new")}><Plus/>새 메모</button>
        </nav>
        <label className="sm-search"><Search/><input type="search" value={word} onChange={e=>{query(e.target.value);body.current.scrollTop=0}} placeholder="이름, 전화번호, 주문번호, 상품명, 내용"/></label>
        <div className="sm-row sm-filters"><small>{timeline.length}건 · 최신순</small></div>
      </>}
      {screen==="link"&&<label className="sm-search"><Search/><input type="search" value={q} onChange={e=>search(e.target.value)} placeholder="주문번호, 상품명, 주문자, 수령자"/></label>}
      <div className="sm-body" ref={body} onScroll={e=>{if(screen==="list")scroll.current=e.currentTarget.scrollTop}}>
        {screen==="list"&&<>
          {!timeline.length&&<p className="sm-empty">{inbox&&!word?"남은 확인 요청이 없습니다.":"일치하는 메모가 없습니다."}</p>}
          {timeline.map(({x,o,m,key,time})=><div key={key} className="sm-entry">
            <button className="sm-item sm-log" data-last={last===key} onClick={()=>{
              if(o&&!inbox)return jump(o,key)
              mark(key);detail(x.id)
            }}>
              <div className="sm-row">
                {m&&<i data-done={m.status==="완료"} title={m.status}/>}
                <strong>{o?.to_name||x?.name}</strong>{x&&badge(count(x))}
                <small>{o?.shop_ord_no||x?.phone}</small>{o&&!inbox?<ArrowUpRight/>:<ChevronRight/>}
              </div>
              {o&&<small>{o.shop_sale_name} · {o.shop_opt_name}</small>}
              <p>{m?.content||x?.latestCall?.text||x?.text}</p>
              <div className="sm-row">
                {o?<span className="sm-tag">{o.ord_status}</span>:x.compare&&<span className="sm-tag">주문 대기</span>}
                <small>{m?.author||staff[x.latestCall?.by||x.by]} · {time.slice(0,5)}</small>
                {last===key&&<small>최근 열람</small>}
              </div>
            </button>
            {x&&o&&!inbox&&<button className="sm-thread" onClick={()=>{mark(key);detail(x.id)}}>기록 {x.thread.length}</button>}
          </div>)}
        </>}
        {screen==="new"&&<form className="sm-form" onSubmit={e=>{
          e.preventDefault()
          const d=new FormData(e.currentTarget)
          const next={id:cases.length,name:d.get("name").trim(),phone:d.get("phone").trim(),text:d.get("text").trim(),by:user,time:now(),created:mockTime(),compare:d.has("compare"),auto:d.has("auto"),thread:[]}
          if(!next.name||!next.text||(next.compare&&!digits(next.phone)))return tell("이름과 내용, 연락처 대조 시 전화번호를 입력하세요.")
          set([next,...cases]);query("");changeFilter(false,false);detail(next.id)
        }}>
          <label>이름 또는 거래처<input name="name" required/></label>
          <label>전화번호<input name="phone" type="tel" placeholder="010-0000-0000"/></label>
          <label>상담 내용<textarea name="text" required rows={4} placeholder="주문에 전달할 내용을 입력하세요."/></label>
          <label><input type="checkbox" name="compare" defaultChecked/> 주문 접수 시 연락처 대조</label>
          <label><input type="checkbox" name="auto"/> 일치하는 주문이 하나면 주문 메모 자동 등록</label>
          <small>등록 후 추가 기록에서 @멘션할 수 있습니다.</small>
          <button className="sm-primary">메모 등록</button>
        </form>}
        {screen==="detail"&&<>
          <article>
            <small><Phone/>{c.phone||"연락처 없음"} · {staff[c.by]} · {c.time}</small>
            <p>{c.text}</p>
            {!linked?<><div className="sm-row">
              <button className="sm-outline" onClick={()=>navigate("link")}><Link2/>주문 직접 연결</button>
              {c.compare&&<button onClick={receive}>가상 주문 접수</button>}
            </div>
            <small>{c.compare?"연락처 대조 켜짐 · 주문 메모 자동 등록 "+(c.auto?"켜짐":"꺼짐"):"연락처 대조 꺼짐"}</small></>:<>
              <Order o={linked}/>
              <div className="sm-row">
                <button className="sm-outline" onClick={()=>{jump(linked,last)}}>주문 보기<ArrowUpRight/></button>
                <small><Check/>주문 메모 등록됨</small>
              </div>
            </>}
          </article>
          <h4>추가 기록 · 모든 직원에게 공개</h4>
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
          {prior&&
            <div className="sm-event">최근 상담 · {prior.text}</div>}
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
          <small>메모 등록 시 위 상담 내용만 가상 주문에 추가됩니다. 원문과 추가 기록은 유지됩니다.</small>
          <div className="sm-row"><button className="sm-outline" onClick={back}>취소</button>
            <button className="sm-primary" onClick={()=>connect(order)}>연결하고 메모 등록</button></div>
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
          <textarea ref={input} rows={2} value={draft} placeholder="추가 기록 작성 · @직원" onChange={e=>edit(e.target.value,e.target.selectionStart)}
            onKeyDown={e=>{
              if(e.nativeEvent.isComposing)return
              if(e.key==="Escape")at(0)
              if(options.length&&["ArrowUp","ArrowDown","Enter"].includes(e.key)){
                e.preventDefault()
                if(e.key==="Enter")mention(options[index])
                else highlight((index+(e.key==="ArrowDown"?1:-1)+options.length)%options.length)
              }else if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();send()}
            }}/>
          <button className="sm-primary" aria-label="추가 기록 등록" disabled={!draft.trim()} onClick={send}><Send/></button>
        </div>
      </footer>}
    </aside>}
  </div>
}
