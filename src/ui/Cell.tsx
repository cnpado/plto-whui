import { Fragment, useEffect, useEffectEvent, useState, type ReactNode } from "react"
import { ExternalLink } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { CellLink } from "@/components/ui/cell-button"
import type { CellValue, CellHint } from "@/lib/cell"
import { cn } from "@/lib/utils"
import { CorpChip } from "./CorpChip"
import { FallbackPhone } from "./FallbackPhone"
import { Hint } from "./Hint"
import { PhoneLink } from "./ContactActions"
import { StatusBadge } from "./StatusBadge"
import { toneBadge, toneDot, toneText, type ToneKey } from "./tone"

const toneButton: Record<ToneKey, string> = {
  success: "border-success-line bg-success-bg text-success-fg hover:bg-success-bg-hover",
  danger: "border-danger-line bg-danger-bg text-danger-fg hover:bg-danger-bg-hover",
  warning: "border-warning-line bg-warning-bg text-warning-fg hover:bg-warning-bg-hover",
  info: "",
  violet: "border-violet-line bg-violet-bg text-violet-fg hover:bg-violet-bg-hover",
  muted: "",
}

export function highlight(text: string, match?: RegExp) {
  if (!match || !match.test(text)) return text
  return text.split(match).map((part, i) => i % 2 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

// 힌트를 열어 둔 동안만 읽는다. 다른 칸이 갱신돼도 같은 항목을 다시 요청하지 않는다.
function ContentHint({ item }: { item: CellHint }) {
  const [parts, setParts] = useState<Awaited<ReturnType<CellHint["load"]>> | null>()
  const load = useEffectEvent(() => item.load())
  useEffect(() => {
    let active = true
    load().then(data => { if (active) setParts(data) }).catch(() => { if (active) setParts(null) })
    return () => { active = false }
  }, [item.key])
  return <div className="space-y-1 p-1">
    <div className="type-help">{item.title}</div>
    <strong className="block break-all">{item.text}</strong>
    {parts ? <div className="flex gap-3">
      {parts.map(({ label, present }) => <span key={label} className="inline-flex items-center gap-1">
        <span className={cn("size-2 rounded-full", present ? toneDot.success : "bg-border")}/>
        {label} {present ? "있음" : "없음"}
      </span>)}
    </div> : <span className="type-help">{parts === null ? "구성 확인 불가" : "구성 확인 중…"}</span>}
  </div>
}

const only = (run: (event: Event) => void) => (e: React.MouseEvent) => {
  e.stopPropagation()
  run(e.nativeEvent)
}

function render(v: CellValue, match?: RegExp): ReactNode {
  if (v === null || typeof v === "string") return v === null ? null : highlight(v, match)
  if (Array.isArray(v)) return v.map((value, i) => <Fragment key={i}>{render(value, match)}</Fragment>)
  const children = "children" in v ? render(v.children, match) : null
  let body: ReactNode
  switch (v.kind) {
    case "plain": return v.text
    case "medium": return <span className="font-medium">{v.text}</span>
    case "time": return <time title={v.title}>{v.text}</time>
    case "subtle": return <span className="text-subtle-foreground">{v.text}</span>
    case "note": return <span className="type-help">{v.text}</span>
    case "phone": {
      const Phone = v.fallback ? FallbackPhone : PhoneLink
      return <Phone value={v.text}>{highlight(v.text, match)}</Phone>
    }
    case "chip": return <CorpChip corp={v.text} className="mr-2" />
    case "logo":
      body = <img src={v.src} alt="" className="mr-1 inline-block h-4 w-auto max-w-10 object-contain align-[-3px]" />
      break
    case "open":
      body = <Button variant="ghost" size="icon-inline" className="text-muted-foreground" disabled={v.disabled}
      onClick={only(v.run)} title={v.title ?? "열기"}><ExternalLink /></Button>
      break
    case "link":
      body = <CellLink disabled={v.disabled} onClick={only(v.run)}>{children}</CellLink>
      break
    case "button":
      body = <Button variant="outline" size="xs" className={cn(v.tone && toneButton[v.tone])}
      disabled={v.disabled} onClick={only(v.run)}>{children}</Button>
      break
    case "dot": {
      const dot = <span className={cn("inline-block size-2 rounded-full", v.compact && "align-middle", toneDot[v.tone ?? "muted"])} />
      if (!v.compact) return v.title ? <Hint label={v.title}>{dot}</Hint> :
        <span className="inline-grid size-5 place-items-center align-middle">{dot}</span>
      body = dot
      break
    }
    case "status":
      body = <StatusBadge tone={v.tone}>{children}</StatusBadge>
      break
    case "wrap":
      body = v.tone ? <span className={toneText[v.tone]}>{children}</span> : children
      break
    case "details": return <span className="flex items-center gap-related">
      {v.items.map(item => <span key={item.key} className="flex min-w-0 flex-1 items-center gap-1">
        <Hint label={<ContentHint item={item} />} className={cn("w-auto px-1 text-caption font-medium", toneBadge[item.tone])}>
          {item.label}
        </Hint>
        {item.open ? <CellLink title={item.text} className="min-w-0 shrink truncate" onClick={only(item.open)}>
          {highlight(item.text, match)}
        </CellLink> : <span className="truncate" title={item.text}>{highlight(item.text, match)}</span>}
      </span>)}
    </span>
  }
  return v.title ? <span title={v.title}>{body}</span> : body
}

export function CellContent({ value, match }: { value: CellValue; match?: RegExp }) {
  return <>{render(value, match)}</>
}
