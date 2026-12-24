import { MemoFooter, MemoHeader, MemoSheet } from "./MemoSheet"
import { PhoneDesk } from "./PhoneDesk"
import { PhoneLink,usePhoneSession } from "./ContactActions"
import { useDeployment } from "./useDeployment"
import { MemoComposer, mentionText } from "./MemoComposer"
import { ListButton } from "@/components/ui/list-button"
import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowLeft, Check, ChevronDown, ChevronRight, ChevronUp, Link2, LockKeyhole, LockKeyholeOpen, Pin, UserRound, Phone, Plus, RefreshCw, Settings2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { OrderStatus } from "./StatusBadge"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { memoIdentity } from "@/bridge/erp-shell"
import { pendingMentions } from "@/bridge/mentions"
import type { ErpGrid } from "@/bridge/erp-grid"
import { automaticOrder, connectTeamServer, localNetworkPermission, register, request, samePhone, saveMessage, SessionExpired, type Feed, type FlagRecord, type Note, type Order, type Session, type Settings } from "@/bridge/team-memos"
import { completeShippedHolds, findHoldMemo, watchOrderHold } from "@/bridge/hold-memo"
import { EditableMessage } from "./MemoActions"
import { consultationReceipt, archived, memoHighlights, memoTab, type MemoTab, changeLog, logActions, loadLog, memoThread, memoTimeline, orderStatuses, pinned, requested as matches, type LogMemo, type TimelineEntry } from "@/bridge/memo-log"
import { useAdminSession } from "./SystemSettings"
import { PanelTabs } from "./PanelHeader"
import { setMemoLauncher, useMemoLauncher } from "./memo-launcher"
import { canMark, clearAfterComplete, markOf, noteLevel, setImportant, setMemoFlags, useMemoFlags, type MemoLevel, type MemoRef } from "./memo-flags"
import { ConfirmComplete, ImportantMark, ImportantToggle, MemoBadge, MemoDot } from "./MemoImportant"
import { destinationLabel, openDestination, type MemoDestination } from "@/bridge/memo-nav"

const blank = { name: "", phone: "", compare: false, auto: false }
const date = (at: number) => new Date(at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })
const title = (n: Note) => n.name || n.phone || n.messages[0].author || n.messages[0].by
const initial = (name: string) => [...name.trim()][0] ?? "?"
function Author({ name, at, edited }: { name: string; at: number; edited?: boolean }) {
  return <>
    <span aria-hidden className="mr-1 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-caption font-semibold text-muted-foreground">{initial(name)}</span>
    <strong className="truncate">{name}</strong>
    <small className="mr-auto ml-1 shrink-0 text-caption text-muted-foreground">{date(at)}{edited && " · 수정됨"}</small>
  </>
}
function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return <dl className="grid grid-cols-[64px_1fr] gap-x-2 gap-y-1 text-label">
    {rows.filter(([,value]) => value).map(([label,value]) => <div key={label} className="contents">
      <dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 break-all">{value}</dd>
    </div>)}
  </dl>
}
const includes = (text: string, word: string) => text.toLowerCase().replace(/[\s-]/g,"").includes(word.toLowerCase().replace(/[\s-]/g,""))

export function TeamMemos({ grid }: { grid?: ErpGrid }) {
  const [identity, setIdentity] = useState(memoIdentity)
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = memoIdentity()
      setIdentity(old => old?.account === next?.account && old?.login === next?.login && old?.name === next?.name ? old : next)
    }, 1000)
    return () => clearInterval(timer)
  }, [])
  return identity ? <Panel key={JSON.stringify([identity.account,identity.login])} identity={identity} grid={grid}/> : null
}

function ConnectionStatus() {
  const [message, setMessage] = useState("사내 메모 서버에 연결 중…")
  useEffect(()=>{
    let live = true
    async function check(slow:boolean) {
      const permission = await localNetworkPermission()
      if (!live) return
      if (permission === "denied") setMessage("플레이오토 사이트 설정에서 로컬 네트워크 접근을 허용해 주세요.")
      else if (permission === "prompt" && !slow) setMessage("브라우저에 로컬 네트워크 접근 요청이 뜨면 허용해 주세요.")
      else if (slow) setMessage("사내 메모 서버 응답을 기다리고 있습니다. 사내망 연결과 서버 실행 상태를 확인해 주세요.")
    }
    void check(false)
    const timer = window.setTimeout(()=>void check(true),5000)
    return ()=>{live=false;clearTimeout(timer)}
  },[])
  return <p role="status">{message}</p>
}

type Incoming = {id:string; slot:string; name:string; kind:"ring"|"call"|"end"; at:number}

function PhoneAlerts({session,write}:{session:Session;write:()=>void}) {
  const [calls,setCalls]=useState<Incoming[]>([])
  const [hidden,hide]=useState<Record<string,string>>({})
  useEffect(()=>{
    let live=true, loading=false
    async function read(){
      if(loading || document.hidden) return
      loading=true
      try {
        const next=await request<Incoming[]>(session,"phone.incoming",{},4000)
        if(live) setCalls(next)
      } catch { if(live) setCalls([]) }
      finally { loading=false }
    }
    void read()
    const timer=window.setInterval(read,1000)
    document.addEventListener("visibilitychange",read)
    return ()=>{live=false;clearInterval(timer);document.removeEventListener("visibilitychange",read)}
  },[session])
  const visible=calls.filter(c=>hidden[c.slot]!==c.id && (c.kind!=="end" || !calls.some(other=>other.kind!=="end")))
  if(!visible.length) return null
  return <div className="fixed bottom-4 right-4 z-(--z-toast) grid gap-2 text-body text-foreground" aria-live="polite">
    {visible.map(c=>{
      const close=()=>hide(prev=>({...prev,[c.slot]:c.id}))
      return <section key={c.id} className="w-80 rounded-lg bg-background p-4 shadow-elev-3">
        <div className="flex items-center justify-between gap-2">
          <strong className="truncate">{c.name} · {{ring:"전화 수신 중",call:"통화 중인가요?",end:"수신 종료"}[c.kind]}</strong>
          <Button variant="ghost" size="icon-sm" aria-label="전화 알림 닫기" onClick={close}><X/></Button>
        </div>
        {c.kind==="call" && <div className="mt-2 flex gap-2">
          <Button size="sm" onClick={()=>{close();write()}}>제가 통화 중</Button>
          <Button size="sm" variant="outline" onClick={close}>다른 직원이 통화 중</Button>
        </div>}
      </section>
    })}
  </div>
}

function ConsultationReceipt({note,open}:{note:Note;open:()=>void}) {
  const link=consultationReceipt(note)
  if(!link) return null
  return <ListButton className="w-full gap-2 whitespace-normal bg-panel p-3 hover:bg-field-hover" onClick={open}>
    <Link2 className="size-4 shrink-0 text-muted-foreground"/>
    <span className="min-w-0 flex-1">
      <strong className="block truncate">{note.name || note.phone} · 주문 메모로 접수됨</strong>
      <span className="block truncate text-label text-muted-foreground">{link.number || link.uniq} · {new Date(link.at).toLocaleString("ko-KR")}</span>
      <span className="block truncate text-table">{note.messages.at(-1)?.text}</span>
    </span>
    <ChevronRight className="size-4 shrink-0"/>
  </ListButton>
}

function Panel({ identity, grid }: { identity: NonNullable<ReturnType<typeof memoIdentity>>; grid?: ErpGrid }) {
  const {account} = identity
  // 여닫기는 업무 탭 줄의 메모 버튼(WorkTabs)과 같이 쓴다.
  const { open } = useMemoLauncher()
  const show = (next: boolean) => setMemoLauncher({ open: next })
  const session = useMemo<Session>(() => ({
    account, url:"https://apps.khplaza.co.kr:8743", profile:identity
  }),[account,identity])
  const [feed, setFeed] = useState<Feed>()
  usePhoneSession(feed?.phoneAssigned && feed.consultation?session:undefined)
  useDeployment(session,!!feed?.deployment)
  useAdminSession(feed?.admin || feed?.assignRoles ? session : undefined)
  const [screen, view] = useState<"list"|"new"|"detail"|"link"|"settings">("list")
  const [query, search] = useState("")
  const [tab, setTab] = useState<MemoTab>("일반")
  const [expanded,setExpanded] = useState(false)
  const [id, select] = useState("")
  const [chosen, choose] = useState<Order>()
  const [form, edit] = useState<Settings>(blank)
  const [personal, setPersonal] = useState(false)
  const [important, markImportant] = useState(false)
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
  const sameLogin = () => {
    const user = memoIdentity()
    return alive.current && user?.account === account && user.login === identity.login
  }
  const current = () => sameLogin() && grid === active.current
  const orders = open && session ? grid?.memoOrders(account) ?? [] : []
  const note = feed?.notes.find(n => n.id === id)
  const mention = feed?.notes.find(n=>matches(n,feed.me))
  const mentionTab = memoTab({note:mention})
  const count = feed?.notes.filter(n => matches(n, feed.me)).length ?? 0
  useEffect(()=>{
    if (!feed || !count) return
    const ids = pendingMentions(feed).slice(0,512)
    if (ids.length) window.dispatchEvent(new CustomEvent("whui:mentions",{detail:JSON.stringify({account,ids})}))
  },[feed,count,account])
  useEffect(()=>{
    const onMention = (e:Event)=>{
      if ((e as CustomEvent).detail !== account || memoIdentity()?.account !== account) return
      setMemoLauncher({open:true})
      if (busy || text || screen === "settings" || screen === "link" || screen === "new") return
      setTab(mentionTab)
      search("")
      view("list")
      select("")
      selectLog(undefined)
      refresh(v=>v+1)
    }
    window.addEventListener("whui:open-mentions",onMention)
    return ()=>window.removeEventListener("whui:open-mentions",onMention)
  },[account,busy,text,screen,mentionTab])
  useEffect(() => {
    setMemoLauncher({ available: true })
    return () => setMemoLauncher({ available: false, open: false, count: 0, attention:false, pinned: false, alert: false })
  }, [])
  // 미확인 멘션이 있으면 해당 탭, 그 외에는 일반 탭을 먼저 연다.
  const wasOpen = useRef(open)
  useEffect(() => {
    if (open && !wasOpen.current && screen === "list") { setTab(mentionTab); setExpanded(false); search("") }
    wasOpen.current = open
  }, [open,screen,mentionTab])
  const target = note?.link ?? note?.pending
  const [logs, setLogs] = useState<LogMemo[]>([])
  const [logError, setLogError] = useState(false)
  const [reading, setReading] = useState(false)
  const [selectedLog, selectLog] = useState<LogMemo>()
  const [logRevision, refreshLog] = useState(0)
  const timeline = useMemo(() => memoTimeline(feed?.notes ?? [], logs, feed?.me), [feed?.notes, logs, feed?.me])
  const numbers = useMemo(() => open ? [...new Set(timeline.map(({log,note}) => log?.number || note?.link?.number)
    .filter((value):value is string => !!value && !/[\r\n]/.test(value)))].sort().join("\n") : "", [open, timeline])
  const [statuses,setStatuses] = useState<Map<string,string>>()
  useEffect(() => {
    if (!open || reading) return
    const controller = new AbortController()
    const {signal} = controller
    const timer = window.setTimeout(() => {
      orderStatuses(account,numbers ? numbers.split("\n") : [],signal)
        .catch(() => new Map<string,string>())
        .then(result => { if (!signal.aborted) setStatuses(result) })
    },100)
    return () => { controller.abort(); clearTimeout(timer) }
  },[open,reading,account,numbers,logs])
  const statusFor = (uniq?:string) => statuses ? statuses.get(uniq || "") || "상태 확인 불가" : "상태 조회 중"
  const {generalCount,waiting} = memoHighlights(timeline)
  const phoneEntries=timeline.filter(e=>memoTab(e)==="전화상담")
  const phoneRequests=phoneEntries.filter(e=>e.note && feed && matches(e.note,feed.me)).length
  const phoneWaiting=phoneEntries.some(e=>e.note?.auto || e.note?.pending)
  const attention = generalCount > 0 || waiting > 0 || phoneEntries.some(e=>!e.note?.completed)
  useEffect(() => { setMemoLauncher({ count, attention, alert: !!(problem || offline || feed?.beeperAlert) }) }, [count, attention, problem, offline, feed?.beeperAlert])
  const orderRequests = timeline.filter(e=>memoTab(e)==="주문" && e.note && feed && matches(e.note,feed.me)).length
  const flagged = (memo:string) => !!feed?.flags?.some(f => f.memo === memo)
  const memoFlags = useMemoFlags()
  useEffect(() => {
    setMemoFlags({
      ready: !!feed?.erpFlags, flags: feed?.flags ?? [], notes: feed?.notes ?? [], names: feed?.names ?? {}, me: feed?.me,
      flag: feed?.erpFlags ? async (memo, code, target, important) => {
        const result = await request<{flags:FlagRecord[]}>(session, "flag", {memo, code, target, important})
        setFeed(old => old && ({...old, flags: result.flags}))
      } : undefined,
      note: feed?.importantActions ? async (n, important) => {
        const saved = await request<Note>(session, "important", {id:n.id, version:n.version, important})
        setFeed(old => old && ({...old, notes: [saved, ...old.notes.filter(other => other.id !== saved.id)]}))
      } : undefined,
    })
  }, [feed, session])
  useEffect(() => () => setMemoFlags({ready:false, flags:[], notes:[], flag:undefined, note:undefined}), [])
  // 보류 사유 메모는 저장되는 즉시 고정하고, 주문이 발송되면 완료한다.
  const holdFeed = useRef(feed)
  useEffect(() => { holdFeed.current = feed }, [feed])
  const erpFlags = !!feed?.erpFlags && !!feed?.holdFlags
  useEffect(() => {
    if (!session || !erpFlags) return
    return watchOrderHold(({uniqs, reason}) => void (async () => {
      for (const uniq of uniqs) {
        const memo = await findHoldMemo(uniq, reason)
        if (!memo || holdFeed.current?.flags?.some(f => f.memo === String(memo.no))) continue
        try {
          const result = await request<{flags:FlagRecord[]}>(session, "flag", {memo:String(memo.no), code:"uniq", target:uniq, important:true, reason:"hold"})
          setFeed(old => old && ({...old, flags: result.flags}))
        } catch { /* 이미 고정됐거나 서버 연결이 없으면 건너뛴다 */ }
      }
      refreshLog(v => v + 1)
    })())
  }, [session, erpFlags])
  const holdKey = (feed?.holdFlags ? feed.flags ?? [] : []).filter(f => f.reason === "hold" && f.code === "uniq")
    .map(f => f.memo + ":" + f.target).sort().join(",")
  useEffect(() => {
    if (!holdKey) return
    const holds = holdKey.split(",").map(s => { const [memo, target] = s.split(":"); return {memo, target} })
    const controller = new AbortController()
    let running = false
    const check = async () => {
      if (running || document.hidden || memoIdentity()?.account !== account) return
      running = true
      try {
        if ((await completeShippedHolds(account, holds, controller.signal)).length) refreshLog(v => v + 1)
      } catch { /* 다음 확인 때 다시 시도 */ } finally { running = false }
    }
    const first = window.setTimeout(check, 10000)
    const timer = window.setInterval(check, 300000)
    return () => { controller.abort(); clearTimeout(first); clearInterval(timer) }
  }, [holdKey, account])
  // 중요 메모는 검색과 관계없이 각 탭 아래 고정 영역에만 보여 준다.
  const pins = timeline.filter(e => pinned(e,flagged))
  const tabPins = pins.filter(e => memoTab(e) === tab)
  const pinMark = (t:MemoTab) => pins.some(e => memoTab(e) === t) && <ImportantMark/>
  useEffect(() => { setMemoLauncher({ pinned: pins.length > 0 }) }, [pins.length])
  // 목록의 점은 메모 상태로만 정한다. 열어 본 것만으로는 바뀌지 않는다.
  const levelOf = ({note:n,log}:TimelineEntry):MemoLevel => n ? noteLevel(n, feed?.me)
    : log && log.status !== "완료" && flagged(log.id.slice(4)) ? "pinned" : log?.status === "완료" ? "done" : "open"
  const visible = !open ? [] : timeline.filter(entry => {
    const {note:n,log} = entry
    if (!(tab==="전화상담" && consultationReceipt(n)) && (pinned(entry,flagged) || memoTab(entry) !== tab)) return false
    return includes([log?.title,log?.product,log?.number,log?.shop,log?.uniq,log?.by,log?.text,
      n && title(n),n?.phone,n?.link?.number,...(n?.messages.map(m=>m.text) ?? [])].join(" "),query)
  })
  useEffect(() => {
    if (!open) return
    let live = true
    let running = false
    async function read() {
      if (running || document.hidden) return
      running = true
      setReading(true)
      setLogError(false)
      const fetched: LogMemo[] = []
      const seen = new Set<string>()
      let start = 0
      try {
        while (live) {
          const page = await loadLog(account,start)
          if (!live) return
          const before = seen.size
          for (const item of page.items) {
            if (!seen.has(item.id)) fetched.push(item)
            seen.add(item.id)
          }
          if (!page.more) break
          if (seen.size === before) throw Error("메모 페이지 중복")
          start += page.items.length
        }
        if (live) setLogs(fetched)
      } catch {
        if (live) setLogError(true)
      } finally {
        if (live) setReading(false)
        running = false
      }
    }
    void read()
    const timer = window.setInterval(read,60000)
    document.addEventListener("visibilitychange",read)
    return () => {
      live = false
      clearInterval(timer)
      document.removeEventListener("visibilitychange",read)
    }
  }, [open, account, logRevision])

  // 일반 탭 전환에서 표가 빠졌다 붙는 동안에도 같은 계정의 15초 조회를 유지한다.
  // 자동 접수는 신규주문 표가 붙을 때 최신 목록을 받아 그 표와 계정을 다시 확인한 뒤에만 실행한다.
  const receiptGrid = grid?.screenStatus === "신규주문" ? grid : undefined
  useEffect(() => {
    let live = true
    let loading = false
    async function poll(s: Session) {
      if (loading || lock.current || !sameLogin()) return
      loading = true
      try {
        const next = feed ? await request<Feed>(s, "list") : await connectTeamServer(s)
        if (!live || lock.current || !sameLogin()) return
        if (feed && screen === "detail" && id && !next.notes.some(n=>n.id===id)) go("list")
        setFeed(next)
        warn("")
        if (!receiptGrid || document.hidden || receiptGrid.screenStatus !== "신규주문" || !current()) return
        const rows = receiptGrid.memoOrders(account)
        for (const n of next.notes) {
          if (n.id === id && open && screen !== "list") continue
          const order = automaticOrder(n, rows)
          if (!order || next.notes.some(other => other.id !== n.id && other.compare && !other.completed && !other.link && other.phone === n.phone)) continue
          await run(async () => {
            await register(s, receiptGrid, n, order, true, current)
            refresh(v => v+1)
          }, true)
          break
        }
      } catch (err) {
        if (live && err instanceof SessionExpired) {
          setFeed(undefined)
          if (feed) go("list")
        }
        if (live) warn(err instanceof Error ? err.message : "서버 연결을 확인하세요.")
      } finally { loading = false }
    }
    void poll(session)
    const timer = window.setInterval(() => void poll(session), 15000)
    return () => { live = false; clearInterval(timer) }
  }, [session, receiptGrid, revision, id, open, screen, !!feed])

  async function run(action: () => Promise<void>, automatic = false) {
    if (lock.current || !current()) return false
    lock.current = true
    wait(true)
    error("")
    try { await action(); return true }
    catch (err) { error(err instanceof Error ? err.message : "연결을 확인해 주세요."); return false }
    finally {
      lock.current = false
      wait(false)
      if (!automatic) refresh(n => n+1)
    }
  }

  function go(next: typeof screen, n?: Note) {
    error("")
    choose(undefined)
    selectLog(undefined)
    if (next !== "detail" && screen !== "detail") search("")
    if (next === "new") { edit(blank); markImportant(false); setPersonal(false) }
    if (n) {
      select(n.id)
      if (next === "settings") edit({ name: n.name, phone: n.phone, compare: n.compare, auto: n.auto })
    }
    type("")
    view(next)
  }
  function save(op: string) {
    if (!feed) return
    void run(async () => {
      const isPrivate = op === "create" ? personal : !!note?.privateOwner
      const settings = {...form, compare:!isPrivate && !!form.phone.trim(), auto:!isPrivate && form.auto}
      if ((op === "create" || op === "settings") && settings.auto && !settings.compare)
        throw Error("자동 접수를 사용하려면 연락처를 입력해 주세요.")
      const data = op === "create" ? {...settings, important} : op === "settings" ? settings : op === "important" ? {important:!note?.important} : {}
      const payload = { ...data, text, id, version: note?.version, through: note?.messages.at(-1)?.seq }
      const saved = op === "create" || op === "reply"
        ? await saveMessage(session, feed.me, op === "create" && personal ? "createPrivate" : op, payload, current)
        : await request<Note>(session, op, payload)
      setFeed(old => old && ({ ...old, notes: [saved, ...old.notes.filter(n => n.id !== saved.id)] }))
      if (op !== "seen") {
        setTab(memoTab({note:saved}))
        if (op === "complete" || op === "reopen") go("list")
        else go("detail", saved)
      }
    })
  }
  function openEntry(entry: TimelineEntry) {
    const {note:n,log} = entry
    go("detail",n); selectLog(log); if (!n) select("")
  }
  const logRef = (log:LogMemo):MemoRef => ({no:Number(log.id.slice(4)), content:log.source?.memo.content ?? log.text, status:log.status})
  function destinationOf(log?:LogMemo, n?:Note):MemoDestination|undefined {
    if (log?.kind === "주문" && log.number) return {kind:"order", number:log.number, ordered:log.ordered}
    if (log?.kind === "상품" && log.target && log.target.code !== "uniq")
      return {kind:"product", code:log.target.code, saleNo:log.shopSaleNo, saleCode:log.saleCode}
    if (n?.link?.number) return {kind:"order", number:n.link.number}
  }
  // 목록 화면이 가려지지 않게 메모 창을 닫고 이동한다. 다시 열면 보던 메모가 그대로 있다.
  const navigate = (d:MemoDestination) => void run(async () => { await openDestination(d); show(false) })
  // 같은 주문의 메모를 모아 보일 때 누른 메모로 스크롤한다.
  const threadRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (screen === "detail" && selectedLog) threadRef.current?.querySelector(`[data-memo="${CSS.escape(selectedLog.id)}"]`)?.scrollIntoView({block:"nearest"})
  }, [screen, selectedLog])
  const notePinned = note ? pinned({note, log:timeline.find(e=>e.id===note.id)?.log}) : false
  const closed = visible.filter(e=>archived(e,feed?.me ?? ""))
  const activeEntries = visible.slice(0,visible.length-closed.length)
  const privateMemo = screen === "new" ? personal : !!note?.privateOwner
  const autoSetting = <div className="space-y-1">
    <label className="flex items-center justify-between gap-2 font-medium">
      주문에 메모 자동 접수
      <Switch aria-label="주문에 메모 자동 접수" disabled={busy || privateMemo} checked={!privateMemo && form.auto}
        onCheckedChange={auto=>edit({...form,auto})}/>
    </label>
    <p className="text-label break-keep text-muted-foreground">{privateMemo
      ? "비공개 메모는 나만 볼 수 있고, 주문 연결과 멘션을 사용할 수 없습니다."
      : "신규주문 화면에서 주문자 또는 수령자 연락처가 일치하는 새 주문이 한 건이면 이 대화를 주문 메모로 자동 접수합니다."}</p>
  </div>
  const composer = feed && <MemoComposer feed={feed} text={text} type={type} busy={busy}
    personal={privateMemo} below={screen==="new" && autoSetting}
    actions={screen==="new" && <>
      <Button variant="ghost" size="icon" aria-label="비공개" aria-pressed={personal} disabled={busy || !feed.privateNotes}
        title={!feed.privateNotes ? "비공개 메모는 서버 업데이트 후 사용할 수 있습니다" : personal ? "나만 보기 · 누르면 전 직원 공개" : "전 직원 공개 · 누르면 나만 보기"}
        onClick={()=>{setPersonal(!personal);edit({...form,auto:false})}}>
        {personal ? <LockKeyhole/> : <LockKeyholeOpen/>}
      </Button>
      <Button variant="ghost" size="icon" aria-label="상단 고정" aria-pressed={important} disabled={busy || !feed.importantActions}
        title={important ? "상단 고정 해제" : "완료할 때까지 상단 고정"} onClick={()=>markImportant(!important)}>
        <Pin className={important ? "fill-current" : undefined}/>
      </Button>
    </>}
    save={()=>save(screen === "new" ? "create" : "reply")}/>
  const [history,setHistory]=useState(false)
  const alerts=feed?.phoneAssigned && (feed.consultation ? <PhoneDesk session={session} feed={feed} history={history} setHistory={setHistory}
    hideMemo={()=>show(false)} refresh={()=>{refresh(n=>n+1);refreshLog(n=>n+1)}}/> : <PhoneAlerts session={session} write={()=>{
    if(!busy && !text && screen==="list") go("new")
    show(true)
  }}/>)
  if (!open) return <>{alerts}</>
  return <>
    {alerts}
    <MemoSheet aria-label="메모" className="z-50" data-whui-area="공동 메모" onKeyDown={e => {
      e.stopPropagation()
      if (e.key === "Escape") show(false)
    }}>
      <MemoHeader>
        {screen !== "list" && <Button variant="ghost" size="icon-sm" aria-label="뒤로" disabled={busy}
          onClick={() => go(screen === "settings" || screen === "link" ? "detail" : "list")}><ArrowLeft/></Button>}
        <strong className="panel-heading flex-1 truncate">{{list:"메모",new:"새 메모",detail:selectedLog?.title ?? (note ? title(note) : "메모"),link:"주문 연결",settings:"연락처 및 접수 설정"}[screen]}</strong>
        {feed?.phoneAssigned && feed.consultation && <Button variant="ghost" size="icon-sm" aria-label="최근 통화" title="최근 통화" onClick={()=>setHistory(true)}><Phone/></Button>}
        {session && <Button variant="ghost" size="icon-sm" aria-label="새로고침" onClick={() => {refresh(n => n+1);refreshLog(n=>n+1)}}><RefreshCw/></Button>}
        <Button variant="ghost" size="icon-sm" aria-label="닫기" onClick={() => show(false)}><X/></Button>
      </MemoHeader>
      {feed?.beeperAlert && <p role="alert" className="bg-warning-bg p-3 text-warning-fg">문자 발송 장애 · {feed.beeperAlert}</p>}
      {(offline || problem) && <p role="alert" className="bg-warning-bg p-3 text-warning-fg">{problem || offline}</p>}
      {screen === "list" && <div className="flex h-9 shrink-0 overflow-x-auto px-4">
        <PanelTabs<MemoTab> title="메모" variant="underline" value={tab}
          tabs={[
            {id:"일반",label:"일반",indicator:<>
              {pinMark("일반")}
              {generalCount>0 && <span title="완료되지 않은 일반 메모" className="text-memo-open-fg">{generalCount}</span>}
              {count>orderRequests+phoneRequests && <MemoDot level="mention" className="memo-mention-count"/>}
            </>},
            {id:"전화상담",label:"전화상담",indicator:<>
              {pinMark("전화상담")}
              {phoneRequests>0 ? <MemoDot level="mention" className="memo-mention-count"/> :
                phoneWaiting && <MemoDot level="open" label="주문 연결 대기"/>}
            </>},
            {id:"주문",label:"주문",indicator:<>
              {pinMark("주문")}
              {orderRequests>0 && <MemoDot level="mention" className="memo-mention-count" label={`나에게 확인 요청 ${orderRequests}건`}/>}
              {waiting>0 && <MemoDot level="open" label={`주문 연결 대기 ${waiting}건`}/>}
            </>},
            {id:"상품",label:"상품",indicator:pinMark("상품")}
          ]}
          onChange={next=>{setTab(next);setExpanded(false);search("")}}/>
      </div>}
      {screen === "list" && tabPins.length>0 && <section aria-label={`${tab} 중요 메모 ${tabPins.length}건`}
        className="mx-2 mt-2 max-h-[min(144px,24vh)] shrink-0 overflow-y-auto overscroll-contain rounded-lg bg-danger-bg p-1">
        {tabPins.map(entry => {
          const {note:n,log} = entry
          const mark = n ? n.important : feed?.flags?.find(f => "erp-" + f.memo === log?.id)
          const name = log?.title || (n ? title(n) : "메모")
          const product = log?.product && log.product !== name ? log.product : n && !log ? n.phone : undefined
          return <ListButton key={entry.id} className="block w-full space-y-1 px-2 py-2 whitespace-normal hover:bg-danger-bg-hover focus-visible:bg-danger-bg-hover"
            title="완료 처리 전까지 고정됩니다." onClick={() => openEntry(entry)}>
            <span className="flex h-5 items-center gap-2">
              <ImportantMark mark={mark}/>
              {n?.privateOwner && <LockKeyhole aria-label="비공개" className="size-4"/>}
              <strong className="max-w-[45%] shrink-0 truncate">{name}</strong>
              {product && <span className="min-w-0 flex-1 truncate text-label text-muted-foreground" title={product}>{product}</span>}
              {n && matches(n,feed?.me ?? "") && <MemoBadge level="mention" className="ml-auto">확인 요청</MemoBadge>}
            </span>
            <span className="block truncate pl-4 text-table text-muted-foreground">{log?.text ?? n?.messages.at(-1)?.text}</span>
          </ListButton>
        })}
      </section>}
      <div key={screen + tab} className={cn("min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 pb-4 [scrollbar-gutter:stable]", screen === "list" ? "pt-3" : "pt-1")}>
        {screen === "list" ? <>
          {!feed && !offline && <ConnectionStatus/>}
          {offline && <Button size="sm" variant="outline" onClick={()=>{warn("");refresh(v=>v+1)}}>다시 연결</Button>}
          {logError && <p role="alert" className="text-warning-fg">메모관리 기록을 갱신하지 못했습니다. 새로고침해 주세요.</p>}
          <div className="flex items-center gap-2">
            <Input aria-label="메모 검색" placeholder={tab === "상품" ? "상품명, 쇼핑몰, 내용" : tab==="일반" ? "이름, 연락처, 내용" : "이름, 연락처, 주문번호, 내용"} value={query} onChange={e => search(e.target.value)}/>
            {tab !== "상품" && tab !== "전화상담" && <Button disabled={!feed || !!offline} onClick={() => go("new")}><Plus/>새 메모</Button>}
          </div>
          <div className="space-y-3 empty:hidden">
            {[activeEntries,closed].map((group,index)=>group.length>0 && <div key={index} className="space-y-1">
              {index===1 && <Button variant="outline" className="w-full justify-start text-table text-muted-foreground tabular-nums"
                aria-expanded={expanded || !!query.trim()} disabled={!!query.trim()} onClick={()=>setExpanded(!expanded)}>
                완료됨 {closed.length}<span className="ml-auto">{expanded || query.trim() ? <ChevronUp/> : <ChevronDown/>}</span>
              </Button>}
              {(index===0 || expanded || !!query.trim()) && group.map(entry => {
              const {id:entryId,note:n,log,time} = entry
              if(tab==="전화상담" && n && consultationReceipt(n)) return <ConsultationReceipt key={entryId} note={n}
                open={()=>{setTab("주문");search("");openEntry(entry)}}/>
              const level = levelOf(entry)
              const request = n && feed && matches(n,feed.me)
              const kind = memoTab(entry)
              const orderNumber = log?.number || n?.link?.number
              const author = log?.by || n?.messages.at(-1)?.author || n?.messages.at(-1)?.by || "작성자 미상"
              const heading = log?.title || (n && title(n))
              const description = [log?.shop,orderNumber].filter(Boolean).join(" · ") || (n?.pending ? "접수 결과 확인 필요" :
                n?.compare && orders.some(e=>samePhone(e,n.phone)) ? "일치하는 주문 있음" : n?.phone)
              return <ListButton key={entryId} className="block w-full space-y-1 rounded-lg p-2 whitespace-normal hover:bg-row-hover focus-visible:bg-row-hover"
                onClick={() => openEntry(entry)}>
                <div className="flex h-5 items-center gap-2 text-caption text-muted-foreground">
                  <span className="flex w-2 justify-center"><MemoDot level={level}/></span>
                  <strong className="truncate text-label font-semibold text-foreground" title={author}>{author}</strong>
                  <span className="shrink-0 tabular-nums">{time ? new Date(time+9*3600000).toISOString().slice(0,16).replace("T"," ") : ""}</span>
                  {n?.privateOwner && <LockKeyhole aria-label="비공개" className="size-4"/>}
                  {n?.completed && <MemoBadge level="done" className="ml-auto">완료됨</MemoBadge>}
                  {kind==="전화상담" && n && (n.pending || n.auto) && <MemoBadge level="open" className="ml-auto">{n.pending?"접수 확인 필요":"자동 연결 대기"}</MemoBadge>}
                  {kind === "주문" && <span className="ml-auto">{n && !n.link ?
                    <MemoBadge level="open">{n.pending ? "접수 확인 필요" : "연결 대기"}</MemoBadge>
                    : <OrderStatus status={statusFor(log?.uniq || n?.link?.uniq)}/>}</span>}
                </div>
                <div className="space-y-1 pl-4">
                  <div className="flex h-5 items-center gap-2">
                    {request && <MemoBadge level="mention">확인 요청</MemoBadge>}
                    <strong className="truncate font-semibold">{heading}</strong>
                    {log?.product && log.product !== heading && <span className="min-w-0 flex-1 truncate font-medium" title={log.product}>/ {log.product}</span>}
                  </div>
                  <div className="space-y-1">
                    <p className={description ? "line-clamp-2 break-all text-table" : "line-clamp-3 break-all text-table"}>{log?.text ?? (feed && n && mentionText(n.messages.at(-1)?.text ?? "",feed))}</p>
                    {description && <div className="truncate text-caption text-muted-foreground" title={description}>{description}</div>}
                  </div>
                </div>
              </ListButton>
              })}
            </div>)}
          </div>
          {reading && <p role="status" className="text-muted-foreground">메모를 불러오는 중…</p>}
          {!reading && !logError && !visible.length && <p className="text-center text-muted-foreground">표시할 메모가 없습니다.</p>}
          {feed && <div className="pt-2 text-label text-muted-foreground">@{feed.names[feed.me]}</div>}
        </> : selectedLog && !note ? (() => {
          const thread = memoThread(logs, selectedLog)
          const pinnedIn = (l:LogMemo) => l.status !== "완료" && !!markOf(memoFlags, logRef(l))
          const destination = destinationOf(selectedLog)
          const open = thread.filter(l => l.status !== "완료").length
          const facts:[string,string|undefined][] = [["주문번호",selectedLog.number],["관리번호",selectedLog.uniq],["쇼핑몰",selectedLog.shop],["상품",selectedLog.product]]
          return <>
            <section aria-label={selectedLog.kind + " 정보"} className={cn("face-panel space-y-3 rounded-lg p-3", thread.some(pinnedIn) ? "bg-danger-bg" : "bg-background")}>
              <div className="flex min-h-6 flex-wrap items-center gap-2">
                {thread.some(pinnedIn) && <MemoBadge level="pinned">중요</MemoBadge>}
                {selectedLog.kind === "주문" && <OrderStatus status={statusFor(selectedLog.uniq)}/>}
                <span className="ml-auto text-caption text-muted-foreground">메모 {thread.length}{open > 0 && " · 진행 중 " + open}</span>
              </div>
              {destination ? <ListButton className="face-card flex w-full items-start rounded-md bg-background p-2 whitespace-normal hover:bg-field focus-visible:bg-field"
                title={destinationLabel(destination)} disabled={busy} onClick={() => navigate(destination)}>
                <span className="min-w-0 flex-1"><Facts rows={facts}/></span>
                <span className="flex shrink-0 items-center gap-1 text-caption text-muted-foreground">{selectedLog.kind} 보기<ChevronRight className="size-4"/></span>
              </ListButton> : <Facts rows={facts}/>}
            </section>
            <h3 className="flex items-center gap-1 pt-1 text-label font-semibold text-muted-foreground">{selectedLog.kind} 메모 <span className="tabular-nums">{thread.length}</span></h3>
            <div ref={threadRef} className="space-y-1">
              {thread.map(l => {
                const ref = logRef(l)
                const mark = markOf(memoFlags, ref)
                const done = l.status === "완료"
                const isPinned = pinnedIn(l)
                const allow = logActions(l)
                const goal = l.target
                const markable = !!goal && !l.receipt && canMark(memoFlags, ref)
                return <article key={l.id} data-memo={l.id} className={cn("-mx-2 space-y-2 rounded-md p-2",
                  isPinned ? "bg-danger-bg" : l.id === selectedLog.id && "bg-row-selected")}>
                  <EditableMessage key={l.id + ":" + l.modified} body={l.text} busy={busy} allow={allow}
                    heading={<>
                      <Author name={l.by || "작성자 미상"} at={l.time}/>
                      {isPinned && <ImportantMark mark={mark}/>}
                      <MemoBadge level={done ? "done" : isPinned ? "pinned" : "open"}>{done ? "완료됨" : isPinned ? "중요" : "진행 중"}</MemoBadge>
                    </>}
                    save={change=>run(async()=>{
                      await changeLog(l,change,current)
                      if (change.type === "delete") setLogs(old=>old.filter(other=>other.id!==l.id))
                      refreshLog(v=>v+1)
                      if (change.type === "delete" && l.id === selectedLog.id && thread.length === 1) go("list")
                    })}/>
                  {l.receipt && <p className="text-caption text-muted-foreground">공동 메모에서 접수한 대화</p>}
                  {(markable || allow?.toggle) && <div className="flex justify-end gap-1">
                    {markable && <ImportantToggle important={!!mark} disabled={busy}
                      onToggle={() => void run(() => setImportant(memoFlags, ref, goal.code, goal.value, !mark))}/>}
                    {allow?.toggle && <ConfirmComplete important={isPinned} busy={busy} onConfirm={() => void run(async () => {
                      await changeLog(l,{type:"toggle"},current)
                      if (!done && goal) await clearAfterComplete(memoFlags, ref, goal.code, goal.value)
                      refreshLog(v=>v+1)
                    })}>
                      <Button size="xs" variant="outline" disabled={busy}>{!done && <Check/>}{done ? "완료 취소" : "완료 처리"}</Button>
                    </ConfirmComplete>}
                  </div>}
                </article>
              })}
            </div>
          </>
        })() : !feed ? null : screen === "new" || screen === "settings" ? <>
          <div className="grid grid-cols-2 gap-2">
            <div className="relative">
              <UserRound aria-hidden className="pointer-events-none absolute top-2 left-2 size-4 text-muted-foreground"/>
              <Input className="pl-8" aria-label="이름 또는 거래처" value={form.name} placeholder="이름 또는 거래처" maxLength={60} onChange={e => edit({...form,name:e.target.value})}/>
            </div>
            <div className="relative">
              <Phone aria-hidden className="pointer-events-none absolute top-2 left-2 size-4 text-muted-foreground"/>
              <Input className="pl-8" type="tel" aria-label="연락처" value={form.phone} placeholder="연락처" maxLength={24} onChange={e => edit({...form,phone:e.target.value})}/>
            </div>
          </div>
          {screen === "new" ? composer : <>{autoSetting}<Button disabled={busy} onClick={() => save("settings")}>저장</Button></>}
        </> : note && screen === "detail" ? <>
          {consultationReceipt(note) && <p role="status" className="flex items-center gap-2 rounded-md bg-muted p-3 text-table"><Link2 className="size-4"/>전화상담이 주문 메모로 접수되었습니다.</p>}
          <section aria-label="메모 정보" className={cn("face-panel space-y-3 rounded-lg p-3", notePinned ? "bg-danger-bg" : "bg-background")}>
            <div className="flex min-h-6 flex-wrap items-center gap-2">
              {note.privateOwner && <LockKeyhole aria-label="비공개" className="size-4"/>}
              {notePinned && <MemoBadge level="pinned">중요</MemoBadge>}
              {note.completed ? <MemoBadge level="done">완료됨</MemoBadge>
                : note.link ? <OrderStatus status={statusFor(note.link.uniq)}/>
                : note.pending ? <MemoBadge level="open">접수 확인 필요</MemoBadge>
                : note.auto ? <MemoBadge level="open">자동 접수 대기</MemoBadge>
                : <MemoBadge level="open">진행 중</MemoBadge>}
              {!target && !note.auto && feed.completionActions && <span className="ml-auto">
                <ConfirmComplete important={notePinned} busy={busy} onConfirm={() => save(note.completed ? "reopen" : "complete")}>
                  <Button size="xs" variant={note.completed ? "outline" : "default"} disabled={busy || !!text}>
                    {!note.completed && <Check/>}{note.completed ? "완료 취소" : "완료 처리"}
                  </Button>
                </ConfirmComplete></span>}
            </div>
            <Facts rows={[
              ["연락처",note.phone?<PhoneLink value={note.phone}/>:"없음"],
              ["접수",note.compare ? "연락처 대조" + (note.auto ? " · 자동 접수" : "") : undefined],
              ["작성",(note.messages[0] ? feed.names[note.messages[0].by] ?? note.messages[0].by : "") + " · " + date(note.created)],
              ["중요 표시",note.important && (note.important.author || feed.names[note.important.by] || note.important.by) + " · " + date(note.important.at)],
              ["완료",note.completed && (note.completed.author || feed.names[note.completed.by] || note.completed.by) + " · " + date(note.completed.at)],
            ]}/>
            {!note.completed && (!target || feed.importantActions) && <div className="flex flex-wrap gap-2">
              {feed.importantActions && <ImportantToggle important={!!note.important} disabled={busy || !!text} onToggle={() => save("important")}/>}
              {!target && <Button variant="outline" size="xs" disabled={busy || !!text} onClick={() => go("settings",note)}><Settings2/>접수 설정</Button>}
              {!target && !note.privateOwner && <Button variant="outline" size="xs" disabled={busy || !!text} onClick={() => go("link")}><Link2/>
                주문 연결{note.compare && orders.some(o => samePhone(o,note.phone)) && " · 연락처 일치"}</Button>}
            </div>}
          </section>
          {target && !note.completed && <section className="face-panel space-y-2 rounded-lg bg-background p-3">
            <strong>{note.link ? "주문 메모 접수 완료" : "접수 결과 확인 필요"}</strong>
            {note.link && <p>접수된 메모는 주문 상세에서 관리하세요.</p>}
            <p>{target.number} · 관리번호 {target.uniq}</p><small>{feed.names[target.by] ?? target.by} · {date(target.at)}</small>
            {note.link && <Button className="w-full" variant="outline" size="sm" disabled={busy}
              onClick={() => navigate({kind:"order", number:target.number})}>{destinationLabel({kind:"order", number:target.number})}<ChevronRight/></Button>}
            {note.pending && <Button variant="outline" disabled={busy} onClick={() => run(async () => {
              const order = orders.find(o => String(o.uniq) === target.uniq)
              if (!grid || !order) throw new Error("해당 주문이 있는 표에서 다시 확인하세요.")
              await register(session,grid,note,order,false,current)
            })}>주문에서 접수 기록 확인</Button>}
          </section>}
          <h3 className="flex items-center gap-1 pt-1 text-label font-semibold text-muted-foreground">대화 <span className="tabular-nums">{note.messages.length}</span></h3>
          <div className="divide-y divide-table-line">
            {note.messages.map(m => <article key={m.seq} className="space-y-2 py-3 first:pt-0">
              <EditableMessage key={note.id+":"+m.seq} busy={busy} body={m.text} display={mentionText(m.text,feed)}
                heading={<Author name={feed.names[m.by] ?? m.by} at={m.at} edited={!!m.editedAt}/>}
                allow={!target && m.by===feed.me ? {edit:true,delete:true} : undefined}
                blocked={!feed.messageActions ? "수정·삭제를 사용하려면 사내 메모 서버 업데이트가 필요합니다." : undefined}
                confirm={note.messages.length===1 ? "마지막 메시지와 함께 이 메모 및 접수 설정을 삭제할까요?" : "이 메시지만 삭제할까요? 다른 메시지는 유지됩니다."}
                save={change=>run(async()=>{
                  const saved = await saveMessage<Note|{deleted:true;id:string}>(session,feed.me,
                    change.type==="edit" ? "editMessage" : "deleteMessage",
                    {id:note.id,version:note.version,seq:m.seq,text:change.type==="edit" ? change.text : undefined},current)
                  setFeed(old=>old && ({...old,notes:old.notes.flatMap(n=>n.id!==saved.id ? [n] : "deleted" in saved ? [] : [saved])}))
                  if ("deleted" in saved) go("list")
                })}/>
              {m.to.length>0 && <div className="flex flex-wrap gap-1">
                {m.to.map(s => <MemoBadge key={s} level={m.seen.includes(s) ? "done" : "mention"}>
                  {feed.names[s] ?? s} · {m.seen.includes(s) ? "확인 완료" : "확인 대기"}</MemoBadge>)}
              </div>}
            </article>)}
          </div>
        </> : note && <>
          <p className="text-muted-foreground">{title(note)} · <PhoneLink value={note.phone}/></p>
          {!chosen && <Input placeholder="현재 표에서 주문번호, 이름, 상품 검색" value={query} onChange={e => search(e.target.value)}/>}
          {!orders.length && <p>주문 화면에서 대상 주문을 조회한 뒤 연결해 주세요.</p>}
          {orders.filter(o => chosen ? chosen === o : includes([o.shop_ord_no,o.uniq,o.order_name,o.to_name,o.shop_sale_name].join(" "),query))
            .sort((a,b)=>note.compare ? Number(samePhone(b,note.phone))-Number(samePhone(a,note.phone)) : 0)
            .map(o => <ListButton key={String(o.uniq)} aria-pressed={chosen === o} className="block w-full space-y-1 rounded-lg bg-panel p-3 whitespace-normal aria-pressed:bg-row-selected aria-pressed:hover:bg-row-selected-hover" onClick={() => choose(chosen ? undefined : o)}>
              <strong>{String(o.shop_ord_no)} · {String(o.shop_id)}</strong>
              <p>{[o.shop_sale_name,o.shop_opt_name,o.sale_cnt+"개"].join(" ")}</p>
              <p>{String(o.order_name)} → {String(o.to_name)}</p>
              <small>{String(o.wdate)} · 관리번호 {String(o.uniq)}</small>
              {note.compare && samePhone(o,note.phone) && <p className="text-info-fg">연락처 일치</p>}
            </ListButton>)}
          {chosen && <>
            {!orders.includes(chosen) && <Button variant="outline" onClick={() => choose(undefined)}>주문 다시 선택</Button>}
            {!samePhone(chosen,note.phone) && <p className="text-warning-fg">연락처 일치를 확인할 수 없습니다. 주문번호를 확인하세요.</p>}
            <p>전체 대화 {note.messages.length}건을 선택한 주문의 메모로 등록합니다.</p>
            <Button disabled={busy || !grid || !orders.includes(chosen)} onClick={() => run(async () => {
              await register(session,grid!,note,chosen,false,current)
              setTab("주문")
              go("detail")
            })}>연결하고 메모 등록</Button>
          </>}
        </>}
      </div>
      {screen === "detail" && note && feed && (matches(note,feed.me) || (!note.completed && !target)) &&
        <MemoFooter>
          {matches(note,feed.me) && <Button className="w-full" disabled={busy} size="sm" onClick={() => save("seen")}><Check/>확인했습니다</Button>}
          {!note.completed && !target && composer}
        </MemoFooter>}
    </MemoSheet>
  </>
}
