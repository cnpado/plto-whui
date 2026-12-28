import { useEffect, useMemo, useRef, useState } from "react"
import { Plus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { confirmFocus } from "./confirm-focus"
import { SimpleSelect } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { PortalContainerContext } from "@/lib/portal"
import { Input, Textarea } from "@/components/ui/input"
import { fields, operators, conditionsOf, valueOf, type Condition, type Field, classify, splitValues, type DispatchRow, type Template } from "@/lib/dispatch"
import { knownCorps } from "@/lib/corp"

type Entry = Omit<Condition,"values"> & { key:string; text:string }
function entry(field: Field, op: Condition["op"] = "include", text = ""): Entry {
  return { field, op, text, key:crypto.randomUUID() }
}
const fieldOptions = Object.entries(fields).map(([value,label]) => ({value,label}))
const opOptions = Object.entries(operators).map(([value,label]) => ({value,label}))
const noInput = (op: Condition["op"]) => op === "empty" || op === "present"

/** template이 없으면 새 탭, removing이면 삭제 확인부터 연다. */
export type Edit = { template?: Template; removing?: boolean }

export function DispatchEditor({ edit, templates, rows, save, close }: {
  edit: Edit; templates: Template[]; rows: DispatchRow[]
  save: (templates: Template[], tab: string) => void; close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  const t = edit.template
  const [id] = useState(() => t?.id ?? crypto.randomUUID())
  const [name, setName] = useState(t?.name ?? "")
  const [portal, setPortal] = useState<HTMLDivElement | null>(null)
  const [rest, setRest] = useState(t?.mode === "rest")
  const [entries,setEntries] = useState<Entry[]>(() => t ? conditionsOf(t).map(c =>
    entry(c.field,c.op,c.values.join(", "))) : [entry("corp","equal"), entry("product")])
  const options = useMemo(() => {
    const map = new Map<Field,string[]>()
    for (const field of ["corp","shop_name","ord_status","depot_name","carr_name","ship_ser_name"] as Field[]) {
      const values = new Set(field === "corp" ? knownCorps() : [])
      for (const row of rows) {
        const v = valueOf(row,field)
        if (v) values.add(v)
      }
      map.set(field,[...values].sort((a,b) => a.localeCompare(b,"ko")))
    }
    return map
  },[rows])
  function patch(key:string, change:Partial<Entry>) {
    setEntries(prev => prev.map(e => e.key === key ? {...e,...change} : e))
  }
  const removing = !!edit.removing
  const label = "출고 탭 " + (removing ? "삭제" : t ? "수정" : "추가")
  const conditions = entries.map(({field,op,text}) => ({field,op,values:noInput(op) ? [] : splitValues(text)}))
  const draft: Template = { id, name:name.trim(), corps:[], phrases:[], mode:rest ? "rest" : "include", conditions }
  const duplicate = templates.some(s => s.id !== id && s.name === draft.name)
  const invalid = (!rest && !entries.length) ||
    conditions.some(c => !noInput(c.op) && !c.values.length)
  const next = t ? templates.map(v => v.id === id ? draft : v) : [...templates, draft]
  const preview = !invalid ? classify(rows, next).items.filter(i => i.matches.some(m => m.id === id)) : []
  const overlap = preview.filter(i => i.matches.length > 1).length
  function submit() {
    if (!removing && (!draft.name || duplicate || invalid)) return
    if (removing) save(templates.filter(v => v.id !== id), "")
    else save(next, id)
  }
  return <dialog ref={dialog} aria-label={label} onCancel={close}
    className="fixed inset-0 m-auto max-h-[90vh] w-[640px] max-w-[94vw] overflow-auto rounded-lg bg-background p-0 text-body text-foreground shadow-elev-3 backdrop:bg-overlay">
    <div ref={setPortal}/>
    <PortalContainerContext.Provider value={portal}>
    <form className="space-y-5 p-5" onSubmit={e => { e.preventDefault(); submit() }}>
      <div className="flex items-center justify-between">
        <h2 className="text-title font-semibold">{label}</h2>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="닫기" onClick={close}><X/></Button>
      </div>
      {removing ? <p>‘{t?.name}’ 탭을 삭제할까요? 저장한 조건만 지워지고 주문은 바뀌지 않습니다.</p> : <>
        <label className="block space-y-2"><span>탭 이름</span>
          <Input required maxLength={48} value={name} onChange={e => setName(e.target.value)}
            placeholder="예) CJ KH"/>
        </label>
        {duplicate && <p role="alert" className="text-danger-fg">이미 사용 중인 이름입니다.</p>}
        <div className="space-y-3">
          <p className="text-table text-muted-foreground">추가한 조건을 모두 충족하는 주문을 표시합니다.</p>
          {entries.map(({field,op,key,text},i) => {
            const selected = splitValues(text)
            const values = options.get(field) ?? []
            return <div className="face-panel space-y-2 rounded-lg bg-background p-3" key={key}>
              <div className="flex flex-wrap items-center gap-2">
                <SimpleSelect aria-label={`조건 ${i+1} 항목`} options={fieldOptions} value={field} className="w-40"
                  onChange={v => patch(key,{field:v as Field,text:"",op:options.has(v as Field) ? "equal" : "include"})}/>
                <SimpleSelect aria-label={`조건 ${i+1} 방식`} options={opOptions} value={op} className="w-36"
                  onChange={v => patch(key,{op:v as Condition["op"]})}/>
                <Button type="button" size="icon-sm" className="ml-auto" variant="ghost" aria-label={fields[field]+" 조건 삭제"}
                  onClick={() => setEntries(prev => prev.filter(e => e.key !== key))}><X/></Button>
              </div>
              {!noInput(op) && <>
                <Textarea aria-label={fields[field]+" 검색값"} className="min-h-10 resize-y" rows={1} value={text}
                  placeholder={field === "product" ? "로지텍, 펄사, 드리미, 코스퍼" : "쉼표 또는 줄바꿈으로 여러 값 입력"}
                  onChange={e => patch(key,{text:e.target.value})}/>
                {!!values.length && <div className="flex max-h-16 flex-wrap gap-1 overflow-auto">
                  {values.map(v => <Button type="button" key={v} size="xs" variant={selected.includes(v) ? "default" : "outline"}
                    aria-pressed={selected.includes(v)} onClick={() => patch(key,{text:(selected.includes(v) ? selected.filter(s => s!==v) : [...selected,v]).join(", ")})}>{v}</Button>)}
                </div>}
              </>}
            </div>
          })}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setEntries(prev => [...prev,entry("product","exclude")])}><Plus/>조건 추가</Button>
            <label className="inline-flex items-center gap-2 text-table"><Checkbox checked={rest} onCheckedChange={v => setRest(v === true)}/>다른 탭에 없는 나머지만</label>
          </div>
          <p className="text-caption text-muted-foreground">한 조건에 여러 값을 입력하면 하나라도 일치하는 주문을 찾습니다. 제외 조건은 입력한 값이 하나도 없는 주문을 찾으며 빈 칸은 건너뜁니다.</p>
          {!invalid && <div className="rounded-lg bg-panel p-3 text-table tabular-nums" role="status">조회한 주문 중 {preview.length}건 일치
            {!!overlap && <span className="ml-3 text-warning-fg">다른 탭과 {overlap}건 중복 · 저장 가능</span>}
            {!!overlap && <div className="mt-1 text-muted-foreground">겹치는 탭 · {[...new Set(preview.flatMap(i => i.matches.filter(m => m.id !== id).map(m => m.name)))].join(", ")}</div>}
          </div>}
        </div>
      </>}
      <div className="flex items-center gap-2">
        <div className="flex-1"/>
        <Button type="button" variant="outline" onClick={close}>취소</Button>
        <Button {...(removing && confirmFocus)} type="submit" variant={removing ? "destructive" : "default"} disabled={!removing && (!draft.name || duplicate || invalid)}>{removing ? "삭제하기" : "저장"}</Button>
      </div>
    </form>
    </PortalContainerContext.Provider>
  </dialog>
}
