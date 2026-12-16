import { useEffect, useRef, useState } from "react"
import { ArrowLeft, AtSign, Check, Link2, MessagesSquare, Plus, RefreshCw, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input, Textarea } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { workTabKey } from "@/bridge/erp-shell"
import type { ErpGrid } from "@/bridge/erp-grid"
import { automaticOrder, connectTeamServer, register, request, samePhone, SessionExpired, type Feed, type Note, type Order, type Session, type Settings } from "@/bridge/team-memos"
import { useAdminSession } from "./SystemSettings"

const blank = { name: "", phone: "", compare: false, auto: false }
const date = (at: number) => new Date(at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })
const accountNow = () => workTabKey()?.split(":").slice(-2).join(":") ?? ""
const matches = (n: Note, me: string) => n.messages.some(m => m.to.includes(me) && !m.seen.includes(me))
const title = (n: Note) => n.name || n.phone || n.messages[0].by
const includes = (text: string, word: string) => text.toLowerCase().replace(/[\s-]/g,"").includes(word.toLowerCase().replace(/[\s-]/g,""))

export function TeamMemos({ grid }: { grid?: ErpGrid }) {
  const [account, setAccount] = useState(accountNow)
  useEffect(() => {
    const timer = window.setInterval(() => setAccount(accountNow()), 1000)
    return () => clearInterval(timer)
  }, [])
  return account ? <Panel key={account} account={account} grid={grid}/> : null
}

function Panel({ account, grid }: { account: string; grid?: ErpGrid }) {
  const [open, show] = useState(false)
  const [url, setUrl] = useState("https://apps.khplaza.co.kr:8743")
  const [key, setKey] = useState("")
  const [session, connect] = useState<Session>()
  const [feed, setFeed] = useState<Feed>()
  useAdminSession(feed?.admin ? session : undefined)
  const [screen, view] = useState<"list"|"new"|"detail"|"link"|"settings">("list")
  const [query, search] = useState("")
  const [only, filter] = useState(false)
  const [id, select] = useState("")
  const [chosen, choose] = useState<Order>()
  const [form, edit] = useState<Settings>(blank)
  const [text, type] = useState("")
  const [problem, error] = useState("")
  const [offline, warn] = useState("")
  const [busy, wait] = useState(false)
  const lock = useRef(false)
  const active = useRef(grid)
  const alive = useRef(true)
  const [revision, refresh] = useState(0)
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])
  useEffect(() => { active.current = grid }, [grid])
  const current = () => alive.current && accountNow() === account && grid === active.current
  const orders = open && session ? grid?.memoOrders(account) ?? [] : []
  const note = feed?.notes.find(n => n.id === id)
  const count = feed?.notes.filter(n => matches(n, feed.me)).length ?? 0
  const mention = text.match(/(?:^|\s)@([가-힣\w.-]*)$/u)
  const target = note?.link ?? note?.pending
  const visible = feed?.notes.filter(n => (!only || matches(n,feed.me)) &&
    includes([title(n), n.phone,n.link?.number,...n.messages.map(m=>m.text)].join(" "),query)) ?? []

  useEffect(() => {
    if (!session) return
    let live = true
    let loading = false
    async function poll(s: Session) {
      if (loading || lock.current || !current()) return
      loading = true
      try {
        const next = await request<Feed>(s, "list")
        if (!live || lock.current || !current()) return
        setFeed(next)
        warn("")
        if (!grid || document.hidden || grid.screenStatus !== "신규주문") return
        const rows = grid.memoOrders(account)
        for (const n of next.notes) {
          if (n.id === id && open && screen !== "list") continue
          const order = automaticOrder(n, rows)
          if (!order || next.notes.some(other => other.id !== n.id && other.compare && !other.link && other.phone === n.phone)) continue
          await run(async () => {
            await register(s, grid, n, order, true, current)
            refresh(v => v+1)
          }, true)
          break
        }
      } catch (err) {
        if (live && err instanceof SessionExpired) {
          connect(undefined)
          setFeed(undefined)
          go("list")
        }
        if (live) warn("동기화 실패 · 서버 연결과 인증을 확인하세요.")
      } finally { loading = false }
    }
    void poll(session)
    const timer = window.setInterval(() => void poll(session), 15000)
    return () => { live = false; clearInterval(timer) }
  }, [session, grid, revision, id, open, screen])

  async function run(action: () => Promise<void>, automatic = false) {
    if (lock.current || !current()) return
    lock.current = true
    wait(true)
    error("")
    try { await action() }
    catch (err) { error(err instanceof Error ? err.message : "연결을 확인해 주세요.") }
    finally {
      lock.current = false
      wait(false)
      if (!automatic) refresh(n => n+1)
    }
  }

  function go(next: typeof screen, n?: Note) {
    error("")
    choose(undefined)
    search("")
    if (next === "new") edit(blank)
    if (n) {
      select(n.id)
      if (next === "settings") edit({ name: n.name, phone: n.phone, compare: n.compare, auto: n.auto })
    }
    type("")
    view(next)
  }
  function save(op: string) {
    if (!session) return
    void run(async () => {
      const data = op === "create" || op === "settings" ? form : {}
      const saved = await request<Note>(session, op, { ...data, text, id, version: note?.version, through: note?.messages.length })
      setFeed(old => old && ({ ...old, notes: [saved, ...old.notes.filter(n => n.id !== saved.id)] }))
      if (op !== "seen") go("detail", saved)
    })
  }
  const composer = <div className="space-y-2">
    <Textarea aria-label="메모 내용" placeholder="메모 작성 · @아이디로 확인 요청" maxLength={1000}
      disabled={busy} value={text} onChange={e => type(e.target.value)}
      onKeyDown={e => {
        if (e.ctrlKey && e.key === "Enter" && !e.nativeEvent.isComposing && text.trim()) save(screen === "new" ? "create" : "reply")
      }}/>
    {mention && <div className="flex max-h-24 flex-wrap gap-1 overflow-auto">
      {feed?.staff.filter(s => s !== feed.me && s.startsWith(mention[1])).map(s =>
        <Button key={s} variant="secondary" size="xs" onClick={() => type(text.slice(0,text.lastIndexOf("@"))+"@"+s+" ")}>@{s}</Button>)}
    </div>}
    <div className="flex items-center gap-2">
      <Button variant="ghost" size="icon-sm" aria-label="직원 멘션" onClick={() => type(text + (text ? " @" : "@"))}><AtSign/></Button>
      <span className="flex-1 text-label text-muted-foreground">전 직원 공개</span>
      <Button disabled={busy || !text.trim()} onClick={() => save(screen === "new" ? "create" : "reply")}>메모 등록</Button>
    </div>
  </div>
  return <div className="fixed right-5 bottom-12 z-50 text-body text-foreground" onKeyDown={e => {
    e.stopPropagation()
    if (e.key === "Escape") show(false)
  }}>
    {!open ? <Button className="rounded-full" aria-label="메모 열기" onClick={() => show(true)}>
      <MessagesSquare/>메모 {count > 0 && <span className="rounded-full bg-destructive px-1.5 text-destructive-foreground">{count}</span>}
      {(problem || offline) && "!"}
    </Button> :
    <aside aria-label="메모" className="flex max-h-[calc(100vh-112px)] w-96 flex-col overflow-hidden rounded-lg border bg-background">
      <div className="flex items-center gap-2 border-b px-3 py-2">
        {screen !== "list" && <Button variant="ghost" size="icon-sm" aria-label="뒤로" disabled={busy}
          onClick={() => go(screen === "settings" || screen === "link" ? "detail" : "list")}><ArrowLeft/></Button>}
        <strong className="flex-1 truncate">{{list:"메모",new:"새 메모",detail:note ? title(note) : "메모",link:"주문 연결",settings:"연락처 및 접수 설정"}[screen]}</strong>
        {session && <Button variant="ghost" size="icon-sm" aria-label="새로고침" onClick={() => refresh(n => n+1)}><RefreshCw/></Button>}
        <Button variant="ghost" size="icon-sm" aria-label="닫기" onClick={() => show(false)}><X/></Button>
      </div>
      {(offline || problem) && <p role="alert" className="bg-warning-bg p-3 text-warning-fg">{problem || offline}</p>}
      <div className="min-h-0 space-y-3 overflow-y-auto p-4">
        {!session || !feed ? <>
          <strong>사내 메모 서버 연결</strong>
          <p className="text-muted-foreground">계정 {account} · 사내 담당자가 발급한 개인 키를 입력하세요. 키는 이 페이지에서만 유지됩니다.</p>
          <Input aria-label="사내 서버 주소" placeholder="https://사내서버:8743" value={url} onChange={e => setUrl(e.target.value)}/>
          <Input aria-label="개인 연결 키" type="password" autoComplete="off" placeholder="개인 연결 키" value={key} onChange={e => setKey(e.target.value)}/>
          <Button disabled={busy || !url || !key} onClick={() => run(async () => {
            const s = { url: url.trim(), account, key: key.trim() }
            const result = await connectTeamServer(s)
            setFeed(result)
            warn("")
            connect(s)
            setKey("")
          })}>{busy ? "연결 중…" : "연결"}</Button>
          {busy && <p role="status">브라우저에 로컬 네트워크 접근 요청이 표시되면 허용해 주세요.</p>}
        </> : screen === "list" ? <>
          <Input aria-label="메모 검색" placeholder="이름, 연락처, 주문번호, 내용" value={query} onChange={e => search(e.target.value)}/>
          <div className="flex items-center justify-between">
            <Button size="sm" variant="ghost" aria-pressed={only} onClick={() => filter(!only)}><AtSign/>확인 요청 {count}</Button>
            <Button size="sm" onClick={() => go("new")}><Plus/>새 메모</Button>
          </div>
          <div className="divide-y empty:hidden">
            {visible.map(n =>
              <button key={n.id} className="block w-full cursor-pointer space-y-1 py-3 text-left hover:bg-accent" onClick={() => go("detail",n)}>
                <div className="flex gap-2"><strong className="flex-1 truncate">{title(n)}</strong>
                  {matches(n,feed.me) && <span className="text-info-fg">@확인 요청</span>}
                  <small>{date(n.updated)}</small></div>
                <p className="line-clamp-2 break-all">{n.messages.at(-1)?.text}</p>
                <small className="text-muted-foreground">{n.link ? "주문 접수 완료 · "+n.link.number : n.pending ? "접수 결과 확인 필요" :
                  n.compare && orders.some(e=>samePhone(e,n.phone)) ? "일치하는 주문 있음" : n.auto ? "자동 접수 대기" : n.phone}</small>
              </button>)}
          </div>
          {!visible.length && <p className="text-center text-muted-foreground">표시할 메모가 없습니다.</p>}
          <div className="flex items-center justify-between border-t pt-2 text-label text-muted-foreground">
            @{feed.me} · 전 직원 공개
            <Button size="xs" variant="ghost" disabled={busy} onClick={() => {connect(undefined);setFeed(undefined);warn("");search("");error("")}}>연결 해제</Button>
          </div>
        </> : screen === "new" || screen === "settings" ? <>
          <Input aria-label="이름 또는 거래처" value={form.name} placeholder="이름 또는 거래처 (선택)" maxLength={60} onChange={e => edit({...form,name:e.target.value})}/>
          <Input aria-label="연락처" value={form.phone} placeholder="연락처" maxLength={24} onChange={e => edit({...form,phone:e.target.value})}/>
          <label className="flex items-center gap-2"><Checkbox checked={form.compare} onCheckedChange={v => edit({...form,compare:!!v,auto:false})}/>주문자·수령자 연락처 대조</label>
          <label className="flex items-center gap-2"><Checkbox disabled={!form.compare} checked={form.auto} onCheckedChange={v => edit({...form,auto:!!v})}/>주문에 메모 자동 접수</label>
          {form.auto && <p className="text-label text-muted-foreground">연결 중인 직원의 신규주문 화면에 메모 작성 후 수집된 일치 주문이 한 건이면 전체 대화를 주문 메모로 등록합니다. 다른 페이지는 대조하지 않습니다.</p>}
          {screen === "new" ? composer : <Button disabled={busy} onClick={() => save("settings")}>저장</Button>}
        </> : note && screen === "detail" ? <>
          <div className="flex items-center justify-between">
            <span>{note.phone || "연락처 없음"}</span>
            {!target && <Button size="xs" variant="outline" disabled={busy || !!text} onClick={() => go("settings",note)}>접수 설정</Button>}
          </div>
          {note.messages.map(m => <section key={m.seq} className="space-y-1 border-t pt-3">
            <div className="flex justify-between"><strong>{m.by}</strong><small>{date(m.at)}</small></div>
            <p className="whitespace-pre-wrap break-all">{m.text}</p>
            {m.to.map(s => <p key={s} className="text-label text-muted-foreground">@{s} · {m.seen.includes(s) ? "확인 완료" : "확인 대기"}</p>)}
          </section>)}
          {matches(note,feed.me) && <Button disabled={busy} size="sm" onClick={() => save("seen")}><Check/>확인했습니다</Button>}
          {target ? <div className="space-y-2 rounded-md bg-muted p-3">
            <strong>{note.link ? "주문 메모 접수 완료" : "접수 결과 확인 필요"}</strong>
            <p>{target.number} · 관리번호 {target.uniq}</p><small>{target.by} · {date(target.at)}</small>
            {note.pending && <Button variant="outline" disabled={busy} onClick={() => run(async () => {
              const order = orders.find(o => String(o.uniq) === target.uniq)
              if (!grid || !order) throw new Error("해당 주문이 있는 표에서 다시 확인하세요.")
              await register(session,grid,note,order,false,current)
            })}>주문에서 접수 기록 확인</Button>}
          </div> : <>
            <Button className="w-full" variant="outline" disabled={busy || !!text} onClick={() => go("link")}><Link2/>
              주문 직접 연결 {note.compare && orders.some(o => samePhone(o,note.phone)) && "· 연락처 일치"}</Button>
            {composer}
          </>}
        </> : note && <>
          <p className="text-muted-foreground">{title(note)} · {note.phone}</p>
          {!chosen && <Input placeholder="현재 표에서 주문번호, 이름, 상품 검색" value={query} onChange={e => search(e.target.value)}/>}
          {!orders.length && <p>주문 화면에서 대상 주문을 조회한 뒤 연결해 주세요.</p>}
          {orders.filter(o => chosen ? chosen === o : includes([o.shop_ord_no,o.uniq,o.order_name,o.to_name,o.shop_sale_name].join(" "),query))
            .sort((a,b)=>note.compare ? Number(samePhone(b,note.phone))-Number(samePhone(a,note.phone)) : 0)
            .map(o => <button key={String(o.uniq)} className="block w-full cursor-pointer space-y-1 rounded-md border p-3 text-left hover:bg-accent" onClick={() => choose(chosen ? undefined : o)}>
              <strong>{String(o.shop_ord_no)} · {String(o.shop_id)}</strong>
              <p>{[o.shop_sale_name,o.shop_opt_name,o.sale_cnt+"개"].join(" ")}</p>
              <p>{String(o.order_name)} → {String(o.to_name)}</p>
              <small>{String(o.wdate)} · 관리번호 {String(o.uniq)}</small>
              {note.compare && samePhone(o,note.phone) && <p className="text-info-fg">연락처 일치</p>}
            </button>)}
          {chosen && <>
            {!orders.includes(chosen) && <Button variant="outline" onClick={() => choose(undefined)}>주문 다시 선택</Button>}
            {!samePhone(chosen,note.phone) && <p className="text-warning-fg">연락처 일치를 확인할 수 없습니다. 주문번호를 확인하세요.</p>}
            <p>전체 대화 {note.messages.length}건을 선택한 주문의 메모로 등록합니다.</p>
            <Button disabled={busy || !grid || !orders.includes(chosen)} onClick={() => run(async () => {
              await register(session,grid!,note,chosen,false,current)
              go("detail")
            })}>연결하고 메모 등록</Button>
          </>}
        </>}
      </div>
    </aside>}
  </div>
}
