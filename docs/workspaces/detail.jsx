import {useState} from "react"
import {ChevronUp,ChevronDown,PanelRightClose,Check,CircleAlert,ArrowRight,MessageSquareText,Clock3} from "../../src/components/icons"
import {goods,money} from "./catalog"

export function Badge({children}) {
  const tone=/실패|부족|점검필요/.test(children)?"danger":/요청|대기|미답변|보류|미매칭|중복|품절|지연/.test(children)?"warning":/완료|정상|사용중|판매중|연동중/.test(children)?"success":/진행중|처리중|신규|실행중/.test(children)?"info":"neutral"
  return children?<span className={"badge "+tone}>{children}</span>:<span className="dim">—</span>
}
export function Pairs({items}){
  return <dl>{items.map(([label,value],i)=><div key={i}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
}
function Work({r,show}){
  const [filter,setFilter]=useState("실패")
  const end=r.state==="대기"?"—":r.state==="진행중"?"처리 중":r.at+" · 42초 소요"
  return <>
    <div className="line"><Badge>{r.state}</Badge><span className="dim">#{r.values[0]}</span></div>
    <h2>{r.title}</h2>
    <Pairs items={[["작업 대상",r.values[2]],["작업자",r.person],["시작 시간","2026.12.16 "+r.at],["처리 시간",end]]}/>
    <section>
      <div className="line spread"><h3>처리 결과</h3><b>{r.done} / {r.total}건</b></div>
      <div className="meter"><i style={{width:(r.done-r.failed)/r.total*100+"%"}}/><i style={{width:r.failed/r.total*100+"%"}}/></div>
      <div className="line counts"><span>성공 <b>{r.done-r.failed}</b></span><span>실패 <b>{r.failed}</b></span><span>남은 작업 <b>{r.total-r.done}</b></span></div>
    </section>
    {r.failed>0?<section>
      <div className="line spread"><h3>처리 내역</h3><button className="link" onClick={()=>setFilter(filter==="실패"?"전체":"실패")}>{filter==="실패"?"전체 보기":"실패만 보기"}</button></div>
      {Array.from({length:filter==="전체"?r.done:r.failed},(_,i)=><div className="event" key={i}>
        {i<r.failed?<CircleAlert className="red"/>:<Check className="green"/>}
        <div><strong>{goods[i%8]}</strong><small>DEMO-{8100+i} · {i<r.failed?["필수 옵션값이 비어 있습니다.","상품명이 허용 길이를 초과했습니다.","판매가를 확인해 주세요.","계정 연결을 확인해 주세요."][i]:"처리 완료"}</small></div>
      </div>)}
    </section>:<section>{r.done===r.total?"모든 대상이 정상 처리되었습니다.":"완료된 작업부터 결과가 표시됩니다."}</section>}
    <button className="outline wide" onClick={()=>show("작업결과 1:1 문의","작업번호 "+r.values[0]+"와 처리 결과를 첨부합니다. 시안에서는 문의가 접수되지 않습니다.")}><MessageSquareText/>작업결과 1:1 문의</button>
  </>
}
function Answer({r,notes,update}){
  const key="답변"+r.id
  const [log,showLog]=useState(false)
  return <>
    <div className="inquiry-detail-tabs" role="group" aria-label="문의 상세 보기">
      <button type="button" aria-pressed={!log} onClick={()=>showLog(false)}>요약</button>
      <button type="button" aria-pressed={log} onClick={()=>showLog(true)}>로그</button>
    </div>
    <div className="line"><Badge>{r.state}</Badge>{r.category}</div>
    <h2>{r.q[0]}</h2>
    {log?<section><h3>처리 로그</h3><p>{r.at}　문의 수집</p><p>{r.at}　담당자 배정 · 온라인팀</p>{r.state==="답변완료"&&<p>답변 전송 완료</p>}</section>:<><Pairs items={[["문의자",r.person],["쇼핑몰",r.shop],["상품명",r.item],["주문번호",r.category==="긴급메세지"?r.order:"주문 연결 없음"],["문의 시각","12.16 "+r.at]]}/>
    <section><h3>문의 내용</h3><p>{r.q[1]}</p></section>
    <section><div className="line spread"><h3>{r.state==="답변완료"?"등록한 답변":"답변 초안"}</h3>
    {r.state!=="답변완료"&&<button className="link" onClick={()=>update(key,r.q[2])}>예시 답변 넣기</button>}</div>
    {r.state==="답변완료"?<p>{r.q[2]}</p>:<><textarea aria-label="답변 초안" value={notes[key]||""} onChange={e=>update(key,e.target.value)} placeholder="고객에게 안내할 내용을 입력하세요."/><small>{notes[key]?"이 화면에 임시 보관됨 · ":""}실제 답변은 전송되지 않습니다.</small></>}
    </section></>}
  </>
}
function Candidates({p,r,notes,update}){
  const [choice,choose]=useState(0)
  const [query,setQuery]=useState("")
  const cat=p.name.startsWith("카테고리")
  const [setType,changeType]=useState(false)
  const candidates=Array.from({length:5},(_,j)=>cat?"쇼핑몰 > 디지털 > "+["키보드","마우스","프린터","모니터","케이블"][(j+r.id%3)%5]:setType?"사무용 세트 "+(j+1):goods[(j+r.id)%goods.length])
  const key="연결"+r.id
  return <>
    <div className="line"><Badge>{notes[key]?"연결안":"원본"}</Badge>{r.shop}</div><h2>{r.values[2]}</h2>
    <p>{notes[key]?"연결안 · "+notes[key]:r.values[3]}</p>
    <section>{cat?<h3>쇼핑몰 분류</h3>:<div className="switch"><button className={!setType?"active":""} onClick={()=>changeType(false)}>SKU상품</button><button className={setType?"active":""} onClick={()=>changeType(true)}>세트상품</button></div>}
    <input type="search" placeholder="후보 검색" value={query} onChange={e=>setQuery(e.target.value)}/>
    {candidates.map((v,i)=>v.toLowerCase().includes(query.toLowerCase())&&<button className={"candidate "+(choice===i?"chosen":"")} key={i} onClick={()=>choose(i)}>
      <input type="radio" checked={choice===i} readOnly tabIndex={-1}/><div>{v}<small>{cat?"분류 코드 C-"+(310+i):(setType?"SET-":"SKU-")+(2101+i+r.id)+" · "+r.values[3]+" · 가용 "+(32-i*4)+"개"}</small></div>
    </button>)}</section>
    <button className="primary wide" disabled={!candidates[choice].toLowerCase().includes(query.toLowerCase())} onClick={()=>update(key,candidates[choice])}><ArrowRight/>연결 미리보기</button>
    {notes[key]&&<button className="wide" onClick={()=>update(key,"")}>연결안 취소</button>}
  </>
}
function OrderInfo({p,r,notes,update}){
  const [memo,toggle]=useState(false), v=r.values,claim=p.kind==="claim"
  const key="메모"+v[2]
  return <>
    <div className="switch"><button className={!memo?"active":""} onClick={()=>toggle(false)}>요약</button><button className={memo?"active":""} onClick={()=>toggle(true)}>메모</button></div>
    <h2>{claim?v[3]:v[5]}</h2>
    <Pairs items={[["쇼핑몰 주문번호",v[2]],["쇼핑몰",claim?r.shop:v[1]],["처리 상태",<Badge>{claim?v[1]:v[0]}</Badge>]]}/>
    {memo?<section><h3>주문 메모</h3><textarea value={notes[key]||""} placeholder="가상 메모 작성" onChange={e=>update(key,e.target.value)}/><small>시안에서만 보관됩니다.</small></section>:
    <section><h3>{claim?"클레임 접수":"배송 정보"}</h3><Pairs items={claim?[["유형",v[0]],["사유",v[4]],["접수 시간",v[5]]]:[["주문자",v[3]],["수령자",v[4]],["출고처",p.name.startsWith("물류")?"물류센터":"본사창고"],["운송장",["배송중","배송완료","출고완료"].includes(v[0])?"가상택배 3100-22-"+(8100+r.id):"미등록"],["배송 요청","문 앞에 놓아 주세요."],...(v[0].includes("보류")?[["보류 사유","배송지 확인 중"]]:[])]}/></section>}
  </>
}
export function Detail({p,r,cols,move,close,notes,update,show,first,last}){
  const k=p.kind
  const title=({work:"작업 상세",inquiry:"문의 상세",order:"주문 상세",claim:"클레임 상세",match:"연결 대상",log:"변경 내역",config:"설정 상세",balance:"정산 근거",schedule:"실행 일정",import:"가져오기 검토"})[k]||"상세 정보"
  const props={p,r,notes,update,show}
  return <aside>
    <header className="line"><b>{title}</b><div className="push line">
      <button title="이전 행" disabled={first} onClick={()=>move(-1)}><ChevronUp/></button>
      <button title="다음 행" disabled={last} onClick={()=>move(1)}><ChevronDown/></button>
      <button title="상세 닫기" onClick={close}><PanelRightClose/></button>
    </div></header>
    <div className="inside" key={r.id}>
      {k==="work"?<Work {...props}/>:k==="inquiry"?<Answer {...props}/>:k==="match"?<Candidates {...props}/>:["order","claim"].includes(k)?<OrderInfo {...props}/>:<>
        <h2>{k==="log"?r.values[2]:r.values[0]}</h2>
        <Pairs items={cols.slice(1).map((c,i)=>[c,typeof r.values[i+1]==="number"?money(r.values[i+1]):r.values[i+1]])}/>
        {k==="log"&&<section><h3>{r.values[3]}</h3><div className="line"><del>{r.values[4]}</del><ArrowRight/><strong className="blue">{r.values[5]}</strong></div></section>}
        {k==="config"&&<section><h3>적용 범위</h3><p>{p.name==="내 정보 관리"?"내 계정":"온라인팀 · "+p.name}</p><small>설정과 인증 정보는 조회 예시로만 표시합니다.</small></section>}
        {k==="schedule"&&<section><h3>최근 실행</h3>{[0,1,2].map(i=><p className="line" key={i}><Clock3/>12.16 {15-i}:00 <Badge>{i?"완료":r.values[5]}</Badge></p>)}</section>}
        {k==="balance"&&<section><h3>금액 대조</h3><p>판매 금액에서 수수료와 공제액을 뺀 금액입니다.</p><b>{money(r.values[5])}원</b></section>}
        {k==="import"&&<section><h3>중복 검사</h3><p>{r.values[0]==="중복"?"이미 연결된 상품입니다.":"상품코드와 옵션을 확인하세요."}</p></section>}
      </>}
    </div>
  </aside>
}
