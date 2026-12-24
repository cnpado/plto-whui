import { Button } from "@/components/ui/button"
import { ListButton } from "@/components/ui/list-button"
import { useFallbackPrompt } from "@/ui/FallbackReason"
/*
 * 왼쪽 레일(주문·문의·재고…)과 ☰ 메뉴(드로어). 모든 ERP 화면에 보인다.
 * 메뉴 내용은 ERP 왼쪽 메뉴에서 읽고(erp-shell), 누르면 ERP 원래 링크를 누른다.
 */
import { useCallback, useEffect, useState, type ComponentType } from "react"
import {
  ArrowUpCircle,
  Bot,
  ChartPie,
  CircleHelp,
  CirclePlay,
  ClipboardList,
  MessagesSquare,
  Phone,
  Store,
  CircleEllipsis,
  CreditCard,
  Database,
  Home,
  Lock,
  LogOut,
  Logs,
  Megaphone,
  Menu,
  MessageCircleQuestionMark,
  Package2,
  Settings,
  ShoppingBasket,
  Undo2,
  Wallet,
  Warehouse,
  type LucideProps,
} from "lucide-react"

import { WorkTabs, PinButton, useTabs } from "./WorkTabs"
import { SystemSettings, useAdmin } from "../SystemSettings"
import { dispatchId, dispatchSource, dispatchTitle, setDispatchAccount, useDispatchAccount } from "../dispatch-mode"
import logoUrl from "@/assets/playauto-logo.svg"
import { cn } from "@/lib/utils"
import { activeSection, currentState, workTabKey, readMenu, type MenuSection } from "@/bridge/erp-shell"
import { readHelp, type HelpItem, type HelpKind } from "@/bridge/erp-help"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

type Icon = ComponentType<LucideProps>

/** ERP 메뉴 test-id → 아이콘. 아래 묶음(작업·로그·설정·결제)은 레일 아래쪽에 둔다. */
const ICONS: Record<string, Icon> = {
  "navi-order": ShoppingBasket,
  "navi-customer_inquiry": MessageCircleQuestionMark,
  "navi-stock": Warehouse,
  "navi-product": Package2,
  "navi-summary": ChartPie,
  "navi-calculate": Wallet,
  "navi-work": Database,
  "navi-log": Logs,
  "navi-settings": Settings,
  "navi-pay_list": CreditCard,
}
const BOTTOM = ["navi-work", "navi-log", "navi-settings", "navi-pay_list"]

/** ERP 위쪽 헤더(숨김)의 계정 메뉴 중 꼭 필요한 것. 원래 버튼을 누른다. */
const ACCOUNT: { testId: string; label: string; icon: Icon }[] = [
  { testId: "navi-dropdown-main_home", label: "홈으로", icon: Home },
  { testId: "navi-notice_list", label: "공지사항", icon: Megaphone },
  { testId: "navi-dropdown-lock_screen", label: "화면 잠금", icon: Lock },
  { testId: "navi-dropdown-logout", label: "로그아웃", icon: LogOut },
]

export const DRAWER_EVENT = "whui:drawer"

/** 화면 머리말의 ☰ 버튼이 부른다: 지금 화면이 속한 메뉴를 연다. */
export function openDrawer() {
  window.dispatchEvent(new CustomEvent(DRAWER_EVENT))
}

function useErpMenu() {
  const read = () => ({ menu: readMenu() ?? [], ...currentState(), account: workTabKey() })
  const [v, setV] = useState(read)
  useEffect(() => {
    const on = () => setV(read())
    // 주소가 바뀐 순간에는 활성 탭만 맞춘다. 메뉴와 건수는 메뉴를 열 때와 정기 갱신 때 읽는다.
    const change = () => {
      const account = workTabKey()
      const state = currentState()
      setV(old => old.account === account ? { ...old, ...state } : read())
    }
    window.addEventListener("hashchange", change)
    const t = window.setInterval(on, 1500)
    return () => {
      window.removeEventListener("hashchange", change)
      window.clearInterval(t)
    }
  }, [])
  return [v, () => setV(read())] as const
}

export function Shell({ onTurnOff }: { onTurnOff: () => void }) {
  const data = useErpMenu()
  return <AccountShell key={data[0].account} data={data} onTurnOff={onTurnOff} />
}

function AccountShell({ data, onTurnOff }: { data: ReturnType<typeof useErpMenu>; onTurnOff: () => void }) {
  const [{ menu: native, name, title, account }, refresh] = data
  const dispatch = useDispatchAccount() === account && !!account && name === dispatchSource
  useEffect(() => () => setDispatchAccount(null), [account])
  const menu = native.map(section => {
    const source = section.items.find(item => item.state === dispatchSource)
    if (!source || !account) return section
    const items = [...section.items]
    items.splice(items.indexOf(source), 0, { label: dispatchTitle, badge: "β", state: dispatchId, anchor: source.anchor })
    return { ...section, items }
  })
  const orderMenu = menu.find(section => section.items.some(item => item.state === dispatchId))
  const state = dispatch && orderMenu ? dispatchId : name
  const current = activeSection(menu, state)
  const admin = useAdmin()
  const [manage, setManage] = useState(false)
  useEffect(()=>{ if (!admin) setManage(false) },[admin])
  // 드로어에 보이는 묶음(test-id). null이면 닫힘.
  const [drawer, setDrawer] = useState<string | null>(null)
  const [reasonPrompt, askReason] = useFallbackPrompt()

  const base = useTabs(account, state, () => setDrawer(null))
  const tabs: typeof base = { ...base, visit(item) {
    setDrawer(null)
    if (item.state === dispatchId) {
      setDispatchAccount(account)
      const source = orderMenu?.items.find(it => it.state === dispatchSource)
      if (source && name !== dispatchSource) base.visit(source)
      return
    }
    setDispatchAccount(null)
    if (!dispatch || item.state !== name) base.visit(item)
  } }
  const openFor = useCallback(
    (key: string | null) => {
      refresh()
      setDrawer(key)
    },
    [refresh],
  )

  useEffect(() => {
    const on = () => openFor(current?.key ?? menu[0]?.key ?? null)
    window.addEventListener(DRAWER_EVENT, on)
    return () => window.removeEventListener(DRAWER_EVENT, on)
  }, [openFor, current?.key, menu])

  useEffect(() => {
    if (!drawer) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(null)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [drawer])

  const top = menu.filter((s) => !BOTTOM.includes(s.key))
  const bottom = BOTTOM.map((k) => menu.find((s) => s.key === k)).filter((s): s is MenuSection => !!s)
  const shown = drawer ? menu.find((s) => s.key === drawer) : null

  const pick = (s: MenuSection) => {
    if (s.direct && !(admin && s.key === "navi-settings")) {
      tabs.visit(s.direct)
      setDrawer(null)
    } else openFor(drawer === s.key ? null : s.key)
  }

  return (
    <>
      {reasonPrompt}
      <WorkTabs tabs={tabs} menu={menu} state={state} title={title} />
      {manage && admin && <SystemSettings session={admin} close={()=>setManage(false)}/>}
      {tabs.notice && <div role="status" className="pointer-events-none fixed top-12 left-1/2 z-(--z-notice) -translate-x-1/2 rounded-lg bg-sidebar px-4 py-2 text-table text-sidebar-active-foreground">{tabs.notice}</div>}
      <nav aria-label="ERP 메뉴" className="fixed top-0 bottom-0 left-0 z-(--z-rail) flex w-16 flex-col justify-between bg-sidebar px-2 py-3 select-none">
        <div className="flex min-h-0 flex-col items-center gap-6">
          <Button variant="ghost" size="icon-xs"
            title="홈으로"
            className="hover:bg-sidebar-panel"
            onClick={() => { setDispatchAccount(null); (document.querySelector('[test-id="navi-dropdown-main_home"]') as HTMLElement | null)?.click() }}
          >
            <img src={logoUrl} width={20} height={20} alt="플레이오토" />
          </Button>
          <ul className="flex min-h-0 w-full flex-col gap-4 overflow-y-auto [scrollbar-width:none]">
            {top.map((s) => (
              <RailItem key={s.key} section={s} active={current?.key === s.key} open={drawer === s.key} onClick={() => pick(s)} />
            ))}
          </ul>
        </div>
        <ul className="flex w-full flex-col gap-4 pt-4">
          {bottom.map((s) => (
            <RailItem key={s.key} section={s} active={current?.key === s.key} open={drawer === s.key} onClick={() => pick(s)} round />
          ))}
          <UpdateRailItem />
          <HelpMenu />
        </ul>
      </nav>

      {shown && (
        <>
          <div className="fixed inset-0 left-16 z-(--z-drawer-scrim)" onPointerDown={() => setDrawer(null)} />
          <aside
            aria-label={shown.title}
            className="fixed top-0 bottom-0 left-16 z-(--z-rail) flex w-[232px] flex-col gap-6 bg-sidebar-panel px-5 py-3 shadow-elev-3"
          >
            <Button variant="ghost" size="icon-xs"
              aria-label="메뉴 닫기"
              className="text-sidebar-foreground-hover hover:bg-sidebar-panel-active hover:text-sidebar-active-foreground"
              onClick={() => setDrawer(null)}
            >
              <Menu className="size-5" />
            </Button>
            <div className="flex min-h-0 flex-1 flex-col gap-6">
              <p className="panel-heading text-sidebar-active-foreground">{shown.title}</p>
              <ul className="-mx-1 flex min-h-0 flex-col gap-2 overflow-y-auto px-1">
                {admin && shown.key === "navi-settings" && <li>
                  <ListButton sidebar className="w-full rounded-lg px-3 text-body font-semibold has-[>svg]:px-3"
                    onClick={()=>{setDrawer(null);setManage(true)}}><Lock className="size-4"/>시스템 관리</ListButton>
                </li>}
                {(shown.direct ? [shown.direct] : shown.items).map((it) => {
                  const on = it.state === state
                  return (
                    <li key={it.label + it.state} className="flex items-center text-sidebar-foreground">
                      <ListButton sidebar
                        aria-current={on ? "page" : undefined}
                        onClick={() => {
                          tabs.visit(it)
                          setDrawer(null)
                        }}
                        selected={on} className="flex-1 rounded-lg px-3 text-body font-semibold"
                      >
                        <span className="min-w-0 flex-1 truncate">{it.label}</span>
                        {it.badge && it.badge !== "0" && (
                          <span className="rounded-full bg-brand px-2 text-caption text-brand-foreground tabular-nums">{it.badge}</span>
                        )}
                      </ListButton>
                    {it.state && <PinButton tabs={tabs} id={it.state} label={it.label} />}
                    </li>
                  )
                })}
              </ul>
            </div>
            <div className="flex flex-col gap-1 border-t border-sidebar-border pt-3">
              {ACCOUNT.map(({ testId, label, icon: I }) => {
                const el = document.querySelector<HTMLElement>(`[test-id="${testId}"]`)
                if (!el) return null
                return (
                  <ListButton sidebar
                    key={testId}
                    onClick={() => {
                      setDrawer(null)
                      setDispatchAccount(null)
                      el.click()
                    }}
                    className="py-2 has-[>svg]:px-3"
                  >
                    <I className="size-4" /> {label}
                  </ListButton>
                )
              })}
              <ListButton sidebar
                onClick={() => {
                  setDrawer(null)
                  askReason("shell", onTurnOff)
                }}
                className="mt-1 py-2 text-sidebar-muted-foreground has-[>svg]:px-3"
              >
                <Undo2 className="size-4" /> 원래 ERP 화면으로 보기
              </ListButton>
            </div>
          </aside>
        </>
      )}
    </>
  )
}

function RailButton({ active, round, className, ...props }: React.ComponentProps<"button"> & { active: boolean; round?: boolean }) {
  return <button type="button" {...props} className={cn(
    "relative flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-1 p-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
    round ? "rounded-xl" : "rounded-lg",
    active ? "bg-sidebar-active text-sidebar-active-foreground" : "text-sidebar-foreground hover:bg-sidebar-panel hover:text-sidebar-foreground-hover",
    className,
  )} />
}

function RailItem({ section: s, active, open, onClick, round }: { section: MenuSection; active: boolean; open: boolean; onClick: () => void; round?: boolean }) {
  const I = ICONS[s.key] ?? CircleEllipsis
  return (
    <li>
      <RailButton
        onClick={onClick}
        aria-expanded={s.direct ? undefined : open}
        aria-current={active ? "page" : undefined}
        title={s.title}
        round={round} active={active || open}
      >
        <I className="size-5 shrink-0" strokeWidth={1.75} />
        <span className="text-label font-semibold whitespace-nowrap">{s.label}</span>
      </RailButton>
    </li>
  )
}

/** 새 버전이 받아져 있을 때만 보이는 레일 버튼. 배경 스크립트가 html에 data-whui-update(버전)를 단다(background.ts). */
function useUpdateVersion() {
  const read = () => document.documentElement.dataset.whuiUpdate ?? null
  const [version, setVersion] = useState(read)
  useEffect(() => {
    const mo = new MutationObserver(() => setVersion(read()))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-whui-update"] })
    return () => mo.disconnect()
  }, [])
  return version
}

function UpdateRailItem() {
  const version = useUpdateVersion()
  const [applying, setApplying] = useState(false)
  if (!version) return null
  return (
    <li>
      <RailButton round active={false} disabled={applying}
        title={`새 버전 ${version}이 있습니다. 누르면 업데이트하고 이 탭을 새로고침합니다.`}
        onClick={() => {
          setApplying(true)
          window.dispatchEvent(new Event("whui:apply-update"))
        }}>
        <ArrowUpCircle className="size-5 shrink-0" strokeWidth={1.75} />
        <span className="text-label font-semibold whitespace-nowrap">{applying ? "적용 중" : "업데이트"}</span>
        <span className="absolute top-2 right-2 size-2 rounded-full bg-brand" aria-label="새 버전 있음" />
      </RailButton>
    </li>
  )
}

/** 새 화면을 껐을 때 왼쪽 아래에 남는 작은 버튼. */
export function ShellOffButton({ onTurnOn }: { onTurnOn: () => void }) {
  return (
    <Button size="sm"
      onClick={onTurnOn}
      className="fixed bottom-3 left-3 z-(--z-rail) rounded-full bg-sidebar px-3 py-2 text-label font-medium text-sidebar-active-foreground hover:bg-sidebar-active"
    >
      <img src={logoUrl} width={14} height={14} alt="" /> 새 화면으로 보기
    </Button>
  )
}

const HELP_ICONS: Record<HelpKind, Icon> = {
  video: CirclePlay,
  chat: MessagesSquare,
  shop: Store,
  call: Phone,
  question: ClipboardList,
  ai: Bot,
  other: CircleHelp,
}

/** 레일 맨 아래 「도움말」: ERP 오른쪽 아래 떠 있는 도움말 버튼 묶음(숨김)을 메뉴로 옮긴 것. */
function HelpMenu() {
  const [items, setItems] = useState<HelpItem[]>([])
  const [open, setOpen] = useState(false)
  // 채팅 안 읽음 수는 ERP가 늦게 채운다. 레일 버튼에도 점으로 보인다.
  useEffect(() => {
    const on = () => setItems(readHelp())
    on()
    const t = window.setInterval(on, 3000)
    return () => window.clearInterval(t)
  }, [])
  if (!items.length) return null
  const unread = items.some((i) => i.badge)
  return (
    <li>
      <DropdownMenu
        open={open}
        onOpenChange={(v) => {
          if (v) setItems(readHelp())
          setOpen(v)
        }}
      >
        <DropdownMenuTrigger asChild>
          <RailButton title="도움말" round active={open}>
            <CircleHelp className="size-5 shrink-0" strokeWidth={1.75} />
            <span className="text-label font-semibold whitespace-nowrap">도움말</span>
            {unread && <span className="absolute top-2 right-2 size-2 rounded-full bg-brand" aria-label="읽지 않은 채팅" />}
          </RailButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="right" align="end" sideOffset={8} className="min-w-52">
          <DropdownMenuLabel>도움말 · 문의</DropdownMenuLabel>
          {items.map((it) => {
            const I = HELP_ICONS[it.kind]
            return (
              <DropdownMenuItem key={it.kind + it.label} disabled={!it.run && !it.sub} onSelect={() => it.run?.()} className={cn(!it.run && "cursor-default")}>
                <I />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span>{it.label}</span>
                  {it.sub && <span className="text-caption text-muted-foreground tabular-nums select-text">{it.sub}</span>}
                </span>
                {it.badge && <span className="rounded-full bg-brand px-2 text-caption text-brand-foreground tabular-nums">{it.badge}</span>}
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  )
}
