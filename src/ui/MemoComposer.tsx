import { useEffect, useId, useRef, useState } from "react"
import { Popover as Primitive } from "radix-ui"
import { AtSign } from "lucide-react"
import type { Feed } from "@/bridge/team-memos"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/input"
import { ListButton } from "@/components/ui/list-button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { PopoverContent } from "@/components/ui/popover"

function matches(value: string, query: string) {
  if (value.toLowerCase().startsWith(query.toLowerCase())) return true
  return /^[ㄱ-ㅎ]+$/.test(query) && value.replace(/[가-힣]/g,
    c => "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"[Math.floor((c.charCodeAt(0)-0xac00)/588)]).startsWith(query)
}

export function MemoComposer({feed,text,type,busy,save}:{
  feed:Feed; text:string; type:(next:string)=>void; busy:boolean; save:()=>void
}) {
  const input = useRef<HTMLTextAreaElement>(null)
  const listId = useId()
  const active = useRef<HTMLButtonElement>(null)
  const dismissed = useRef(-1)
  const [cursor, setCursor] = useState(-1)
  const [index, select] = useState(0)
  const query = cursor < 0 ? undefined : text.slice(0,cursor).match(/(?:^|\s)@([가-힣ㄱ-ㅎ\w.-]*)$/u)?.[1]
  const staff = feed.staff.filter(id => id !== feed.me)
  const options = query === undefined ? [] : staff.filter(id =>
    [feed.names[id],feed.logins[id],id].some(v=>v && matches(v,query)))
  const open = !busy && query !== undefined
  const selected = index < options.length ? index : 0
  useEffect(()=>{
    if (open) active.current?.scrollIntoView({block:"nearest"})
  },[selected,open,query,options.length])

  function insert(start:number,end:number,value:string,back=0) {
    const next = text.slice(0,start) + value + text.slice(end)
    if (next.length > 1000) return
    type(next)
    dismissed.current = -1
    const pos = start + value.length - back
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
  return <div className="space-y-2">
    <Primitive.Root open={open}>
      <Primitive.Anchor asChild>
        <Textarea ref={input} aria-label="메모 내용" placeholder="메모 작성 · @아이디로 확인 요청" maxLength={1000}
          aria-autocomplete="list" aria-controls={open ? listId : undefined}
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
            if (e.ctrlKey && e.key === "Enter" && text.trim()) { e.preventDefault(); save(); return }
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
      <PopoverContent side="top" sideOffset={6} avoidCollisions={false} role={options.length ? "listbox" : "group"} id={listId}
        aria-label="직원 추천" className="max-h-[min(12rem,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] overflow-y-auto overscroll-contain p-1"
        onOpenAutoFocus={e=>e.preventDefault()} onCloseAutoFocus={e=>e.preventDefault()}
        onEscapeKeyDown={e=>e.preventDefault()} onMouseDown={e=>e.preventDefault()}>
        {!options.length && <EmptyMessage className="text-label leading-relaxed break-keep">
          {staff.length ? "일치하는 직원이 없습니다." : "멘션할 직원이 없습니다. 다른 직원이 확장 프로그램으로 플레이오토에 접속하면 여기에 표시됩니다."}
        </EmptyMessage>}
        {options.map((id,i)=><ListButton key={id} ref={i===selected ? active : undefined}
          tabIndex={-1} role="option" aria-selected={i===selected} id={listId+"-"+i}
          className="flex w-full aria-selected:bg-muted" onClick={()=>choose(id)}>
          <span className="truncate font-medium">@{feed.names[id]}</span>
          {feed.logins[id] !== feed.names[id] && <span className="truncate text-caption text-muted-foreground">{feed.logins[id]}</span>}
        </ListButton>)}
      </PopoverContent>
    </Primitive.Root>
    <div className="flex items-center gap-2">
      <Button variant="ghost" size="icon-sm" aria-label="직원 멘션" disabled={busy} onClick={()=>{
        const el=input.current
        if (el) {
          const start = el.selectionStart
          const end = el.selectionEnd
          const prefix = start && !/\s/.test(text[start-1]) ? " @" : "@"
          const space = end < text.length && !/\s/.test(text[end])
          insert(start,end,prefix + (space ? " " : ""),space ? 1 : 0)
        }
      }}><AtSign/></Button>
      <span className="flex-1 text-label text-muted-foreground">전 직원 공개</span>
      <Button disabled={busy || !text.trim()} onClick={save}>메모 등록</Button>
    </div>
  </div>
}
