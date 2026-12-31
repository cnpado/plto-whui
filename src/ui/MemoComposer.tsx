import { useEffect, useId, useRef, useState } from "react"
import { Popover as Primitive } from "radix-ui"
import type { ReactNode } from "react"
import { MemoBadge } from "./MemoImportant"
import type { Feed, Message } from "@/bridge/team-memos"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/input"
import { ListButton } from "@/components/ui/list-button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { PopoverContent } from "@/components/ui/popover"
import { FieldError } from "@/components/ui/field-error"

function matches(value: string, query: string) {
  if (value.toLowerCase().startsWith(query.toLowerCase())) return true
  return /^[ㄱ-ㅎ]+$/.test(query) && value.replace(/[가-힣]/g,
    c => "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"[Math.floor((c.charCodeAt(0)-0xac00)/588)]).startsWith(query)
}

// 입력 중에는 글자 폭을 그대로 유지해 줄바꿈과 한글 조합 위치가 어긋나지 않게 한다.
export function mentionText(text:string,feed:Feed,context?:"input"|Message) {
  const parts:ReactNode[]=[]
  const message=context==="input" ? undefined : context
  const shown=new Set<string>()
  function badge(id:string, key:string) {
    const first=message?.to.includes(id) && !shown.has(id)
    shown.add(id)
    const seen=message?.seen.includes(id)
    return <MemoBadge key={key} tag level={seen ? "done" : "mention"} className="max-w-full align-middle">
      <span className="truncate">{feed.names[id] ?? id}</span>
      {first && <span className="sr-only"> · {seen ? "확인 완료" : "확인 대기"}</span>}
    </MemoBadge>
  }
  let start=0
  for (const match of text.matchAll(/(?:^|\s)@([가-힣\w.-]+)/gu)) {
    const tag=match[1].replace(/\.+$/,"")
    const id=feed.staff.find(id=>feed.names[id]===tag || id===tag)
    if (!id) continue
    const at=match.index+match[0].indexOf("@")
    parts.push(text.slice(start,at),context==="input"
      ? <span key={at} className="rounded bg-memo-open-fill text-memo-open-fg mix-blend-multiply">@{tag}</span>
      : badge(id,String(at)))
    start=at+tag.length+1
  }
  // 직원 이름이 바뀌어 원문 태그를 찾을 수 없어도 확인 상태는 남긴다.
  const missing=message?.to.filter(id=>!shown.has(id)) ?? []
  if (!start && !missing.length) return text
  parts.push(text.slice(start))
  for (const id of missing) parts.push(" ",badge(id,"recipient-"+id))
  return parts
}

const invalidMention = (text:string, personal:boolean) => personal && /(?:^|\s)@[가-힣\w.-]+/u.test(text)

export function MemoSubmit({text,busy,save,personal=false,children,submitLabel="메모 등록"}:{
  text:string; busy:boolean; save:()=>void; personal?:boolean; children?:ReactNode; submitLabel?:string
}) {
  return <div className="flex items-center gap-1">
    {children}
    <Button className="ml-auto" loading={busy} disabled={invalidMention(text,personal) || !text.trim()} onClick={save}>{submitLabel}</Button>
  </div>
}

export function MemoComposer({feed,text,type,busy,save,personal=false,below,externalSubmit=false,submitLabel}:{
  personal?:boolean; below?:ReactNode; externalSubmit?:boolean; submitLabel?:string
  feed:Feed; text:string; type:(next:string)=>void; busy:boolean; save:()=>void
}) {
  const input = useRef<HTMLTextAreaElement>(null)
  const mirror = useRef<HTMLDivElement>(null)
  const invalid = invalidMention(text,personal)
  const listId = useId()
  const invalidId = useId()
  const active = useRef<HTMLButtonElement>(null)
  const dismissed = useRef(-1)
  const [cursor, setCursor] = useState(-1)
  const [index, select] = useState(0)
  const query = cursor < 0 ? undefined : text.slice(0,cursor).match(/(?:^|\s)@([가-힣ㄱ-ㅎ\w.-]*)$/u)?.[1]
  const staff = feed.staff.filter(id => id !== feed.me)
  const options = query === undefined ? [] : staff.filter(id =>
    [feed.names[id],feed.logins[id],id].some(v=>v && matches(v,query)))
  const open = !personal && !busy && query !== undefined
  const selected = index < options.length ? index : 0
  useEffect(()=>{
    if (open) active.current?.scrollIntoView({block:"nearest"})
  },[selected,open,query,options.length])

  function insert(start:number,end:number,value:string) {
    const next = text.slice(0,start) + value + text.slice(end)
    if (next.length > 1000) return
    type(next)
    dismissed.current = -1
    const pos = start + value.length
    select(0)
    setCursor(pos)
    requestAnimationFrame(()=>{
      input.current?.focus()
      input.current?.setSelectionRange(pos,pos)
    })
  }
  function choose(id:string) {
    if (query === undefined) return
    const end = cursor + (text.slice(cursor).match(/^[가-힣ㄱ-ㅎ\w.-]*/u)?.[0].length ?? 0)
    insert(cursor-query.length-1,end,"@"+feed.names[id]+(/\s/.test(text[end] ?? "") ? "" : " "))
  }
  return <div className="space-y-3">
    <div className="relative">
    <Primitive.Root open={open}>
      <Primitive.Anchor asChild>
        <Textarea ref={input} aria-label="메모 내용" className={below ? "block h-40 [scrollbar-width:none]" : "block [scrollbar-width:none]"} placeholder={personal ? "나만 볼 메모 작성" : "메모 작성 · @아이디로 확인 요청"}
          onScroll={e=>{if(mirror.current)mirror.current.scrollTop=e.currentTarget.scrollTop}} maxLength={1000}
          aria-invalid={invalid} aria-describedby={invalid ? invalidId : undefined}
          aria-autocomplete={personal ? undefined : "list"} aria-controls={open ? listId : undefined}
          aria-activedescendant={open && options.length ? listId+"-"+selected : undefined}
          disabled={busy} value={text} onChange={e=>{dismissed.current=-1;type(e.target.value);setCursor(e.target.selectionStart);select(0)}}
          onBlur={()=>setCursor(-1)}
          onSelect={e=>{
            const el = e.currentTarget
            if (el.selectionStart === dismissed.current) return
            dismissed.current = -1
            setCursor(el.selectionStart === el.selectionEnd ? el.selectionStart : -1)
          }}
          onKeyDown={e=>{
            if (e.nativeEvent.isComposing || e.keyCode === 229) { e.stopPropagation(); return }
            if (!invalid && e.ctrlKey && e.key === "Enter" && text.trim()) { e.preventDefault(); save(); return }
            if (!open || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return
            if (!options.length && e.key !== "Escape") return
            if (!["ArrowDown","ArrowUp","Enter","Tab","Escape"].includes(e.key)) return
            e.preventDefault()
            e.stopPropagation()
            if (e.key === "Escape") { dismissed.current=e.currentTarget.selectionStart; setCursor(-1) }
            else if (e.key === "Enter" || e.key === "Tab") choose(options[selected])
            else select((selected + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length)
          }}/>
      </Primitive.Anchor>
      <PopoverContent side="top" sideOffset={4} avoidCollisions={false} role={options.length ? "listbox" : "group"} id={listId}
        aria-label="직원 추천" className="max-h-[min(12rem,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] overflow-y-auto overscroll-contain p-1"
        onOpenAutoFocus={e=>e.preventDefault()} onCloseAutoFocus={e=>e.preventDefault()}
        onEscapeKeyDown={e=>e.preventDefault()} onMouseDown={e=>e.preventDefault()}>
        {!options.length && <EmptyMessage className="text-label break-keep">
          {staff.length ? "일치하는 직원이 없습니다." : "멘션할 직원이 없습니다. 다른 직원이 확장 프로그램으로 플토에 접속하면 여기에 표시됩니다."}
        </EmptyMessage>}
        {options.map((id,i)=><ListButton key={id} ref={i===selected ? active : undefined}
          tabIndex={-1} role="option" aria-selected={i===selected} id={listId+"-"+i}
          className="flex w-full aria-selected:bg-muted" onClick={()=>choose(id)}>
          <span className="truncate font-medium">@{feed.names[id]}</span>
          {feed.logins[id] !== feed.names[id] && <span className="truncate text-caption text-muted-foreground">{feed.logins[id]}</span>}
        </ListButton>)}
      </PopoverContent>
    </Primitive.Root>
    {!personal && <div aria-hidden ref={mirror} className="pointer-events-none absolute inset-0 overflow-hidden px-3 py-2 text-body whitespace-pre-wrap text-transparent [overflow-wrap:break-word]">{mentionText(text,feed,"input")}{"\u200b"}</div>}
    </div>
    {below}
    {invalid && <FieldError id={invalidId}>비공개 메모에서 @멘션을 지우세요.</FieldError>}
    {!externalSubmit && <MemoSubmit text={text} personal={personal} busy={busy} save={save} submitLabel={submitLabel}/>}
  </div>
}
