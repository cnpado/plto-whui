/*
 * 출고 탭 추가·수정·삭제 창. 조건마다 한 줄(항목 · 방식 · 값)이고, 아래에서 이 탭에 들어갈 주문을 바로 확인한다.
 * 값은 조회한 주문에 있는 것을 눌러 고르거나 직접 적는다. 저장할 수 없으면 이유를 그 자리에 보인다.
 */
import { useMemo, useRef, useState, type KeyboardEvent } from "react"
import { Plus, X } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { FilterChip } from "@/components/ui/filter-chip"
import { Input, fieldClass } from "@/components/ui/input"
import { SimpleSelect } from "@/components/ui/select"
import { fields, operators, conditionsOf, valueOf, type Condition, type Field, classify, splitValues, type DispatchRow, type Template } from "@/lib/dispatch"
import { knownCorps } from "@/lib/corp"
import { cn } from "@/lib/utils"
import { confirmFocus } from "./confirm-focus"
import { DialogFrame } from "./DialogFrame"
import { LeaveDialog } from "./LeaveDialog"
import { OrderStatus } from "./StatusBadge"

type Entry = Condition & { key:string }
const entry = (c: Condition): Entry => ({ ...c, key:crypto.randomUUID() })
const fieldOptions = Object.entries(fields).map(([value,label]) => ({value,label}))
const opOptions = Object.entries(operators).map(([value,label]) => ({value,label}))
const noInput = (op: Condition["op"]) => op === "empty" || op === "present"
/** 값의 종류가 적어 목록에서 고르는 항목 */
const listed: Field[] = ["corp","shop_name","ord_status","depot_name","carr_name","ship_ser_name"]
/** 조건 추가를 누르면 아직 쓰지 않은 것부터 제안한다. */
const suggested: Field[] = ["corp","product","shop_opt_name","shop_name","depot_name"]
const blank = (field: Field): Condition => ({ field, op:listed.includes(field) ? "equal" : "include", values:[] })
const SHOWN = 50

/** template이 없으면 새 탭, removing이면 삭제 확인을 연다. */
export type Edit = { template?: Template; removing?: boolean }
type Props = {
  edit: Edit; templates: Template[]; rows: DispatchRow[]
  /** 주문을 불러오는 중이거나 불러오지 못했다. */
  pending?: boolean
  save: (templates: Template[], tab: string) => void; close: () => void
}

export function DispatchEditor(props: Props) {
  return props.edit.removing && props.edit.template ? <RemoveTab {...props} tab={props.edit.template}/> : <EditTab {...props}/>
}

function RemoveTab({ tab, templates, save, close }: Props & { tab: Template }) {
  return <DialogFrame label="출고 탭 삭제" onClose={close} className="w-[480px] p-6 text-body">
    <h2 className="text-title font-semibold">‘{tab.name}’ 탭을 삭제할까요?</h2>
    <p className="mt-2 text-muted-foreground">저장한 조건만 지워지고 주문은 바뀌지 않습니다.</p>
    <div className="mt-5 flex justify-end gap-2">
      <Button variant="outline" onClick={close}>취소</Button>
      <Button {...confirmFocus} variant="destructive" onClick={() => save(templates.filter(t => t.id !== tab.id), "")}>삭제</Button>
    </div>
  </DialogFrame>
}

function EditTab({ edit, templates, rows, pending, save, close }: Props) {
  const t = edit.template
  const form = useRef<HTMLFormElement>(null)
  const [id] = useState(() => t?.id ?? crypto.randomUUID())
  const [name, setName] = useState(t?.name ?? "")
  const [rest, setRest] = useState(t?.mode === "rest")
  const [bundle, setBundle] = useState(t?.bundle !== false)
  const [entries, setEntries] = useState<Entry[]>(() => (t ? conditionsOf(t) : [blank("corp")]).map(entry))
  const [tried, setTried] = useState(false)
  const [leaving, setLeaving] = useState(false)

  const known = useMemo(() => {
    const map = new Map<Field,string[]>()
    for (const field of listed) {
      const values = new Set(field === "corp" ? knownCorps() : [])
      for (const row of rows) {
        const v = valueOf(row,field)
        if (v) values.add(v)
      }
      map.set(field,[...values].sort((a,b) => a.localeCompare(b,"ko")))
    }
    return map
  },[rows])
  function patch(key: string, change: Partial<Condition>) {
    setEntries(prev => prev.map(e => e.key === key ? {...e,...change} : e))
  }
  function add() {
    const next = entry(blank(suggested.find(f => !entries.some(e => e.field === f)) ?? "product"))
    setEntries(prev => [...prev,next])
    // 바로 값을 적을 수 있게 새 칸으로 옮긴다.
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>(`[data-condition="${next.key}"] input`)?.focus())
  }

  const conditions = entries.map(({field,op,values}) => ({field,op,values:noInput(op) ? [] : values}))
  const draft: Template = { id, name:name.trim(), corps:[], phrases:[], mode:rest ? "rest" : "include", conditions, bundle }
  const state = JSON.stringify([draft.name,rest,bundle,conditions])
  const [initial] = useState(state)
  const nameError = !draft.name ? "탭 이름을 입력하세요." : templates.some(s => s.id !== id && s.name === draft.name) ? "이미 사용 중인 이름입니다." : ""
  const missing = (c: Condition) => !noInput(c.op) && !c.values.length
  const incomplete = (!rest && !conditions.length) || conditions.some(missing)
  const next = t ? templates.map(v => v.id === id ? draft : v) : [...templates, draft]
  const matched = incomplete ? [] : classify(rows, next).items.filter(i => i.matches.some(m => m.id === id))
  const overlap = matched.filter(i => i.matches.length > 1).length

  const leave = () => state === initial ? close() : setLeaving(true)
  function submit() {
    if (!nameError && !incomplete) return save(next, id)
    setTried(true)
    // 고칠 칸으로 바로 옮긴다.
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus())
  }

  return <DialogFrame label={t ? "출고 탭 수정" : "출고 탭 추가"} onClose={leave} className="w-[840px]">
    <form ref={form} noValidate className="flex max-h-[calc(100vh-64px)] flex-col" onSubmit={e => { e.preventDefault(); submit() }}>
      <header className="flex shrink-0 items-center justify-between py-3 pr-3 pl-5">
        <h2 className="text-title font-semibold">{t ? "출고 탭 수정" : "출고 탭 추가"}</h2>
        <Button type="button" variant="ghost" size="icon" aria-label="닫기" onClick={leave}><X/></Button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pt-1 pb-5">
        <label className="flex flex-col gap-1">
          <span className="text-label text-muted-foreground">탭 이름</span>
          <Input autoFocus maxLength={48} value={name} placeholder="예: CJ KH" onChange={e => setName(e.target.value)}
            aria-invalid={!!nameError && (tried || !!draft.name)}/>
          {nameError && (tried || !!draft.name) && <span role="alert" className="text-label text-danger-fg">{nameError}</span>}
        </label>

        <section aria-label="조건" className="flex flex-col gap-2">
          {/* 안내를 줄마다 넣으면 값을 고를 때 아래 칸이 밀리므로 제목 옆에 늘 둔다. */}
          <div className="flex flex-wrap items-baseline gap-x-2">
            <h3 className="text-body font-semibold">조건</h3>
            <span className="text-label text-muted-foreground">모든 조건에 맞는 주문을 모읍니다. 한 조건에 값이 여러 개면 하나만 맞아도 포함하거나 제외합니다.</span>
          </div>
          {entries.map((e,i) => {
            const wrong = tried && missing(e)
            return <div key={e.key} data-condition={e.key} role="group" aria-label={`조건 ${i+1}`} className="flex flex-wrap items-start gap-2">
              <SimpleSelect aria-label={`조건 ${i+1} 항목`} options={fieldOptions} value={e.field} className="w-36"
                onChange={v => patch(e.key,blank(v as Field))}/>
              <SimpleSelect aria-label={`조건 ${i+1} 방식`} options={opOptions} value={e.op} className="w-24"
                onChange={v => patch(e.key,{op:v as Condition["op"]})}/>
              <div className="min-w-60 flex-1">
                {!noInput(e.op) && <ValueField label={`조건 ${i+1} ${fields[e.field]} 값`} values={e.values} known={known.get(e.field) ?? []}
                  invalid={wrong} onChange={values => patch(e.key,{values})}
                  placeholder={e.field === "product" ? "예: 로지텍, 펄사" : "값 입력"}/>}
                {wrong && <p role="alert" className="mt-1 text-label text-danger-fg">값을 고르거나 입력하세요.</p>}
              </div>
              <Button type="button" variant="ghost" size="icon" className="text-muted-foreground" aria-label={`조건 ${i+1} 삭제`} title="조건 삭제"
                onClick={() => setEntries(prev => prev.filter(v => v.key !== e.key))}><X/></Button>
            </div>
          })}
          {tried && !rest && !entries.length && <p role="alert" className="text-label text-danger-fg">조건을 하나 이상 추가하세요.</p>}
          <div><Button type="button" variant="outline" size="sm" onClick={add}><Plus/>조건 추가</Button></div>
          <Option checked={bundle} onChange={setBundle} label="조건이 포함된 합포장 주문도 포함"
            hint="같은 묶음에서 하나라도 조건에 맞으면 나머지 주문도 이 탭에 넣습니다."/>
          <Option checked={rest} onChange={setRest} label="다른 탭에 없는 주문만"
            hint="위 조건에 맞아도 다른 탭에 들어간 주문은 뺍니다."/>
        </section>

        <section aria-label="이 탭에 들어갈 주문" className="flex flex-col gap-2">
          <div role="status" className="flex flex-wrap items-baseline gap-2">
            <h3 className="text-body font-semibold">이 탭에 들어갈 주문{!pending && !incomplete && <span className="tabular-nums"> {matched.length.toLocaleString()}건</span>}</h3>
            {!pending && !incomplete && <span className="text-label text-muted-foreground tabular-nums">조회한 {rows.length.toLocaleString()}건 중</span>}
            {!!overlap && <span className="text-label text-warning-fg tabular-nums">다른 탭과 {overlap.toLocaleString()}건 겹침</span>}
          </div>
          {/* 조건을 고치는 동안 창 높이가 흔들리지 않게 높이를 고정한다. */}
          <div className="h-44 overflow-y-auto face-panel rounded-lg bg-background p-2 text-table">
            {pending || incomplete || !matched.length ? <p className="flex h-full items-center justify-center text-muted-foreground">
              {pending ? "주문을 불러온 뒤 확인할 수 있습니다." : incomplete ? "조건을 채우면 해당하는 주문이 보입니다." : "조건에 맞는 주문이 없습니다."}
            </p> : <ul>
              {matched.slice(0,SHOWN).map(({row,matches,joined}) => {
                const others = matches.filter(m => m.id !== id).map(m => m.name).join(", ")
                return <li key={row.id} className="flex h-8 items-center gap-3 px-2">
                  <span className="w-24 shrink-0"><OrderStatus status={String(row.entity?.ord_status ?? "")}/></span>
                  <span className="w-20 shrink-0 truncate text-muted-foreground" title={row.corp}>{row.corp || "—"}</span>
                  <span className="min-w-0 flex-1 truncate" title={row.product}>{row.product}</span>
                  {joined.has(id) && <span className="shrink-0 text-label text-muted-foreground">합포장으로 포함</span>}
                  {others && <span className="max-w-40 shrink-0 truncate text-warning-fg" title={others}>{others}에도 있음</span>}
                </li>
              })}
              {matched.length > SHOWN && <li className="px-2 py-1 text-label text-muted-foreground">외 {(matched.length - SHOWN).toLocaleString()}건</li>}
            </ul>}
          </div>
        </section>
      </div>
      <footer className="flex shrink-0 items-center justify-end gap-2 px-5 pt-2 pb-5">
        <Button type="button" variant="outline" onClick={leave}>취소</Button>
        <Button type="submit">{t ? "저장" : "추가"}</Button>
      </footer>
    </form>
    {leaving && <LeaveDialog onStay={() => setLeaving(false)} onLeave={close}/>}
  </DialogFrame>
}

function Option({ checked, onChange, label, hint }: { checked: boolean; onChange: (on: boolean) => void; label: string; hint: string }) {
  return <label className="mt-1 flex items-start gap-2">
    <Checkbox className="mt-1" checked={checked} onCheckedChange={v => onChange(v === true)}/>
    <span className="flex flex-col">
      <span className="text-body">{label}</span>
      <span className="text-label text-muted-foreground">{hint}</span>
    </span>
  </label>
}

/** 값 칸: 조회한 주문에 있는 값은 눌러서 켜고 끄고, 없는 값은 적어서 넣는다. 쉼표·줄바꿈으로 여러 개를 붙여넣을 수 있다. */
function ValueField({ label, values, known, placeholder, invalid, onChange }: {
  label: string; values: string[]; known: string[]; placeholder: string; invalid: boolean
  onChange: (values: string[]) => void
}) {
  const [text, setText] = useState("")
  const input = useRef<HTMLInputElement>(null)
  const custom = values.filter(v => !known.includes(v))
  const without = (v: string) => values.filter(s => s !== v)
  function commit(value: string) {
    const added = splitValues(value)
    if (added.length) onChange([...new Set([...values,...added])])
    setText("")
  }
  function keyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return
    if (e.key === "Enter") { e.preventDefault(); commit(text) }
    if (e.key === "Backspace" && !text && custom.length) onChange(without(custom.at(-1)!))
  }
  return <div role="group" aria-label={label} className={cn(fieldClass,
    "flex max-h-28 min-h-8 cursor-text flex-wrap items-center gap-1 overflow-y-auto p-1 focus-within:outline-1 focus-within:-outline-offset-1 focus-within:outline-solid focus-within:outline-ring focus-within:ring-3 focus-within:ring-ring-soft",
    invalid && "bg-danger-bg outline-1 -outline-offset-1 outline-solid outline-destructive")}
    onClick={e => { if (e.target === e.currentTarget) input.current?.focus() }}>
    {known.map(v => <FilterChip key={v} className="h-6 bg-background px-2" pressed={values.includes(v)}
      onPressedChange={on => onChange(on ? [...values,v] : without(v))}>{v}</FilterChip>)}
    {custom.map(v => <span key={v} className="inline-flex h-6 max-w-full items-center rounded-full bg-primary pl-2 text-table font-medium text-primary-foreground">
      <span className="truncate" title={v}>{v}</span>
      <Button type="button" variant="ghost" size="icon-sm" className="size-6 rounded-full text-primary-foreground hover:bg-primary-hover hover:text-primary-foreground"
        aria-label={v + " 빼기"} onClick={() => { onChange(without(v)); input.current?.focus() }}><X className="size-3"/></Button>
    </span>)}
    <input ref={input} aria-label={label + " 입력"} aria-invalid={invalid} value={text}
      placeholder={known.length ? "직접 입력" : values.length ? "값 추가" : placeholder}
      className="h-6 min-w-20 flex-1 bg-transparent px-2 text-body outline-none placeholder:text-subtle-foreground"
      onKeyDown={keyDown} onBlur={() => commit(text)}
      onChange={e => { const v = e.target.value; if (v.includes(",")) commit(v); else setText(v) }}
      onPaste={e => {
        const pasted = e.clipboardData.getData("text")
        if (!/[,\n]/.test(pasted)) return
        e.preventDefault()
        commit(text + pasted)
      }}/>
  </div>
}
