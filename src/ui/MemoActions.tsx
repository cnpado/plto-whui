import { useState, type ReactNode } from "react"
import { Textarea } from "@/components/ui/input"
import { Pencil, Trash2 } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { confirmFocus } from "./confirm-focus"

export function MemoActions({allow, onEdit, onDelete}:{
  allow:{edit:boolean;delete:boolean}
  onEdit:()=>void
  onDelete:()=>void
}) {
  if (!allow.edit && !allow.delete) return null
  return <div className="flex shrink-0 items-center text-muted-foreground">
    {allow.edit && <Button variant="ghost" size="icon-xs" title="메모 수정" aria-label="메모 수정" onClick={onEdit}><Pencil/></Button>}
    {allow.delete && <Button variant="ghost" size="icon-xs" title="메모 삭제" aria-label="메모 삭제" className="hover:text-destructive" onClick={onDelete}><Trash2/></Button>}
  </div>
}

type Change = {type:"edit"; text:string} | {type:"delete"}

export function EditableMessage({heading,body,display,allow,busy,save,blocked,confirm}:{
  heading:ReactNode; body:string; display?:ReactNode; allow?:{edit:boolean;delete:boolean}; busy:boolean
  save:(change:Change)=>Promise<boolean>; blocked?:string; confirm?:string
}) {
  // 편집 도중 목록이 갱신돼도 시작 시점의 버전으로 저장한다.
  const [action,set] = useState<{mode:"edit"|"delete"; draft:string; submit:typeof save}>()
  const start = (mode:"edit"|"delete") => set({mode,draft:body,submit:save})
  async function submit() {
    if (!action || busy || blocked) return
    const saved = await action.submit(action.mode==="edit" ? {type:"edit",text:action.draft} : {type:"delete"})
    if (saved) set(undefined)
  }
  return <div className="space-y-2" onKeyDown={e=>{
    if (!action || busy) return
    if (e.key === "Escape") { e.stopPropagation(); set(undefined) }
  }}>
    <div className="flex items-center gap-1">
      {heading}
      {allow && !action && !busy && <MemoActions allow={allow} onEdit={()=>start("edit")} onDelete={()=>start("delete")}/>}
    </div>
    {action?.mode === "edit" && !blocked ? <Textarea autoFocus aria-label="메모 수정 내용" value={action.draft}
      disabled={busy} onChange={e=>set({...action,draft:e.target.value})}
      onKeyDown={e=>{
        if (e.ctrlKey && e.key === "Enter" && action.draft.trim() && !e.nativeEvent.isComposing) {
          e.preventDefault(); e.stopPropagation()
          void submit()
        }
      }}/> : <p className="whitespace-pre-wrap break-keep [overflow-wrap:anywhere]">{display ?? body}</p>}
    {action && <>
      {blocked ? <p role="status">{blocked}</p> : action.mode === "delete" && <p>{confirm ?? "이 메모를 삭제할까요?"}</p>}
      <div className="flex justify-end gap-1">
        <Button size="xs" variant="outline" disabled={busy} onClick={()=>set(undefined)}>{blocked ? "닫기" : "취소"}</Button>
        {!blocked && <Button {...(action.mode==="delete" && confirmFocus)} size="xs" disabled={busy || (action.mode==="edit" && !action.draft.trim())}
          onClick={()=>void submit()}>{action.mode==="edit" ? "저장" : "삭제"}</Button>}
      </div>
    </>}
  </div>
}
