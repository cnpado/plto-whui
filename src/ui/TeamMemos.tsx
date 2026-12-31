import { orderStatusValue } from "@/bridge/order-status"
import { MemoFooter, MemoHeader, MemoSheet } from "./MemoSheet"
import { PhoneDesk } from "./PhoneDesk"
import { PhoneLink,usePhoneSession } from "./ContactActions"
import { useDeployment } from "./useDeployment"
import { MemoComposer, MemoSubmit, mentionText } from "./MemoComposer"
import { ListButton } from "@/components/ui/list-button"
import { Notice } from "@/components/ui/notice"
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { timeText } from "@/lib/date"
import { ask } from "@/lib/ask"
import { discardReceiptQuestion } from "@/lib/confirmation-questions"
import { ArrowLeft, Check, ChevronDown, ChevronRight, ChevronUp, Link2, LockKeyhole, LockKeyholeOpen, UserRound, Phone, Plus, RefreshCw, Settings2, Trash2, X } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { StatusBadge } from "./StatusBadge"
import { MemoOrderSummary } from "./MemoOrderSummary"
import { Input, SearchInput } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { memoIdentity } from "@/bridge/erp-shell"
import { pendingMentions } from "@/bridge/mentions"
import type { ErpGrid } from "@/bridge/erp-grid"
import { automaticOrder, connectTeamServer, localNetworkPermission, register, request, samePhone, saveMessage, SessionExpired, type Feed, type FlagRecord, type Note, type Order, type Session, type Settings } from "@/bridge/team-memos"
import { completeShippedHolds, findHoldMemo, watchOrderHold } from "@/bridge/hold-memo"
import { EditableMessage } from "./MemoActions"
import { canDiscard, consultationReceipt, archived, memoTab, type MemoTab, changeLog, logActions, loadLog, memoThread, memoTimeline, noticePending, orderStatuses, pinned, awaiting as matches, type LogMemo, type TimelineEntry } from "@/bridge/memo-log"
import { useAdminSession } from "./SystemSettings"
import { SupportPanel } from "@/components/ui/panel"
import { PanelTabs } from "./PanelHeader"
import { EMPTY_LAUNCHER, setMemoLauncher, useMemoLauncher } from "./memo-launcher"
import { useMemoNews } from "./useMemoNews"
import { NewsDot } from "./WorkCount"
import { freshNote, memoWork } from "@/lib/memo-work"
import { setPriceFeed } from "./price-feed"
import { setRecheckFeed } from "./recheck-feed"
import { tabSignal, type MemoLevel } from "@/lib/activity"
import { canMark, clearAfterComplete, markOf, noteLevel, setImportant, setMemoFlags, useMemoFlags, type MemoRef } from "@/bridge/memo-flags"
import { ConfirmComplete, PinnedMark, PinButton, PinControl, type PinKind, MemoBadge, MemoIcon } from "./MemoImportant"
import { destinationLabel, openDestination, type MemoDestination } from "@/bridge/memo-nav"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { LoadFailed } from "@/components/ui/load-failed"
import { Loading } from "@/components/ui/loading"
import { EmptyMessage } from "@/components/ui/empty-message"

const blank = { name: "", phone: "", compare: false, auto: false }
const date = timeText
const title = (n: Note) => n.name || n.phone || n.messages[0].author || n.messages[0].by
const initial = (name: string) => [...name.trim()][0] ?? "?"
function Author({ name, at, edited }: { name: string; at?: number; edited?: boolean }) {
  return <>
    <span aria-hidden className="mr-1 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-caption font-semibold text-muted-foreground">{initial(name)}</span>
    <strong className="truncate">{name}</strong>
    {at !== undefined && <small className="mr-auto ml-1 shrink-0 text-caption text-muted-foreground">{date(at)}{edited && " · 수정됨"}</small>}
  </>
}
function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return <dl className="grid grid-cols-[64px_1fr] gap-x-2 gap-y-1 text-label">
    {rows.filter(([,value]) => value).map(([label,value]) => <div key={label} className="contents">
      <dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 break-all">{value}</dd>
    </div>)}
  </dl>
}
/** 공지를 확인한 직원 수와 아직 확인하지 않은 이름 */
function readers(notice: NonNullable<Note["notice"]>, feed: Feed) {
  const left = feed.staff.filter(id => !notice.seen.includes(id)).map(id => feed.names[id] ?? id)
  return left.length ? `${feed.staff.length - left.length}/${feed.staff.length}명 · 아직 ${left.join(", ")}` : "모두 확인"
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
      if (permission === "denied") setMessage("플토 사이트 설정에서 로컬 네트워크 접근을 허용하세요.")
      else if (permission === "prompt" && !slow) setMessage("브라우저에 로컬 네트워크 접근 요청이 뜨면 허용하세요.")
      else if (slow) setMessage("사내 메모 서버 응답을 기다리고 있습니다. 사내망 연결과 서버 실행 상태를 확인하세요.")
    }
    void check(false)
    const timer = window.setTimeout(()=>void check(true),5000)
    return ()=>{live=false;clearTimeout(timer)}
  },[])
  return <Loading>{message}</Loading>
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
  return <>
    {visible.map(c=>{
      const close=()=>hide(prev=>({...prev,[c.slot]:c.id}))
      return <Notice key={c.id} icon={Phone} onClose={close} closeLabel="전화 알림 닫기"
        title={{ring:"전화 수신 중",call:"통화 중인가요?",end:"수신 종료"}[c.kind]}
        actions={c.kind==="call" && <>
          <Button size="sm" onClick={()=>{close();write()}}>제가 통화 중</Button>
          <Button size="sm" variant="outline" onClick={close}>다른 직원이 통화 중</Button>
        </>}>{c.name}</Notice>
    })}
  </>
}

function ConsultationReceipt({note,open}:{note:Note;open:()=>void}) {
  const link=consultationReceipt(note)
  if(!link) return null
  return <ListButton className="w-full gap-2 whitespace-normal bg-panel p-3 hover:bg-field-hover" onClick={open}>
    <Link2 className="size-4 shrink-0 text-muted-foreground"/>
    <span className="min-w-0 flex-1">
      <strong className="block truncate font-semibold">{note.name || note.phone} · 주문 메모로 접수됨</strong>
      <span className="block truncate type-help">{link.number || link.uniq} · {date(link.at)}</span>
      <span className="block truncate text-table">{note.messages.at(-1)?.text}</span>
    </span>
    <ChevronRight className="size-4 shrink-0"/>
  </ListButton>
}

const quiet = () => () => {}
const noVersion = () => 0

/** 조회나 페이지 이동으로 표가 바뀌면 저장 직전까지 기다리지 않고 연결 가능한 주문을 바꾼다. */
function OrderPicker({ grid, account, note, busy, connect }: {
  grid?: ErpGrid
  account: string
  note: Note
  busy: boolean
  connect: (grid: ErpGrid, order: Order) => void
}) {
  const [query, search] = useState("")
  const [chosen, choose] = useState<Order>()
  useSyncExternalStore(grid?.subscribe ?? quiet, grid?.getVersion ?? noVersion)
  const orders = grid?.memoOrders(account) ?? []
  if (!orders.length && grid?.isOrderList && grid.snapshot().loading) return <Loading>주문을 불러오는 중…</Loading>
  if (chosen && !orders.includes(chosen)) return <>
    <Alert variant="warning"><AlertDescription>주문 목록이 바뀌었습니다. 연결할 주문을 다시 선택하세요.</AlertDescription></Alert>
    <Button variant="outline" size="sm" disabled={busy} onClick={() => choose(undefined)}>주문 다시 선택</Button>
  </>
  if (!grid || !orders.length) return <EmptyMessage>주문 화면에서 대상 주문을 조회한 뒤 연결하세요.</EmptyMessage>
  const matches = chosen ? [chosen] : orders
    .filter(o => includes([o.shop_ord_no, o.uniq, o.order_name, o.to_name, o.shop_sale_name, o.shop_opt_name, o.shop_id, o.shop_name].join(" "), query))
    .sort((a, b) => note.compare ? Number(samePhone(b, note.phone)) - Number(samePhone(a, note.phone)) : 0)
  return <>
    {!chosen && <SearchInput placeholder="현재 표에서 주문번호, 이름, 상품 검색" value={query} disabled={busy} onValueChange={search}/>}
    {!matches.length && <EmptyMessage>현재 표에 일치하는 주문이 없습니다.</EmptyMessage>}
    {matches.map(o => <ListButton key={String(o.uniq)} disabled={busy} aria-pressed={chosen === o} picked={chosen === o}
      className={cn("block w-full space-y-1 rounded-lg p-3 whitespace-normal", !chosen && "bg-panel")}
      onClick={() => choose(chosen ? undefined : o)}>
      <MemoOrderSummary order={o} />
      {note.compare && samePhone(o, note.phone) && <span className="block text-info-fg">연락처 일치</span>}
    </ListButton>)}
    {chosen && <>
      {!samePhone(chosen, note.phone) && <Alert variant="warning"><AlertDescription>연락처가 일치하는지 확인할 수 없습니다. 주문번호를 확인하세요.</AlertDescription></Alert>}
      <p>전체 대화 {note.messages.length}건을 선택한 주문의 메모로 등록합니다.</p>
      <Button loading={busy} onClick={() => connect(grid, chosen)}>연결하고 메모 등록</Button>
    </>}
  </>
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
  const [tab, setTab] = useState<MemoTab>("일반")
  const [queries, setQueries] = useState<Partial<Record<MemoTab, string>>>({})
  const query = queries[tab] ?? ""
  const [expandedTabs, setExpandedTabs] = useState<Partial<Record<MemoTab, boolean>>>({})
  const expanded = !!expandedTabs[tab]
  const [id, select] = useState("")
  const [form, edit] = useState<Settings>(blank)
  const [personal, setPersonal] = useState(false)
  // 새 메모를 고정하는 방식
  const [kind, setKind] = useState<PinKind>("")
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
  const news = useMemoNews(account, feed, open)
  // 새 소식을 이미 본 탭. 다시 열 때 새 표시(news.marks)가 새로 정해지므로 지우지 않는다.
  const [viewed, setViewed] = useState<string[]>([])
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
      setQueries({})
      setExpandedTabs({})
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
    return () => setMemoLauncher(EMPTY_LAUNCHER)
  }, [])
  // 미확인 멘션이 있으면 해당 탭, 그 외에는 일반 탭을 먼저 연다.
  const wasOpen = useRef(open)
  useEffect(() => {
    if (open && !wasOpen.current && screen === "list") { setTab(mentionTab); setExpandedTabs({}); setQueries({}) }
    wasOpen.current = open
  }, [open,screen,mentionTab])
  const target = note?.link ?? note?.pending
  const [logs, setLogs] = useState<LogMemo[]>([])
  const [logError, setLogError] = useState(false)
  // 마지막으로 끝까지 읽은 조회를 시작한 때. 그 전에 접수한 메모가 없으면 주문에서 지워진 것이다.
  const [logsAt, setLogsAt] = useState(0)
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
  const work = useMemo(() => memoWork(feed?.notes ?? [], feed?.flags ?? [], logs, feed?.me ?? ""), [feed, logs])
  const {fresh,tagged,dismiss} = news
  useEffect(() => { setMemoLauncher({ count: work, fresh, tagged, dismiss, alert: !!(problem || offline || feed?.beeperAlert) }) }, [work, fresh, tagged, dismiss, problem, offline, feed?.beeperAlert])

  const flagged = (memo:string) => !!feed?.flags?.some(f => f.memo === memo)
  const memoFlags = useMemoFlags()
  async function discard(n:Note) {
    await request(session, "discard", {id:n.id, uniq:n.link?.uniq})
    setFeed(old => old && ({...old, notes: old.notes.filter(other => other.id !== n.id)}))
    refreshLog(v => v + 1)
  }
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
      discard: feed?.receiptDeletion ? discard : undefined,
    })
  }, [feed, session])
  useEffect(() => () => setMemoFlags({ready:false, flags:[], notes:[], flag:undefined, note:undefined, discard:undefined}), [])
  useEffect(() => { setPriceFeed(feed?.prices) }, [feed])
  useEffect(() => () => setPriceFeed(), [])
  useEffect(() => { setRecheckFeed(feed?.rechecks ? { records: feed.rechecks, names: feed.names } : null) }, [feed])
  useEffect(() => () => setRecheckFeed(null), [])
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
  // 확인하지 않은 공지와 고정한 진행 중 메모는 검색과 관계없이 각 탭 아래 고정 영역에만 보여 준다.
  const onTop = (e:TimelineEntry) => pinned(e,flagged) || !!e.note && noticePending(e.note,feed?.me ?? "")
  const pins = timeline.filter(onTop)
  const tabPins = pins.filter(e => memoTab(e) === tab)

  // 목록의 아이콘은 메모 상태로만 정한다. 열어 본 것만으로는 바뀌지 않는다.
  const levelOf = ({note:n,log}:TimelineEntry):MemoLevel => n ? noteLevel(n, feed?.me)
    : log && log.status !== "완료" && flagged(log.id.slice(4)) ? "pinned" : log?.status === "완료" ? "done" : "open"
  function tabIndicator(t:MemoTab) {
    const entries=timeline.filter(e=>memoTab(e)===t)
    const level=tabSignal(
      pins.some(e=>memoTab(e)===t),
      entries.some(e=>e.note && feed && matches(e.note,feed.me)),
      entries.some(e=>e.log?.status!=="완료" && levelOf(e)==="open"),
    )
    // 고정한 메모는 탭 바로 아래에 보이므로, 태그도 있으면 태그를 알린다.
    return <>
      {level && <MemoIcon level={level==="pinnedMention" ? "mention" : level}
        label={level==="pinnedMention" ? "고정 메모와 나에게 확인 요청 있음" : level==="open" ? "미완료 메모 있음" : undefined}/>}
      {t!==tab && entries.some(e=>e.note && freshNote(e.note,news.marks.filter(k=>!viewed.includes(k)))) && <NewsDot/>}
    </>
  }
  /** 떠나는 탭과 고른 탭의 새 소식은 본 것으로 친다. */
  function pickTab(next:MemoTab) {
    const shown = timeline.filter(e=>[tab,next].includes(memoTab(e)))
    setViewed(old=>[...new Set([...old,...news.marks.filter(k=>shown.some(e=>e.note && freshNote(e.note,[k])))])])
    setTab(next)
  }
  const visible = !open ? [] : timeline.filter(entry => {
    const {note:n,log} = entry
    if (!(tab==="전화상담" && consultationReceipt(n)) && (onTop(entry) || memoTab(entry) !== tab)) return false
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
      const started = Date.now()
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
        if (live) { setLogs(fetched); setLogsAt(started) }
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
    catch (err) { error(err instanceof Error ? err.message : "연결을 확인하세요."); return false }
    finally {
      lock.current = false
      wait(false)
      if (!automatic) refresh(n => n+1)
    }
  }

  function go(next: typeof screen, n?: Note) {
    error("")
    selectLog(undefined)
    if (next === "new") { edit(blank); setKind(""); setPersonal(false) }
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
        throw Error("자동 접수를 사용하려면 연락처를 입력하세요.")
      const data = op === "create" ? {...settings, important:kind==="progress", notice:!isPrivate && kind==="notice"} : op === "notice" ? {notice:!note?.notice} : op === "settings" ? settings : op === "important" ? {important:!note?.important} : {}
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
  const noteNotice = !!note && noticePending(note, feed?.me ?? "")
  const noteLog = note && timeline.find(e=>e.id===note.id)?.log
  const notePinned = note ? pinned({note, log:noteLog}) : false
  const noteDestination = note?.link && destinationOf(noteLog,note)
  // 서버와 PC의 시계 차이를 1분까지 감안한다.
  const orphan = !!note?.link && !noteLog && !logError && logsAt > note.link.at + 60000
  const closed = visible.filter(e=>archived(e,feed?.me ?? ""))
  const activeEntries = visible.slice(0,visible.length-closed.length)
  const privateMemo = screen === "new" ? personal : !!note?.privateOwner
  const noNotice = !feed?.notices ? "공지는 서버 업데이트 후 사용할 수 있습니다"
    : privateMemo ? "비공개 메모는 공지로 올릴 수 없습니다"
    : screen !== "new" && note && (note.link || note.pending || note.auto || note.source==="phone") ? "주문·전화상담 메모는 공지로 올릴 수 없습니다" : undefined
  const autoSetting = <div className="space-y-1">
    <label className="flex items-center justify-between gap-2 font-medium">
      주문에 메모 자동 접수
      <Switch aria-label="주문에 메모 자동 접수" disabled={busy || privateMemo || (screen==="new" ? kind==="notice" : !!note?.notice)} checked={!privateMemo && form.auto}
        onCheckedChange={auto=>edit({...form,auto})}/>
    </label>
    <p className="text-label break-keep text-muted-foreground">{privateMemo
      ? "비공개 메모는 나만 볼 수 있고, 주문 연결과 멘션을 사용할 수 없습니다."
      : "신규주문 화면에서 주문자 또는 수령자 연락처가 일치하는 새 주문이 한 건이면 이 대화를 주문 메모로 자동 접수합니다."}</p>
  </div>
  const composer = feed && <MemoComposer feed={feed} text={text} type={type} busy={busy}
    personal={privateMemo} below={screen==="new" && autoSetting}
    externalSubmit={screen==="new"} save={()=>save(screen === "new" ? "create" : "reply")}/>
  const newFooter = screen==="new" && feed && <MemoFooter>
    <MemoSubmit text={text} personal={personal} busy={busy} save={()=>save("create")}>
      <Button variant="ghost" size="icon" aria-label="비공개" aria-pressed={personal} disabled={busy || !feed.privateNotes}
        title={!feed.privateNotes ? "비공개 메모는 서버 업데이트 후 사용할 수 있습니다" : personal ? "나만 보기 · 누르면 전 직원 공개" : "전 직원 공개 · 누르면 나만 보기"}
        onClick={()=>{setPersonal(!personal);edit({...form,auto:false});if(kind==="notice") setKind("progress")}}>
        {personal ? <LockKeyhole/> : <LockKeyholeOpen/>}
      </Button>
      <PinControl kind={kind} disabled={busy || !feed.importantActions} noNotice={noNotice}
        onChange={next=>{setKind(next);if(next==="notice") edit({...form,auto:false})}}/>
    </MemoSubmit>
  </MemoFooter>
  // 상담과 메모는 같은 자리를 쓴다. 뒤에 있는 초안은 보관하되 Tab과 클릭은 받지 않는다.
  const [phoneOpen,setPhoneOpen]=useState(false)
  const covered = !!(feed?.phoneAssigned && feed.consultation && phoneOpen)
  const historyButton=useRef<HTMLButtonElement>(null)
  const wasCovered=useRef(false)
  useEffect(()=>{
    if (wasCovered.current && !covered && open) historyButton.current?.focus()
    wasCovered.current=covered
  },[covered,open])
  const alerts=feed?.phoneAssigned && (feed.consultation ? <PhoneDesk session={session} feed={feed} open={phoneOpen} setOpen={setPhoneOpen}
    hideMemo={()=>show(false)} refresh={()=>{refresh(n=>n+1);refreshLog(n=>n+1)}}/> : <PhoneAlerts session={session} write={()=>{
    if(!busy && !text && screen==="list") go("new")
    show(true)
  }}/>)
  if (!open) return <>{alerts}</>
  return <>
    {alerts}
    <MemoSheet aria-label="메모" hidden={covered} inert={covered} className={covered ? "hidden" : undefined} data-whui-area="공동 메모" onKeyDown={e => {
      e.stopPropagation()
      if (e.key === "Escape") show(false)
    }}>
      <MemoHeader>
        {screen !== "list" && <Button variant="ghost" size="icon-sm" aria-label="뒤로" disabled={busy}
          onClick={() => go(screen === "settings" || screen === "link" ? "detail" : "list")}><ArrowLeft/></Button>}
        <strong className="type-section flex-1 truncate">{{list:"메모",new:"새 메모",detail:selectedLog?.title ?? (note ? title(note) : "메모"),link:"주문 연결",settings:"연락처 및 접수 설정"}[screen]}</strong>
        {feed?.phoneAssigned && feed.consultation && <Button ref={historyButton} variant="ghost" size="icon-sm" aria-label="최근 통화" title="최근 통화" onClick={()=>setPhoneOpen(true)}><Phone/></Button>}
        {session && <Button variant="ghost" size="icon-sm" aria-label="새로고침" onClick={() => {refresh(n => n+1);refreshLog(n=>n+1)}}><RefreshCw/></Button>}
        <Button variant="ghost" size="icon-sm" aria-label="닫기" onClick={() => show(false)}><X/></Button>
      </MemoHeader>
      <div className="shrink-0 space-y-2 px-4 pb-2 empty:hidden">
        {feed?.beeperAlert && <Alert variant="warning"><AlertTitle>문자 발송 장애</AlertTitle><AlertDescription>{feed.beeperAlert}</AlertDescription></Alert>}
        {problem ? <Alert variant="destructive"><AlertDescription>{problem}</AlertDescription></Alert>
          : offline && (feed || screen !== "list") && <Alert variant="warning"><AlertDescription>{offline}</AlertDescription></Alert>}
      </div>
      {screen === "list" && <div className="flex h-9 shrink-0 overflow-x-auto px-4">
        <PanelTabs<MemoTab> title="메모" value={tab}
          tabs={(["일반","전화상담","주문","상품"] as const).map(id=>({id,label:id,indicator:tabIndicator(id)}))}
          onChange={pickTab}/>
      </div>}
      {screen === "list" && tabPins.length>0 && <section aria-label={`${tab} 고정 메모 ${tabPins.length}건`}
        className="mx-2 mt-2 max-h-[min(144px,24vh)] shrink-0 overflow-y-auto overscroll-contain rounded-lg bg-danger-bg p-1">
        {tabPins.map(entry => {
          const {note:n,log} = entry
          const notice = !!n && noticePending(n,feed?.me ?? "")
          const mark = n ? n.notice ?? n.important : feed?.flags?.find(f => "erp-" + f.memo === log?.id)
          const name = log?.title || (n ? title(n) : "메모")
          const product = log?.product && log.product !== name ? log.product : n && !log ? n.phone : undefined
          return <ListButton key={entry.id} className="block w-full space-y-1 px-2 py-2 whitespace-normal hover:bg-danger-bg-hover focus-visible:bg-danger-bg-hover"
            title={notice ? "확인했습니다를 누를 때까지 고정됩니다." : "완료 처리 전까지 고정됩니다."} onClick={() => openEntry(entry)}>
            <span className="flex h-5 items-center gap-2">
              <PinnedMark mark={mark} notice={notice}/>
              <span className="shrink-0 text-label font-semibold text-danger-fg">{notice ? "공지" : "진행 중"}</span>
              {n?.privateOwner && <LockKeyhole aria-label="비공개" className="size-4"/>}
              <strong className="max-w-[45%] shrink-0 truncate">{name}</strong>
              {n && freshNote(n,news.marks) && <NewsDot label="새로 들어옴"/>}
              {product && <span className="min-w-0 flex-1 truncate type-help" title={product}>{product}</span>}
              {n && !notice && matches(n,feed?.me ?? "") && <MemoBadge level="mention" className="ml-auto">확인 요청</MemoBadge>}
            </span>
            <span className="block truncate pl-6 text-table text-muted-foreground">{log?.text ?? n?.messages.at(-1)?.text}</span>
          </ListButton>
        })}
      </section>}
      <div key={screen + tab} className={cn("min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 pb-4 [scrollbar-gutter:stable]", screen === "list" ? "pt-3" : "pt-1")}>
        {screen === "list" ? <>
          {!feed && !offline && <ConnectionStatus/>}
          {!feed && offline && <LoadFailed className="py-3" reload={()=>{warn("");refresh(v=>v+1)}}>{offline}</LoadFailed>}
          {logError && <Alert variant="warning"><AlertDescription>메모관리 기록을 갱신하지 못했습니다. 위의 새로고침을 누르세요.</AlertDescription></Alert>}
          <SearchInput aria-label="메모 검색" placeholder={tab === "상품" ? "상품명, 쇼핑몰, 내용" : tab==="일반" ? "이름, 연락처, 내용" : "이름, 연락처, 주문번호, 내용"} value={query}
            onValueChange={value => setQueries(prev => ({...prev,[tab]:value}))}/>
          <div className="space-y-3 empty:hidden">
            {[activeEntries,closed].map((group,index)=>group.length>0 && <div key={index} className="space-y-1">
              {index===1 && <Button variant="ghost" className="w-full justify-start text-table text-muted-foreground tabular-nums aria-expanded:bg-transparent aria-expanded:hover:bg-accent"
                aria-expanded={expanded || !!query.trim()} disabled={!!query.trim()} onClick={()=>setExpandedTabs(prev=>({...prev,[tab]:!expanded}))}>
                완료됨 {closed.length}<span className="ml-auto">{expanded || query.trim() ? <ChevronUp/> : <ChevronDown/>}</span>
              </Button>}
              {(index===0 || expanded || !!query.trim()) && group.map(entry => {
              const {id:entryId,note:n,log,time} = entry
              if(tab==="전화상담" && n && consultationReceipt(n)) return <ConsultationReceipt key={entryId} note={n}
                open={()=>{pickTab("주문");openEntry(entry)}}/>
              const level = levelOf(entry)
              const request = n && feed && matches(n,feed.me)
              const kind = memoTab(entry)
              const status = kind==="주문"
                ? n && !n.link ? <MemoBadge level="open">{n.pending ? "접수 확인 필요" : "연결 대기"}</MemoBadge>
                  : <StatusBadge {...orderStatusValue(statusFor(log?.uniq || n?.link?.uniq))} />
                : kind==="전화상담" && n && (n.pending || n.auto)
                  ? <MemoBadge level="open">{n.pending?"접수 확인 필요":"자동 연결 대기"}</MemoBadge>
                  : n?.completed ? <MemoBadge level="done">완료됨</MemoBadge> : n?.notice && <MemoBadge level="done">공지</MemoBadge>
              const orderNumber = log?.number || n?.link?.number
              const author = log?.by || n?.messages.at(-1)?.author || n?.messages.at(-1)?.by || "작성자 미상"
              const heading = log?.title || (n && title(n))
              const description = [log?.shop,orderNumber].filter(Boolean).join(" · ") || (n?.pending ? "접수 결과 확인 필요" :
                n?.compare && orders.some(e=>samePhone(e,n.phone)) ? "일치하는 주문 있음" : n?.phone)
              return <ListButton key={entryId} className="block w-full space-y-1 rounded-lg p-2 whitespace-normal hover:bg-row-hover focus-visible:bg-row-hover"
                onClick={() => openEntry(entry)}>
                <div className="flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted-foreground">
                  <MemoIcon level={level}/>
                  <strong className="truncate text-label font-semibold text-foreground" title={author}>{author}</strong>
                  <time className="shrink-0 tabular-nums">{time ? date(time) : "–"}</time>
                  {n && freshNote(n,news.marks) && <NewsDot label="새로 들어옴"/>}
                  {n?.privateOwner && <LockKeyhole aria-label="비공개" className="size-4"/>}
                  {request && <MemoBadge level="mention" className="ml-auto shrink-0">확인 요청</MemoBadge>}
                  {!request && status && <span className="ml-auto shrink-0">{status}</span>}
                </div>
                <div className="space-y-1 pl-6">
                  <div className="flex h-5 items-center gap-2">
                    <strong className="truncate font-semibold">{heading}</strong>
                    {request && status}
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
          {reading && <Loading>메모를 불러오는 중…</Loading>}
          {feed && !reading && !logError && !visible.length && <p className="text-center text-muted-foreground">표시할 메모가 없습니다.</p>}
        </> : selectedLog && !note ? (() => {
          const thread = memoThread(logs, selectedLog)
          const pinnedIn = (l:LogMemo) => l.status !== "완료" && !!markOf(memoFlags, logRef(l))
          const hasPin = thread.some(pinnedIn)
          const destination = destinationOf(selectedLog)
          const open = thread.filter(l => l.status !== "완료").length
          const facts:[string,string|undefined][] = [["주문번호",selectedLog.number],["관리번호",selectedLog.uniq],["쇼핑몰",selectedLog.shop],["상품",selectedLog.product]]
          return <>
            <SupportPanel as="section" aria-label={selectedLog.kind + " 정보"} className={cn("relative space-y-related", hasPin ? "memo-pinned bg-danger-bg" : undefined)}>
              <div className="flex min-h-6 flex-wrap items-center gap-2">
                {selectedLog.kind === "주문" ? <StatusBadge {...orderStatusValue(statusFor(selectedLog.uniq))} />
                  : <strong className="text-label">상품 정보</strong>}
                {hasPin && <MemoBadge level="pinned">진행 중</MemoBadge>}
                {destination && <Button variant="ghost" size="xs" className="ml-auto text-muted-foreground after:absolute after:inset-0 after:rounded-lg hover:text-foreground"
                  title={destinationLabel(destination)} disabled={busy} onClick={() => navigate(destination)}>
                  {selectedLog.kind} 보기<ChevronRight/>
                </Button>}
              </div>
              <Facts rows={facts}/>
            </SupportPanel>
            <h3 className="type-label flex items-center gap-1 pt-1">
              {selectedLog.kind} 메모 <span className="tabular-nums">{thread.length}</span>
              {open > 0 && <span className="ml-auto text-caption font-normal">미완료 {open}건</span>}
            </h3>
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
                  isPinned ? "memo-pinned bg-danger-bg" : l.id === selectedLog.id && "face-picked bg-row-selected")}>
                  <EditableMessage key={l.id + ":" + l.modified} body={l.text} busy={busy} allow={allow}
                    heading={<>
                      <Author name={l.by || "작성자 미상"} at={l.time}/>
                      <MemoBadge level={done ? "done" : isPinned ? "pinned" : "open"}>{done ? "완료됨" : isPinned ? "진행 중" : "미완료"}</MemoBadge>
                    </>}
                    save={change=>run(async()=>{
                      await changeLog(l,change,current)
                      if (change.type === "delete") setLogs(old=>old.filter(other=>other.id!==l.id))
                      refreshLog(v=>v+1)
                      if (change.type === "delete" && l.id === selectedLog.id && thread.length === 1) go("list")
                    })}/>
                  {l.receipt && <p className="text-caption text-muted-foreground">공동 메모에서 접수한 대화</p>}
                  {(markable || allow?.toggle) && <div className="flex items-center justify-end gap-1">
                    {markable && <PinButton on={!!mark} disabled={busy}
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
          {note.link ? <SupportPanel as="section" aria-label="연결한 주문" className={cn("relative space-y-related", notePinned ? "memo-pinned bg-danger-bg" : undefined)}>
            <div className="flex min-h-6 flex-wrap items-center gap-2">
              <StatusBadge {...orderStatusValue(statusFor(note.link.uniq))} />
              {notePinned && <MemoBadge level="pinned">진행 중</MemoBadge>}
              {noteDestination && <Button variant="ghost" size="xs" className="ml-auto text-muted-foreground after:absolute after:inset-0 after:rounded-lg hover:text-foreground"
                title={destinationLabel(noteDestination)} disabled={busy} onClick={() => navigate(noteDestination)}>주문 보기<ChevronRight/></Button>}
            </div>
            <Facts rows={[
              ["상품",noteLog?.product],
              ["쇼핑몰",noteLog?.shop],
              ["주문번호",note.link.number],
              ["관리번호",note.link.uniq],
              // 주문 보기 버튼이 면 전체를 덮으므로 전화 걸기는 그 위에 둔다.
              ["연락처",note.phone && <span className="relative z-1"><PhoneLink value={note.phone}/></span>],
              ["연결",(feed.names[note.link.by] ?? note.link.by) + " · " + date(note.link.at)],
              ["고정",note.important && (note.important.author || feed.names[note.important.by] || note.important.by) + " · " + date(note.important.at)],
            ]}/>
          </SupportPanel> : <SupportPanel as="section" aria-label="메모 정보" className={cn("space-y-related", notePinned || noteNotice ? "memo-pinned bg-danger-bg" : undefined)}>
            <div className="flex min-h-6 flex-wrap items-center gap-2">
              {note.privateOwner && <LockKeyhole aria-label="비공개" className="size-4"/>}
              {notePinned && <MemoBadge level="pinned">진행 중</MemoBadge>}
              {note.notice && <MemoBadge level={noteNotice ? "notice" : "done"}>공지</MemoBadge>}
              {note.completed ? <MemoBadge level="done">완료됨</MemoBadge>
                : note.pending ? <MemoBadge level="open">접수 확인 필요</MemoBadge>
                : note.auto ? <MemoBadge level="open">자동 접수 대기</MemoBadge>
                : !notePinned && !note.notice && <MemoBadge level="open">미완료</MemoBadge>}
              <div className="ml-auto flex items-center gap-1">
                {!target && !note.auto && feed.completionActions &&
                <ConfirmComplete important={notePinned} notice={!!note.notice && !note.completed} busy={busy} onConfirm={() => save(note.completed ? "reopen" : "complete")}>
                  <Button size="xs" variant={note.completed || matches(note,feed.me) || note.notice ? "outline" : "default"} disabled={busy || !!text}>
                    {!note.completed && <Check/>}{note.completed ? "완료 취소" : note.notice ? "공지 종료" : "완료 처리"}
                  </Button>
                </ConfirmComplete>}
              </div>
            </div>
            <Facts rows={[
              ["연락처",note.phone?<PhoneLink value={note.phone}/>:"없음"],
              ["접수",note.compare ? "연락처 대조" + (note.auto ? " · 자동 접수" : "") : undefined],
              ["작성",(note.messages[0] ? feed.names[note.messages[0].by] ?? note.messages[0].by : "") + " · " + date(note.created)],
              ["공지",note.notice && (note.notice.author || feed.names[note.notice.by] || note.notice.by) + " · " + date(note.notice.at)],
              ["확인",note.notice && readers(note.notice,feed)],
              ["고정",note.important && (note.important.author || feed.names[note.important.by] || note.important.by) + " · " + date(note.important.at)],
              ["완료",note.completed && (note.completed.author || feed.names[note.completed.by] || note.completed.by) + " · " + date(note.completed.at)],
            ]}/>
            {matches(note,feed.me) && <Button className="w-full" disabled={busy} onClick={() => save("seen")}><Check/>확인했습니다</Button>}
            {!note.completed && (!target || feed.importantActions) && <div className="flex flex-wrap items-center gap-2">
              {/* 서버는 종류를 바꾸면 다른 쪽을 함께 푼다. */}
              {feed.importantActions && <PinControl kind={note.notice ? "notice" : note.important ? "progress" : ""} disabled={busy || !!text} noNotice={noNotice}
                onChange={next => save(next === "notice" || !next && note.notice ? "notice" : "important")}/>}
              {!target && <Button variant="outline" size="xs" disabled={busy || !!text} onClick={() => go("settings",note)}><Settings2/>접수 설정</Button>}
              {!target && !note.privateOwner && !note.notice && <Button variant="outline" size="xs" disabled={busy || !!text} onClick={() => go("link")}><Link2/>
                주문 연결{note.compare && orders.some(o => samePhone(o,note.phone)) && " · 연락처 일치"}</Button>}
            </div>}
          </SupportPanel>}
          {note.link && matches(note,feed.me) && <Button className="w-full" disabled={busy} onClick={() => save("seen")}><Check/>확인했습니다</Button>}
          {target && !note.link && <SupportPanel as="section" className="space-y-related">
            <strong className="font-semibold">접수 결과 확인 필요</strong>
            <p>{target.number} · 관리번호 {target.uniq}</p><small>{feed.names[target.by] ?? target.by} · {date(target.at)}</small>
            {note.pending && <Button variant="outline" disabled={busy} onClick={() => run(async () => {
              const order = orders.find(o => String(o.uniq) === target.uniq)
              if (!grid || !order) throw new Error("해당 주문이 있는 표에서 다시 확인하세요.")
              await register(session,grid,note,order,false,current)
            })}>주문에서 접수 기록 확인</Button>}
          </SupportPanel>}
          {orphan && <Alert><AlertDescription>주문에서 메모가 삭제되어 여기에만 남아 있습니다.</AlertDescription></Alert>}
          <div className="flex min-h-6 items-center gap-1 pt-1">
            <h3 className="type-label mr-auto flex items-center gap-1">{note.source==="phone" ? "전화 메모" : "대화"} <span className="tabular-nums">{note.messages.length}</span></h3>
            {note.link && feed.importantActions && !orphan && <PinButton on={!!note.important} disabled={busy} onToggle={() => save("important")}/>}
            {canDiscard(note,feed.me) && <Button variant="ghost" size="xs" className="text-muted-foreground hover:text-danger-fg" disabled={busy || !feed.receiptDeletion}
              title={feed.receiptDeletion ? undefined : "메모 삭제는 서버 업데이트 후 사용할 수 있습니다"}
              onClick={() => void (async () => {
                if (!await ask(discardReceiptQuestion(note.messages.length,orphan))) return
                await run(async () => { await discard(note); go("list") })
              })()}><Trash2/>삭제</Button>}
          </div>
          <div className="divide-y divide-table-line">
            {note.messages.map(m => <article key={m.seq} className="space-y-2 py-3 first:pt-0">
              <EditableMessage key={note.id+":"+m.seq} busy={busy} body={m.text} display={mentionText(m.text,feed,m)}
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
            </article>)}
          </div>
        </> : note && <>
          <p className="text-muted-foreground">{title(note)} · <PhoneLink value={note.phone}/></p>
          <OrderPicker key={note.id} grid={grid} account={account} note={note} busy={busy} connect={(table, order) => void run(async () => {
            await register(session,table,note,order,false,current)
            setTab("주문")
            go("detail")
          })}/>
        </>}
      </div>
      {newFooter}
      {screen === "list" && <MemoFooter>
        <div className="flex h-8 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1">
            {feed && <Author name={feed.names[feed.me] ?? feed.me}/>}
          </div>
          {tab !== "상품" && tab !== "전화상담" && <Button disabled={!feed || !!offline} onClick={() => go("new")}><Plus/>새 메모</Button>}
        </div>
      </MemoFooter>}
      {screen === "detail" && note && feed && !note.completed && !target &&
        <MemoFooter>{composer}</MemoFooter>}
    </MemoSheet>
  </>
}
