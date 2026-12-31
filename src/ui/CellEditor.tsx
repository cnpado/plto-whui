/*
 * 칸 편집 창. 칸(또는 패널의 줄) 바로 아래에 뜨는 작은 창이다. 표에서는 여러 값을 함께 고치는 칸(우편번호·주소·상세주소)만 쓴다.
 * 우편번호는 주소 검색에서 고른 값으로만 바뀐다. 검색하는 동안에는 창이 겹치지 않게 이 창을 숨긴다.
 * 입력칸에서 Enter로 표에 적용한다. Esc·취소는 변경한 내용만 확인하고, 바깥 클릭으로 적용하거나 버리지 않는다.
 */
import { useEffect, useId, useRef, useState } from "react"

import { Search } from "@/components/icons"

import { Button } from "@/components/ui/button"
import { useSheetEditor } from "./sheet-save"
import { Input } from "@/components/ui/input"
import type { AddressRow, AddressSource, EditRequest } from "@/lib/editor"
import { AddressSearch } from "./AddressSearch"
import { DialogFrame } from "./DialogFrame"
import { LeaveDialog } from "./LeaveDialog"
import { cn } from "@/lib/utils"
import { FieldError } from "@/components/ui/field-error"

export function CellEditor({
  req,
  searchAddress,
  onApply,
  onCancel,
}: {
  req: EditRequest
  /** 주소 조회. 검색 창은 여기서 직접 띄운다. */
  searchAddress: AddressSource["search"]
  onApply: (values: Record<string, string>) => void
  onCancel: () => void
}) {
  const [values, setValues] = useState(req.values)
  const boxRef = useRef<HTMLDivElement>(null)
  const firstRef = useRef<HTMLInputElement>(null)
  const detailRef = useRef<HTMLInputElement>(null)
  const searchRef = useRef<HTMLButtonElement>(null)
  const [search, setSearch] = useState<"idle" | "open" | "picked" | "closed">("idle")
  const [leaving, setLeaving] = useState(false)
  const id = useId()

  useEffect(() => {
    firstRef.current?.focus()
    firstRef.current?.select()
  }, [])

  // 주소를 골랐으면 이어서 적을 상세주소로, 아니면 누르던 버튼으로 돌아간다.
  useEffect(() => {
    if (search === "picked") detailRef.current?.focus()
    else if (search === "closed") searchRef.current?.focus()
  }, [search])

  const pickAddress = (row: AddressRow) => {
    setValues((o) => ({ ...o, ...req.pick(row) }))
    setSearch("picked")
  }

  const errors = Object.fromEntries(req.fields.map(f => [f.id, f.validate(values[f.id] ?? "")]))
  const valid = req.fields.every(f => !errors[f.id])
  const dirty = req.fields.some(f => values[f.id] !== req.values[f.id])

  const apply = () => {
    if (!valid || leaving || search === "open") return
    if (dirty) onApply(values)
    else onCancel()
  }
  const cancel = () => dirty ? setLeaving(true) : onCancel()
  useSheetEditor(boxRef, () => {
    if (!valid || leaving || search === "open") return false
    apply()
    return true
  })

  return (
    <>
      <DialogFrame label="값 고치기" anchor={req.rect} onClose={search === "open" || leaving ? undefined : cancel}
        outside={!dirty} className={cn("face-card", search === "open" && "invisible")}>
        <div ref={boxRef} className="max-h-[calc(100dvh-16px)] overflow-x-hidden overflow-y-auto overscroll-contain p-3" onKeyDown={e => {
          if (e.nativeEvent.isComposing || e.keyCode === 229) {
            if (e.key === "Escape") e.preventDefault()
            return
          }
          // 버튼의 Enter는 해당 버튼만 누른다. 취소와 주소 검색이 적용으로 바뀌면 안 된다.
          if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
            e.preventDefault()
            apply()
          }
        }}>
          <div className="flex flex-col gap-3">
            {req.scope && <p id={id + "-scope"} className="text-table text-muted-foreground">
              {req.scope}
            </p>}
            {req.fields.map(f => {
              const k = f.id
              const v = values[k] ?? ""
              const changed = v !== req.originals[k]
              if (f.lookup)
                return (
                  <div key={k} className="flex flex-col gap-1">
                    <span className="type-help">{f.label}</span>
                    <div className="flex items-center gap-2">
                      <Input value={v} readOnly tabIndex={-1} aria-label={f.label} data-edited={changed} className="w-24" />
                      <Button
                        ref={searchRef}
                        variant="outline"
                        onClick={() => setSearch("open")}
                      >
                        <Search /> {f.lookup}
                      </Button>
                    </div>
                  </div>
                )
              return (
                <label key={k} className="flex flex-col gap-1">
                  <span className="flex items-center gap-1 type-help">
                    {f.label}
                    {f.required && <span role="img" aria-label="필수" className="size-1 rounded-full bg-danger" />}
                  </span>
                  <Input
                    ref={f.focusAfterPick ? detailRef : f === req.fields.find(field => !field.lookup) ? firstRef : undefined}
                    aria-label={f.label}
                    aria-required={f.required}
                    aria-describedby={[req.scope && id + "-scope", errors[k] && id + "-" + k].filter(Boolean).join(" ") || undefined}
                    value={v}
                    onChange={(e) => setValues((o) => ({ ...o, [k]: e.target.value }))}
                    aria-invalid={!!errors[k]}
                    data-edited={changed}
                    spellCheck={false}
                  />
                  {errors[k] && <FieldError id={id + "-" + k}>{errors[k]}</FieldError>}
                  {/* 쇼핑몰이 동·호수까지 주소 한 칸에 넣은 주문은 검색 결과로 바꾸면 그 부분이 빠진다. 옮겨 적도록 이전 값을 남긴다. */}
                  {f.previousLabel && search === "picked" && req.values[k] && v !== req.values[k] && (
                    <span className="text-caption break-words text-muted-foreground">{f.previousLabel}: {req.values[k]}</span>
                  )}
                </label>
              )
            })}
          </div>
          <div className="mt-3 flex items-center justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={cancel}>
              취소
            </Button>
            <Button size="sm" disabled={!dirty || !valid} onClick={apply}>
              적용
            </Button>
          </div>
        </div>
      </DialogFrame>
      {leaving && <LeaveDialog applying onStay={() => setLeaving(false)} onLeave={onCancel} />}
      {search === "open" && (
        <AddressSearch source={{ search: searchAddress, pick: pickAddress, close: () => setSearch("closed") }} />
      )}
    </>
  )
}
