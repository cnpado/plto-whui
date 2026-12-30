import {useState} from "react"
import {createRoot} from "react-dom/client"
import {CircleAlert,Loader2,RefreshCw,TriangleAlert,X} from "@/components/icons"
import {Alert,AlertDescription,AlertTitle} from "@/components/ui/alert"
import {Button} from "@/components/ui/button"
import {FilterChip} from "@/components/ui/filter-chip"
import {Checkbox} from "@/components/ui/checkbox"
import {Input} from "@/components/ui/input"
import {Badge} from "@/components/ui/badge"
import {FieldError} from "@/components/ui/field-error"
import {LoadFailed} from "@/components/ui/load-failed"
import {Loading} from "@/components/ui/loading"
import {RadioItem} from "@/components/ui/radio-item"
import {Switch} from "@/components/ui/switch"
import {Table,TableBody,TableCell,TableHead,TableHeader,TableRow} from "@/components/ui/table"
import {ToggleGroup,ToggleGroupItem} from "@/components/ui/toggle-group"
import {installScrollbars} from "@/lib/overlay-scrollbars"
import {PortalContainerContext,bridgeShadowFocus} from "@/lib/portal"
import {cn} from "@/lib/utils"
import {CorpChip} from "@/ui/CorpChip"
import {DialogFooter} from "@/ui/DialogFooter"
import {DialogTitle} from "@/ui/DialogTitle"
import {OrderStatus} from "@/ui/StatusBadge"

// docs/design-tokens.md 「작업 창의 패널과 조작 영역」을 설명하는 예시다. 실제 기능이 아니고 주문과 상품은 모두 지어낸 것이다.
const state=location.hash.slice(1)
// 틀의 기본 폭은 문자 창에 맞춘 320px이다. 작업 창은 카드 폭을 모두 쓴다.
Object.assign(document.body.style,{display:"block",margin:"0",padding:"0"})
Object.assign(document.querySelector("main").style,{display:"block",width:"100%",maxWidth:"none",margin:"0",padding:"0"})
const shadow=document.querySelector("main").attachShadow({mode:"open"})
installScrollbars(shadow)
bridgeShadowFocus(shadow)
const style=document.createElement("style")
style.textContent=document.querySelector("#production").textContent
const root=document.createElement("div"),portal=document.createElement("div")
shadow.append(style,root,portal)

const RULES={
  main:"주 작업 하나만 흰 바탕에 바로 놓고 가장 넓은 자리를 줍니다.",
  side:"돕는 정보와 조건은 왼쪽 회색 면에 둡니다. 같은 대상에 함께 적용되는 것은 한 패널에 두고 거리로 구분합니다.",
  step:"순서가 있으면 번호를 붙이고, 아직 못 하는 단계에는 무엇을 하면 열리는지 한 줄로 보입니다.",
  foot:"버튼 줄은 아래에 고정합니다. 오른쪽 끝에 주 버튼 하나, 왼쪽 끝에 지금 끝내지 않는 동작을 둡니다.",
  warn:"누르기 전에 읽을 경고와 실패 이유는 스크롤되는 본문이 아니라 버튼 바로 위에 둡니다.",
  tab:"아래 내용이 다른 것으로 바뀌면 밑줄 탭입니다. 한 구역에 한 줄만 둡니다.",
  chip:"같은 목록에서 볼 것만 남기면 칩입니다. 맨 앞에 「전체」를 둡니다.",
  value:"짧은 낱말 2~3개로 값을 정하면 고르기 묶음입니다. 한 구역에 하나만 둡니다.",
  radio:"선택지가 문장이거나 고르면 입력이 달라지면 라디오입니다.",
  copy:"문구는 할 일만 한 줄, 버튼은 할 일을 이름으로 씁니다.",
}
const Mark=({n,on})=>on&&n>0?<span aria-hidden className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-label font-semibold text-primary-foreground tabular-nums">{n}</span>:null
function Page({rules,children}){
  const [on,set]=useState(true),mark=key=><Mark on={on} n={rules.indexOf(key)+1}/>
  return <div className="flex min-h-screen flex-col items-center gap-4 bg-muted p-4 text-table text-foreground">
    {children(mark)}
    {rules.length>0&&<div className="flex w-full max-w-[840px] flex-col gap-2">
      <label className="flex cursor-pointer items-center gap-2 font-medium"><Switch checked={on} onCheckedChange={set} aria-label="규칙 번호 보기"/>규칙 번호 보기</label>
      {on&&<ol className="grid gap-x-6 gap-y-2 sm:grid-cols-2">{rules.map((r,i)=><li key={r} className="flex items-start gap-2"><Mark on n={i+1}/><span>{RULES[r]}</span></li>)}</ol>}
    </div>}
  </div>
}
const Window=({label,className="",children})=><section aria-label={label} className={cn("w-full max-w-[840px] overflow-hidden rounded-lg bg-background shadow-elev-3",className)}>{children}</section>
const Title=({children,mark})=><header className="flex shrink-0 items-center justify-between py-3 pr-3 pl-5"><h2 className="flex items-center gap-2 text-title font-semibold">{children}{mark}</h2><Button variant="ghost" size="icon" aria-label="닫기"><X/></Button></header>
const Info=({label,children})=><div className="flex flex-col gap-1"><dt className="text-label text-muted-foreground">{label}</dt><dd>{children}</dd></div>
const Done=({text,onReset})=><Alert variant="success"><AlertTitle>{text}</AlertTitle><AlertDescription><button type="button" className="underline" onClick={onReset}>처음부터 보기</button></AlertDescription></Alert>
const wait=ms=>new Promise(r=>setTimeout(r,ms))

const CHECKS=["상품이 주문과 같음","구성품이 모두 있음","사용한 흔적이 없음"],RESULTS=["다시 판매","폐기","구매자에게 돌려보냄"]

// 정보를 보면서 순서대로 처리하는 창
function Inspect({fail}){
  const [checks,setChecks]=useState(fail?CHECKS:[]),[result,setResult]=useState(fail?"폐기":""),[busy,setBusy]=useState(false),[error,setError]=useState(fail?"서버에 연결하지 못했습니다. 다시 시도해 주세요.":""),[done,setDone]=useState("")
  const ready=checks.length===CHECKS.length
  const reset=()=>{setChecks([]);setResult("");setDone("");setError("")}
  async function save(){setError("");setBusy(true);await wait(700);setBusy(false);setDone("검수 결과를 저장했습니다")}
  return <Page rules={["main","side","step","foot","warn","copy"]}>{mark=><Window label="반품 상품 검수">
    <div className="flex max-sm:flex-col sm:h-[480px]">
      <aside aria-label="반품 정보" className="face-panel flex shrink-0 flex-col gap-4 bg-background p-5 sm:w-64 sm:overflow-y-auto">
        <strong className="flex items-start gap-2 text-body font-semibold">접이식 노트북 거치대 {mark("side")}</strong>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-1">
          <Info label="플토 상태"><OrderStatus status="반품회수완료"/></Info>
          <Info label="쇼핑몰">예시몰</Info>
          <Info label="주문번호">DEMO-2041</Info>
          <Info label="반품 사유">단순 변심</Info>
          <Info label="수량">1개</Info>
        </dl>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <Title mark={mark("main")}>반품 상품 검수</Title>
        <div className="flex min-h-0 flex-1 flex-col gap-6 px-5 pt-1 pb-5 sm:overflow-y-auto">
          {done?<Done text={done} onReset={reset}/>:<>
            <section className="flex flex-col gap-2"><h3 className="text-body font-semibold"><span className="mr-2 text-muted-foreground">1</span>받은 상품을 확인하세요</h3>
              {CHECKS.map(c=><label key={c} className="flex min-h-8 cursor-pointer items-center gap-2"><Checkbox disabled={busy} checked={checks.includes(c)} onCheckedChange={v=>setChecks(l=>v?[...l,c]:l.filter(x=>x!==c))}/>{c}</label>)}</section>
            <section className="flex flex-col gap-2"><h3 className="flex items-center text-body font-semibold"><span className="mr-2 text-muted-foreground">2</span><span className="mr-2">처리 방법을 고르세요</span>{mark("step")}</h3>
              {ready?<div role="radiogroup" aria-label="처리 방법" className="-mx-2 grid sm:grid-cols-3">{RESULTS.map(r=><RadioItem key={r} checked={result===r} onSelect={()=>{setResult(r);setError("")}}>{r}</RadioItem>)}</div>
                :<p className="text-muted-foreground">모두 확인하면 고를 수 있습니다.</p>}</section>
          </>}
        </div>
        {!done&&<footer className="flex shrink-0 flex-col gap-3 border-t border-table-line px-5 py-4">
          {result==="폐기"&&!error&&<Alert variant="warning"><AlertTitle className="flex items-center gap-2">폐기하면 재고로 되돌릴 수 없습니다 {mark("warn")}</AlertTitle></Alert>}
          {error&&<Alert variant="destructive"><AlertTitle className="flex items-center gap-2">저장하지 못했습니다 {mark("warn")}</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="flex items-center gap-2">
            <Button variant="outline" disabled={busy} onClick={()=>setDone("나중에 처리하도록 남겼습니다")}>나중에</Button>{mark("foot")}
            <span className="ml-auto">{mark("copy")}</span>
            <Button disabled={!ready||!result||busy} onClick={save}>{busy&&<Loader2 className="motion-safe:animate-spin"/>}검수 결과 저장</Button>
          </div>
        </footer>}
      </div>
    </div>
  </Window>}</Page>
}

// 같은 내용을 규칙 없이 한 바탕에 이어 놓은 모습. 비교용이다.
function Before(){
  return <Page rules={[]}>{()=><><Window label="규칙 적용 전">
    <Title>반품 상품 검수</Title>
    <div className="flex flex-col gap-3 px-5 pb-5">
      <p>접이식 노트북 거치대 · 예시몰 · DEMO-2041 · 단순 변심 · 1개</p>
      <p className="flex items-center gap-2">플토 상태 <OrderStatus status="반품회수완료"/></p>
      <Alert><AlertTitle>검수 안내</AlertTitle><AlertDescription>검수를 저장하면 처리 기록이 남고 목록에서 자동으로 빠집니다. 나머지 건은 계속 표시됩니다.
        <Button variant="outline" size="sm" className="mt-2">나중에</Button></AlertDescription></Alert>
      {CHECKS.map(c=><label key={c} className="flex min-h-8 items-center gap-2"><Checkbox/>{c}</label>)}
      <div role="radiogroup" aria-label="처리 방법">{RESULTS.map(r=><RadioItem key={r} checked={r==="폐기"} onSelect={()=>{}}>{r}</RadioItem>)}</div>
      <p className="text-label text-warning-fg">폐기하면 재고로 되돌릴 수 없습니다.</p>
      <div className="flex gap-2"><Button>확인</Button><Button variant="outline">취소</Button></div>
    </div>
  </Window>
  <ul className="flex w-full max-w-[840px] list-disc flex-col gap-1 pl-5">
    <li>읽는 정보와 누르는 곳이 이어져 어디부터 해야 할지 보이지 않습니다.</li>
    <li>「나중에」가 회색 안내 안에 묻히고, 폐기 경고는 작은 글씨라 지나치기 쉽습니다.</li>
    <li>안내가 시스템 동작을 설명하고, 「확인」은 무엇을 하는지 알려 주지 않습니다.</li>
  </ul></>}</Page>
}

// 조건을 정하고 표에서 고르는 창. 주 작업은 표다.
const GOODS=[["블루투스 스피커","D-101",24],["모니터 받침대","D-102",8],["충전 케이블 2m","D-103",130],["무선 마우스","D-104",0],["노트북 파우치","D-105",41],["웹캠 덮개","D-106",15]]
function Stock(){
  const [way,setWay]=useState("add"),[count,setCount]=useState("10"),[reason,setReason]=useState("입고"),[on,setOn]=useState(["D-101"]),[done,setDone]=useState("")
  const n=/^\d{1,4}$/.test(count)?Number(count):null,next=v=>n==null?null:way==="add"?v+n:v-n
  const short=GOODS.filter(g=>on.includes(g[1])&&next(g[2])<0)
  const all=on.length===GOODS.length
  return <Page rules={["main","side","foot","warn","copy"]}>{mark=><Window label="재고 한 번에 조정" className="max-w-[960px]">
    <div className="flex flex-col sm:h-[480px]">
      <Title>재고 한 번에 조정</Title>
      {done?<div className="flex-1 px-5 pb-5"><Done text={done} onReset={()=>setDone("")}/></div>:<div className="flex min-h-0 flex-1 gap-4 px-5 pb-4 max-sm:flex-col">
        <div aria-label="고른 상품에 적용할 조건" role="group" className="face-panel flex shrink-0 flex-col gap-6 rounded-lg bg-background p-4 sm:w-80 sm:overflow-y-auto">
          <section className="flex flex-col gap-2"><h3 className="flex items-center gap-2 text-label font-semibold">조정 {mark("side")}</h3>
            <div className="flex items-center gap-2"><ToggleGroup type="single" variant="segmented" aria-label="조정 방향" value={way} onValueChange={v=>v&&setWay(v)}><ToggleGroupItem value="add">늘리기</ToggleGroupItem><ToggleGroupItem value="cut">줄이기</ToggleGroupItem></ToggleGroup>
              <Input aria-label="조정 수량" className="w-20 text-right" value={count} onChange={e=>setCount(e.target.value)}/>개</div>
            {n==null&&<p className="text-label text-danger-fg">0부터 9999까지 입력하세요.</p>}</section>
          <section className="flex flex-col gap-2"><h3 className="text-label font-semibold">사유</h3>
            <div role="radiogroup" aria-label="사유" className="-mx-2">{["입고","실사 차이","파손"].map(r=><RadioItem key={r} checked={reason===r} onSelect={()=>setReason(r)}>{r}</RadioItem>)}</div></section>
        </div>
        <div role="group" aria-label="상품" className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
          <h3 className="flex items-center gap-2 font-semibold">조정할 상품을 고르세요 {mark("main")}</h3>
          <div className="min-h-0 flex-1 overflow-y-auto"><Table className="text-table"><TableHeader><TableRow><TableHead className="w-10"><Checkbox aria-label="모두 선택" checked={all||on.length>0&&"indeterminate"} onCheckedChange={()=>setOn(all?[]:GOODS.map(g=>g[1]))}/></TableHead><TableHead>상품</TableHead><TableHead className="text-right">지금</TableHead><TableHead className="text-right">조정 후</TableHead></TableRow></TableHeader>
            <TableBody>{GOODS.map(([name,code,v])=>{const picked=on.includes(code),after=next(v);return <TableRow key={code}><TableCell><Checkbox aria-label={name+" 선택"} checked={picked} onCheckedChange={x=>setOn(l=>x?[...l,code]:l.filter(c=>c!==code))}/></TableCell><TableCell>{name} <span className="text-label text-muted-foreground">{code}</span></TableCell><TableCell className="text-right tabular-nums">{v}</TableCell><TableCell className={"text-right tabular-nums "+(picked&&after<0?"font-semibold text-danger-fg":picked?"font-semibold":"text-muted-foreground")}>{picked&&after!=null?after:"-"}</TableCell></TableRow>})}</TableBody></Table></div>
        </div>
      </div>}
      {!done&&<footer className="flex shrink-0 flex-col gap-3 border-t border-table-line px-5 py-4">
        {short.length>0&&<Alert variant="destructive"><AlertTitle className="flex items-center gap-2">재고가 0보다 작아지는 상품이 {short.length}개 있습니다 {mark("warn")}</AlertTitle><AlertDescription>수량을 줄이거나 선택에서 빼 주세요.</AlertDescription></Alert>}
        <div className="flex items-center justify-end gap-2">{mark("foot")}{mark("copy")}<Button disabled={!on.length||!n||short.length>0} onClick={()=>setDone(`상품 ${on.length}개의 재고를 조정했습니다`)}>{on.length}개 재고 조정</Button></div>
      </footer>}
    </div>
  </Window>}</Page>
}

// 입력이 한두 개인 작은 창은 나누지 않는다.
function Small(){
  const [text,setText]=useState("")
  return <Page rules={[]}>{()=><><Window label="주문보류" className="max-w-[400px]"><Title>주문보류</Title>
    <div className="flex flex-col gap-2 px-5 pb-5"><label className="flex flex-col gap-2">보류 사유<Input value={text} onChange={e=>setText(e.target.value)} placeholder="예: 구매자 주소 확인 중"/></label></div>
    <footer className="flex justify-end px-5 pb-5"><Button disabled={!text.trim()}>주문 보류</Button></footer></Window>
    <p className="w-full max-w-[400px]">입력이 한두 개뿐이면 패널로 나누지 않습니다.</p></>}</Page>
}

// 「탭과 고르기」. 같은 창을 한 모양으로만 만든 것과 뜻에 따라 나눈 것을 비교한다.
const COUPONS=[["봄맞이 할인","5%",true],["첫 구매 감사","10%",false],["주말 특가","7%",true]]
function Choices({before}){
  const [tab,setTab]=useState("new"),[way,setWay]=useState("rate"),[end,setEnd]=useState("hand"),[only,setOnly]=useState("all")
  const group=(label,value,set,items)=><ToggleGroup type="single" variant="segmented" aria-label={label} value={value} onValueChange={v=>v&&set(v)}>{items.map(([k,t])=><ToggleGroupItem key={k} value={k}>{t}</ToggleGroupItem>)}</ToggleGroup>
  const TABS=[["new","쿠폰 만들기"],["log","발급 기록"]],ENDS=[["hand","직접 끝내기"],["date","정한 날에 끝내기"]],LIST=[["all","전체"],["star","즐겨찾기"]]
  const list=COUPONS.filter(c=>only==="all"||c[2])
  return <Page rules={before?[]:["tab","chip","value","radio"]}>{mark=><><Window label="쿠폰 관리">
    <Title>쿠폰 관리</Title>
    {before?<div className="px-5">{group("쿠폰 화면",tab,setTab,TABS)}</div>
      :<div className="flex items-center gap-2 px-2"><ToggleGroup type="single" variant="line" aria-label="쿠폰 화면" className="w-auto" value={tab} onValueChange={v=>v&&setTab(v)}>{TABS.map(([k,t])=><ToggleGroupItem key={k} value={k}>{t}</ToggleGroupItem>)}</ToggleGroup>{mark("tab")}</div>}
    {tab==="log"?<p className="px-5 py-8 text-muted-foreground">아직 발급한 쿠폰이 없습니다.</p>:<div className="flex gap-4 px-5 pt-3 pb-5 max-sm:flex-col">
      <div role="group" aria-label="쿠폰 조건" className="face-panel flex shrink-0 flex-col gap-6 rounded-lg bg-background p-4 sm:w-80">
        <section className="flex flex-col gap-2"><h3 className="flex items-center gap-2 text-label font-semibold">할인 {mark("value")}</h3>
          <div className="flex items-center gap-2">{group("할인 방식",way,setWay,[["rate","비율"],["won","금액"]])}<Input aria-label="할인 값" className="w-24 text-right" defaultValue="5"/>{way==="rate"?"%":"원"}</div></section>
        <section className="flex flex-col gap-2"><h3 className="flex items-center gap-2 text-label font-semibold">종료 {mark("radio")}</h3>
          {before?group("종료 방법",end,setEnd,ENDS):<div role="radiogroup" aria-label="종료 방법" className="-mx-2">{ENDS.map(([k,t])=><RadioItem key={k} checked={end===k} onSelect={()=>setEnd(k)}>{t}</RadioItem>)}</div>}
          {end==="date"&&<Input aria-label="끝낼 날" defaultValue="2027-01-31"/>}</section>
      </div>
      <div role="group" aria-label="지난 쿠폰" className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-center gap-2">{before?group("쿠폰 목록",only,setOnly,LIST):<><div role="group" aria-label="쿠폰 목록" className="flex gap-1">{LIST.map(([k,t])=><FilterChip key={k} pressed={only===k} onPressedChange={()=>setOnly(k)}>{t}</FilterChip>)}</div>{mark("chip")}</>}</div>
        <Table className="text-table"><TableHeader><TableRow><TableHead>쿠폰</TableHead><TableHead className="text-right">할인</TableHead></TableRow></TableHeader>
          <TableBody>{list.map(([name,rate])=><TableRow key={name}><TableCell>{name}</TableCell><TableCell className="text-right tabular-nums">{rate}</TableCell></TableRow>)}</TableBody></Table>
      </div>
    </div>}
  </Window>
  {before&&<p className="w-full max-w-[840px]">화면 바꾸기, 값 정하기, 목록 거르기 네 곳이 모두 같은 모양이라 누르기 전에는 무엇이 바뀌는지 알 수 없습니다.</p>}</>}</Page>
}

// 전수조사(docs/consistency-audit-2026-12-30.md)의 이전과 지금. 「이전」은 고치기 전 화면의 클래스를 그대로 옮긴 것이고, 「지금」은 실제 화면이 쓰는 컴포넌트다.
const Sample=({from,children})=><li className="flex min-w-0 flex-col gap-2"><span className="text-label text-muted-foreground">{from}</span><div className="flex min-h-24 flex-1 flex-col justify-center rounded-md border border-table-line p-3">{children}</div></li>
const Group=({title,note,children})=><section className="flex flex-col gap-3"><div><h3 className="text-body font-semibold">{title}</h3><p className="text-muted-foreground">{note}</p></div><ul className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</ul></section>
const Retry=({variant="outline",size="sm",icon,children="다시 불러오기"})=><Button variant={variant} size={size}>{icon&&<RefreshCw/>}{children}</Button>
function Messages({before}){
  return <div className="min-h-screen bg-muted p-4 text-table text-foreground"><div className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 rounded-lg bg-background p-5">{before?<>
    <Group title="불러오지 못함" note="같은 상황인데 글자색, 면, 버튼이 모두 다릅니다.">
      <Sample from="가격 일괄 조정"><div className="flex flex-col items-center gap-2"><p className="text-danger-fg">상품 조회에 실패했습니다. 다시 시도해 주세요.</p><Retry icon/></div></Sample>
      <Sample from="주소 검색"><div className="flex flex-col items-center gap-3"><span className="flex items-center gap-2 text-danger-fg"><CircleAlert className="size-4"/>주소를 불러오지 못했습니다.</span><Retry size="default">다시 시도</Retry></div></Sample>
      <Sample from="이미지 보관함"><div className="flex flex-col items-center gap-3 text-center"><p className="text-body">메모 서버에 연결하지 못했습니다.</p><Retry size="default" icon/></div></Sample>
      <Sample from="상품 분류"><div className="flex flex-col items-center gap-2 text-center text-muted-foreground"><p>분류를 불러오지 못했습니다.</p><Retry/></div></Sample>
      <Sample from="통합 출고 관리"><p className="px-3 py-2 text-warning-fg">주문을 조회할 수 없습니다. 다시 검색하세요.</p><p className="text-center text-muted-foreground">조건에 맞는 주문이 없습니다.</p></Sample>
      <Sample from="클레임 목록"><p className="rounded-md bg-warning-bg px-3 py-2 text-warning-fg">클레임을 조회하지 못했습니다. 잠시 뒤 다시 확인합니다.</p></Sample>
      <Sample from="주문 상세 로그"><p className="text-destructive">로그를 불러오지 못했습니다. 새로고침해 주세요.</p></Sample>
      <Sample from="문자 발송"><Alert variant="destructive"><AlertTitle>발신 계정 확인 필요</AlertTitle><AlertDescription>서버 PC의 Beeper에서 Google Messages를 연결하세요.</AlertDescription></Alert></Sample>
    </Group>
    <Group title="저장하지 못함" note="붉은 상자와 붉은 글자가 섞여 있고, 빨강도 두 가지입니다.">
      <Sample from="주문재확인 처리"><Alert variant="destructive"><AlertTitle>저장하지 못했습니다</AlertTitle><AlertDescription>메모 서버에 연결하지 못했습니다.</AlertDescription></Alert></Sample>
      <Sample from="보류, 출고지시"><p className="rounded-md bg-danger-bg px-3 py-2 text-danger-fg">처리 결과를 확인하지 못했습니다.</p></Sample>
      <Sample from="템플릿 설정"><Alert variant="destructive" icon={null}><AlertDescription>플토가 템플릿을 저장하지 못했습니다.</AlertDescription></Alert></Sample>
      <Sample from="머리말·꼬리말 템플릿"><p className="text-destructive">플토가 템플릿을 저장하지 못했습니다.</p></Sample>
      <Sample from="주문 정보 저장"><span className="inline-flex items-center gap-1 text-label text-destructive"><TriangleAlert className="size-4"/>고칠 곳 2개가 있어 저장할 수 없습니다.</span></Sample>
      <Sample from="주문 상세 메모"><p className="text-caption text-destructive">메모를 저장하지 못했습니다.</p></Sample>
    </Group>
    <Group title="누르기 전에 읽을 주의" note="결과가 크게 달라지는 주의가 작은 글자나 검은 글자로만 보이는 곳이 있습니다.">
      <Sample from="주문재확인 처리"><Alert variant="warning"><AlertTitle>차감했던 SKU상품 재고가 복구됩니다.</AlertTitle></Alert></Sample>
      <Sample from="마스터상품 저장"><Alert variant="warning" icon={null}><AlertDescription>고른 쇼핑몰의 상품명이 모두 바뀝니다.</AlertDescription></Alert></Sample>
      <Sample from="출고지시"><p className="text-label text-warning-fg">출고지시하는 주문의 묶음번호가 바뀝니다.</p></Sample>
      <Sample from="머리말·꼬리말 템플릿"><p className="font-medium">이 템플릿을 쓰는 다른 상품 127개도 함께 바뀝니다.</p></Sample>
      <Sample from="로젠 송장 등록"><p className="rounded-md bg-warning-bg px-3 py-2 text-body text-warning-fg">상품명이 다른 송장 1건을 분할 포장으로 연결했습니다.</p></Sample>
      <Sample from="송장 등록 버튼 줄"><p className="text-warning-fg">묶음을 고르지 않은 송장이 1건 있습니다</p></Sample>
    </Group>
  </>:<>
    <Group title="입력칸 하나가 틀림" note="그 칸 바로 아래 붉은 작은 글자. 글자만 붉게 쓰는 것은 여기뿐입니다.">
      <Sample from="FieldError"><label className="flex flex-col gap-1"><span className="text-label text-muted-foreground">탭 이름</span><Input aria-invalid defaultValue=""/></label><FieldError className="mt-1">탭 이름을 입력하세요.</FieldError></Sample>
    </Group>
    <Group title="불러오지 못함" note="목록이 들어올 자리 가운데에 붉은 아이콘, 검은 글자, 다시 불러오기 버튼. 빈 목록 문구는 함께 보이지 않습니다.">
      <Sample from="LoadFailed · 가격 일괄 조정"><LoadFailed reload={()=>{}}>상품을 불러오지 못했습니다.</LoadFailed></Sample>
      <Sample from="LoadFailed · 통합 출고 관리"><LoadFailed reload={()=>{}}>주문을 불러오지 못했습니다.</LoadFailed></Sample>
      <Sample from="이전 목록이 남아 있을 때 · 클레임"><Alert variant="warning"><AlertTitle>최근 상태를 확인하지 못했습니다</AlertTitle><AlertDescription>이전 목록을 보여 줍니다.</AlertDescription></Alert></Sample>
    </Group>
    <Group title="저장하지 못함" note="버튼 바로 위 붉은 상자. 아이콘과 제목이 늘 있고 이유는 검은 글자입니다.">
      <Sample from="Alert destructive · 보류"><Alert variant="destructive"><AlertTitle>처리 결과를 확인하지 못했습니다</AlertTitle><AlertDescription>목록에서 상태를 확인한 뒤 다시 시도하세요.</AlertDescription></Alert></Sample>
      <Sample from="Alert destructive · 템플릿"><Alert variant="destructive"><AlertTitle>템플릿을 저장하지 못했습니다</AlertTitle><AlertDescription>바뀐 상품은 없습니다. 잠시 후 다시 시도하세요.</AlertDescription></Alert></Sample>
      <Sample from="Alert destructive · 주문 정보 저장"><Alert variant="destructive"><AlertTitle>고칠 곳 2개가 있어 저장할 수 없습니다</AlertTitle></Alert></Sample>
    </Group>
    <Group title="누르기 전에 읽을 주의" note="버튼 바로 위 노란 상자. 누르면 달라지는 결과가 있을 때만 씁니다.">
      <Sample from="Alert warning · 출고지시"><Alert variant="warning"><AlertTitle>출고지시하는 주문의 묶음번호가 바뀝니다</AlertTitle></Alert></Sample>
      <Sample from="Alert warning · 템플릿"><Alert variant="warning"><AlertTitle>다른 상품 127개도 함께 바뀝니다</AlertTitle><AlertDescription>판매중인 상품은 수정대기가 되고, 쇼핑몰에는 상품전송을 해야 반영됩니다.</AlertDescription></Alert></Sample>
    </Group>
    <Group title="진행, 성공, 참고" note="할 일이 없는 안내에는 색을 쓰지 않습니다.">
      <Sample from="Loading · 불러오는 중"><Loading>상품을 불러오는 중…</Loading></Sample>
      <Sample from="Alert success · 창이 끝난 결과"><Alert variant="success"><AlertTitle>쇼핑몰 상품 8개의 가격을 저장했습니다</AlertTitle><AlertDescription>쇼핑몰에는 상품전송을 해야 반영됩니다.</AlertDescription></Alert></Sample>
      <Sample from="참고 글"><p className="text-label text-muted-foreground">적은 사유는 주문 메모로 저장됩니다.</p></Sample>
    </Group>
  </>}</div></div>
}

// 창의 제목, 버튼 줄, 배지. 창 대신 같은 폭의 상자에 담아 나란히 견준다.
const Shell=({from,children})=><li className="flex min-w-0 flex-col gap-2"><span className="text-label text-muted-foreground">{from}</span><div className="flex flex-1 flex-col justify-between overflow-hidden rounded-lg border border-table-line">{children}</div></li>
const Body=({children="창의 내용"})=><p className="px-5 pt-1 pb-5 text-muted-foreground">{children}</p>
const Ends=({action="저장"})=><><Button variant="outline">취소</Button><Button>{action}</Button></>
const OldTitle=({children})=><header className="flex items-center justify-between py-3 pr-3 pl-5"><h2 className="text-title font-semibold">{children}</h2><Button variant="ghost" size="icon" aria-label="닫기"><X/></Button></header>
const oldBadge="inline-flex h-5 items-center rounded px-2 font-medium"
function Dialogs({before}){
  return <div className="min-h-screen bg-muted p-4 text-table text-foreground"><div className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 rounded-lg bg-background p-5">{before?<>
    <Group title="버튼 줄 여섯 가지" note="바탕, 선, 위아래 여백이 창마다 다릅니다.">
      <Shell from="주문·상품 저장, 송장 등록 · 회색 면"><OldTitle>주문 정보 저장</OldTitle><Body/><footer className="face-panel flex justify-end gap-2 bg-background px-5 py-3"><Ends/></footer></Shell>
      <Shell from="머리말·꼬리말 템플릿 · 흰 바탕과 선"><OldTitle>머리말·꼬리말 템플릿</OldTitle><Body/><footer className="flex justify-end gap-2 border-t border-table-line px-5 py-3"><Ends/></footer></Shell>
      <Shell from="주문재확인 처리 · 위아래 16px"><OldTitle>주문재확인 처리</OldTitle><Body/><footer className="flex justify-end gap-2 border-t border-table-line px-5 py-4"><Ends action="플토에 반영"/></footer></Shell>
      <Shell from="가격 일괄 조정 · 선 없음"><OldTitle>가격 일괄 조정</OldTitle><Body/><footer className="flex justify-end gap-2 px-5 py-4"><Ends action="가격 저장"/></footer></Shell>
      <Shell from="보류, 출고지시 · 아래만 20px"><OldTitle>출고보류</OldTitle><Body/><footer className="flex justify-end gap-2 px-5 pb-5"><Ends action="출고보류"/></footer></Shell>
      <Shell from="카테고리 템플릿 설정 · 진한 선"><OldTitle>카테고리 템플릿 설정</OldTitle><Body/><footer className="flex justify-end gap-2 border-t border-border px-5 py-3"><Ends action="설정"/></footer></Shell>
    </Group>
    <Group title="저장하지 않고 나갈 때" note="되돌릴 수 없는 같은 선택인데 버튼 색과 자리가 다릅니다.">
      <Shell from="상품 수정 · 가운데 창"><div className="p-6 text-body"><h3 className="text-title font-semibold">저장하지 않고 닫을까요?</h3><p className="mt-2 text-muted-foreground">수정한 내용이 있습니다. 지금 닫으면 저장되지 않습니다.</p><div className="mt-5 flex justify-end gap-2"><Button variant="outline">계속 수정</Button><Button variant="destructive">저장하지 않고 닫기</Button></div></div></Shell>
      <Shell from="머리말·꼬리말 템플릿 · 버튼 줄 안"><OldTitle>머리말·꼬리말 템플릿</OldTitle><Body/><footer className="flex flex-wrap items-center justify-end gap-2 border-t border-table-line px-5 py-3"><p className="mr-auto min-w-0"><b className="font-medium">저장하지 않은 내용이 있습니다.</b> 버리고 넘어가면 사라집니다.</p><Button variant="outline">돌아가기</Button><Button>버리기</Button></footer></Shell>
    </Group>
    <Group title="구역 제목과 배지" note="제목이 13px, 14px, 16px, 배지 글자가 11px과 12px로 나뉘었습니다.">
      <Sample from="마스터상품 저장 · 13px"><h4 className="font-semibold">함께 저장할 항목</h4></Sample>
      <Sample from="송장 등록 · 창 제목과 같은 16px"><h4 className="text-title font-semibold">송장 3건을 모두 연결했습니다</h4></Sample>
      <Sample from="메모·법인 11px, 분류 12px, 옅은 면"><p className="flex flex-wrap items-center gap-2"><span className={cn(oldBadge,"bg-success-fill text-caption text-success-fg")}>세트</span><span className={cn(oldBadge,"bg-secondary text-label text-secondary-foreground")}>마스터상품</span><span className={cn(oldBadge,"bg-success-bg text-label text-success-fg")}>저장 예정</span></p></Sample>
    </Group>
  </>:<>
    <Group title="버튼 줄 두 가지" note="창 안에 회색 패널이 있으면 흰 바탕과 선, 없으면 회색 면입니다. 위아래 여백은 늘 12px입니다.">
      <Shell from="DialogFooter · 패널이 없는 창"><DialogTitle title="주문 정보 저장" onClose={()=>{}}/><Body/><DialogFooter><Ends/></DialogFooter></Shell>
      <Shell from="DialogFooter panels · 패널이 있는 창"><DialogTitle title="주문재확인 처리" onClose={()=>{}}/><Body/><DialogFooter panels><Ends action="플토에 반영"/></DialogFooter></Shell>
      <Shell from="notice · 안내는 버튼 바로 위 흰 바탕"><DialogTitle title="출고보류" onClose={()=>{}}/><Body/><DialogFooter notice={<Alert variant="destructive"><AlertDescription>처리 결과를 확인하지 못했습니다. 목록에서 상태를 확인하세요.</AlertDescription></Alert>}><Ends action="출고보류"/></DialogFooter></Shell>
    </Group>
    <Group title="회색 면 위의 안내" note="색 면은 흰 바탕에만 둡니다. 회색 패널 안에서는 같은 Alert가 면 없이 아이콘과 글로 보입니다.">
      <Sample from="Alert · 흰 바탕"><Alert variant="warning"><AlertTitle>다시 돌아온 주문</AlertTitle><AlertDescription>신규주문에서 출고대기로 바꾼 적이 있습니다.</AlertDescription></Alert></Sample>
      <Sample from="Alert · 회색 패널 안"><div className="face-panel flex flex-col gap-4 rounded-lg bg-background p-4"><Alert variant="warning"><AlertTitle>다시 돌아온 주문</AlertTitle><AlertDescription>신규주문에서 출고대기로 바꾼 적이 있습니다.</AlertDescription></Alert><Alert variant="destructive"><AlertDescription>이름을 저장하지 못했습니다. 다시 시도하세요.</AlertDescription></Alert></div></Sample>
      <Sample from="Input · 회색 패널 안의 오류"><div className="face-panel rounded-lg bg-background p-4"><Input aria-label="할인율" aria-invalid defaultValue="120"/></div></Sample>
    </Group>
    <Group title="저장하지 않고 나갈 때" note="어느 화면에서나 같은 확인 창(LeaveDialog)이 뜹니다. 실제 창은 확인 창 미리보기에서 봅니다.">
      <Shell from="상품 수정, 템플릿, 출고 탭"><div className="p-5 text-body"><h3 className="text-title font-semibold">저장하지 않고 닫을까요?</h3><p className="mt-2 text-muted-foreground">수정한 내용이 있습니다. 지금 닫으면 저장되지 않습니다.</p><div className="mt-5 flex justify-end gap-2"><Button variant="outline">계속 수정</Button><Button variant="destructive">저장하지 않고 닫기</Button></div></div></Shell>
    </Group>
    <Group title="구역 제목과 배지" note="창 안 구역 제목은 14px 하나, 배지 글자는 11px 하나이고 색은 tone으로만 정합니다.">
      <Sample from="panel-heading"><h4 className="panel-heading">함께 저장할 항목</h4></Sample>
      <Sample from="panel-heading · 송장 등록"><h4 className="panel-heading">송장 3건을 모두 연결했습니다</h4></Sample>
      <Sample from="Badge tone, 법인 배지"><p className="flex flex-wrap items-center gap-2"><Badge tone="success">세트</Badge><Badge>마스터상품</Badge><Badge tone="success">저장 예정</Badge><Badge tone="danger">취소요청</Badge><CorpChip corp="예시"/></p></Sample>
    </Group>
  </>}</div></div>
}

const content={dialogs:<Dialogs/>,"dialogs-before":<Dialogs before/>,messages:<Messages/>,"messages-before":<Messages before/>,choices:<Choices/>,"choices-before":<Choices before/>,before:<Before/>,after:<Inspect/>,failed:<Inspect fail/>,table:<Stock/>,small:<Small/>}[state]
createRoot(root).render(<PortalContainerContext.Provider value={portal}>{content}</PortalContainerContext.Provider>)
parent.postMessage({type:"preview-size",height:{small:320,before:680,choices:520,"choices-before":440,messages:900,"messages-before":900,dialogs:900,"dialogs-before":900}[state]??760},"*")
