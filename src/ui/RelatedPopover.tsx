import { CellIconButton, CellLink } from "@/components/ui/cell-button"
import { useEffect, useState, type ReactNode } from "react"
import { notify } from "@/lib/ask"
import { ArrowUpRight, ExternalLink, Package, X } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverFooter, PopoverTrigger } from "@/components/ui/popover"
import { Summary, SummaryRows } from "./EditRow"
import type { LookupSource } from "@/lib/details"
import { LoadFailed } from "@/components/ui/load-failed"
import { Loading } from "@/components/ui/loading"

type Props = { source: LookupSource }

function Lookup({ source, close, navigate }: Props & { close: () => void; navigate: () => void }) {
  const [extended, extend] = useState(false)
  const [attempt, retry] = useState(0)
  const [result, setResult] = useState<Awaited<ReturnType<LookupSource["load"]>>>()
  const [error, setError] = useState("")
  const { label, external, range } = source
  const rows = result?.read()
  useEffect(() => {
    let active = true
    setError("")
    setResult(undefined)
    source.load(extended).then(data => {
      if (active) setResult(data)
    }, err => {
      if (active) setError(err instanceof Error ? err.message : "조회에 실패했습니다.")
    })
    return () => { active = false }
  }, [source, extended, attempt])
  return <>
    <header className="flex shrink-0 items-center gap-2 px-4 py-3">
      <strong className="type-section">{label}</strong>
      {range && <span className="type-help">{extended ? range.extended : range.initial}</span>}
      <Button variant="ghost" size="icon-xs" className="ml-auto" aria-label="닫기" onClick={close}><X /></Button>
    </header>
    <div className="min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-4 pb-3 [overflow-wrap:anywhere]">
      <SummaryRows fields={source.heading} className="face-panel rounded-lg bg-background px-3 py-2" />
      {error ? <LoadFailed className="py-4" reload={() => retry(n => n + 1)}>{error}</LoadFailed> :
        !rows ? <Loading className="py-4">{source.loading}</Loading> :
        !rows.length ? <p className="py-3 text-muted-foreground">{source.empty}</p> :
        <div className="divide-y divide-table-line pt-3">{rows.map((block, index) => <Summary key={index} block={block} />)}</div>}
      {result?.partial && <p className="type-help">{source.partial}</p>}
    </div>
    <PopoverFooter className="flex-wrap px-3">
      {range && !extended && rows && !rows.length &&
        <Button size="sm" variant="ghost" onClick={() => extend(true)}>{range.more}</Button>}
      {external && <Button size="sm" variant="ghost" onClick={e => external.run(e.nativeEvent)}>{external.label}<ExternalLink /></Button>}
      <Button size="sm" variant="outline" className="ml-auto" onClick={navigate}>
        {source.navigate.label}<ArrowUpRight />
      </Button>
    </PopoverFooter>
  </>
}

export function RelatedPopover({ source, children }: Props & { children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const Trigger = children ? CellLink : CellIconButton
  const { label } = source
  const navigate = () => {
    try {
      source.navigate.run()
      setOpen(false)
    } catch {
      notify("화면을 열지 못했습니다", "연결할 화면의 권한과 현재 계정을 확인하세요.")
    }
  }
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <Trigger title={label + " 보기 · Ctrl+클릭으로 이동"}
        aria-label={label + " " + source.number}
        className={children ? "inline-block truncate" : undefined}
        onDoubleClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}
        onClick={e => {
          e.stopPropagation()
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault()
            navigate()
          }
        }}>
        {children ?? <Package className="size-4" />}
      </Trigger>
    </PopoverTrigger>
    {open && <PopoverContent align="start" sideOffset={8} collisionPadding={12} aria-label={label}
      className="flex max-h-[min(540px,var(--radix-popover-content-available-height))] w-96 max-w-[calc(100vw-24px)] flex-col p-0 text-left text-table font-normal whitespace-normal"
      onClick={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
      <Lookup source={source} close={() => setOpen(false)} navigate={navigate} />
    </PopoverContent>}
  </Popover>
}
