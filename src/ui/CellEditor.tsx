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
import type { AddressRow, AddressSource } from "@/bridge/address-search"
import { AddressSearch } from "./AddressSearch"
import { DialogFrame } from "./DialogFrame"
import { LeaveDialog } from "./LeaveDialog"
import { cn, formatCount } from "@/lib/utils"
import { EDIT_FIELDS, editTargets, validate, type EditKey, type EditStore } from "@/bridge/order-edit"
import { FieldError } from "@/components/ui/field-error"

export interface EditRequest {
  uniq: string
  keys: EditKey[]
  /** 창을 붙일 자리(화면 좌표) */
  rect: { left: number; top: number; bottom: number; width: number }
  /** 지금 값(고친 값이 있으면 그 값) */
  values: Record<string, string>
  /** 고치기 전 값 */
  originals: Record<string, string>
  /** 같은 묶음에 함께 쓰일 다른 주문 수 */
  bundleMates: number
}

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
    setValues((o) => ({ ...o, to_zipcd: row.zipNo, to_addr1: row.roadAddr }))
    setSearch("picked")
  }

  const errors = Object.fromEntries(req.keys.map((k) => [k, validate(k, values[k] ?? "")]))
  const valid = req.keys.every((k) => !errors[k])
  const dirty = req.keys.some((k) => values[k] !== req.values[k])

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
        outside={!dirty} className={cn("face-card w-[340px]", search === "open" && "invisible")}>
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
            {req.bundleMates > 0 && <p id={id + "-scope"} className="text-table text-muted-foreground">
              이 주문을 포함한 합포장 {formatCount(req.bundleMates + 1)}건에 함께 적용됩니다.
            </p>}
            {req.keys.map((k) => {
              const f = EDIT_FIELDS[k]
              const v = values[k] ?? ""
              const changed = v !== req.originals[k]
              if (k === "to_zipcd")
                return (
                  <div key={k} className="flex flex-col gap-1">
                    <span className="text-label text-muted-foreground">{f.label}</span>
                    <div className="flex items-center gap-2">
                      <Input value={v} readOnly tabIndex={-1} aria-label={f.label} data-edited={changed} className="w-24" />
                      <Button
                        ref={searchRef}
                        variant="outline"
                        onClick={() => setSearch("open")}
                      >
                        <Search /> 주소 검색
                      </Button>
                    </div>
                  </div>
                )
              return (
                <label key={k} className="flex flex-col gap-1">
                  <span className="flex items-center gap-1 text-label text-muted-foreground">
                    {f.label}
                    {f.required && <span role="img" aria-label="필수" className="size-1 rounded-full bg-danger" />}
                  </span>
                  <Input
                    ref={k === "to_addr2" ? detailRef : k === req.keys.find((key) => key !== "to_zipcd") ? firstRef : undefined}
                    aria-label={f.label}
                    aria-required={f.required}
                    aria-describedby={[req.bundleMates > 0 && id + "-scope", errors[k] && id + "-" + k].filter(Boolean).join(" ") || undefined}
                    value={v}
                    onChange={(e) => setValues((o) => ({ ...o, [k]: e.target.value }))}
                    aria-invalid={!!errors[k]}
                    data-edited={changed}
                    spellCheck={false}
                  />
                  {errors[k] && <FieldError id={id + "-" + k}>{errors[k]}</FieldError>}
                  {/* 쇼핑몰이 동·호수까지 주소 한 칸에 넣은 주문은 검색 결과로 바꾸면 그 부분이 빠진다. 옮겨 적도록 이전 값을 남긴다. */}
                  {k === "to_addr1" && search === "picked" && req.values[k] && v !== req.values[k] && (
                    <span className="text-caption break-words text-muted-foreground">이전 주소: {req.values[k]}</span>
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
        <DialogFrame label="주소 검색" onClose={() => setSearch("closed")} className="w-[600px]">
          <AddressSearch source={{ search: searchAddress, pick: pickAddress, close: () => setSearch("closed") }} />
        </DialogFrame>
      )}
    </>
  )
}

// ---- 표·패널이 함께 쓰는 도우미 ------------------------------------------------

type Entity = Record<string, unknown>

/** 칸(또는 패널 줄) 요소 아래에 편집 창을 띄울 요청을 만든다. */
export function makeEditRequest(store: EditStore, rows: Entity[], entity: Entity, keys: EditKey[], el: Element): EditRequest {
  const r = el.getBoundingClientRect()
  const values: Record<string, string> = {}
  const originals: Record<string, string> = {}
  for (const k of keys) {
    values[k] = store.value(entity, k)
    originals[k] = store.original(entity, k)
  }
  const bundleKey = keys.find((k) => EDIT_FIELDS[k].bundle)
  return {
    uniq: String(entity.uniq),
    keys,
    rect: { left: r.left, top: r.top, bottom: r.bottom, width: r.width },
    values,
    originals,
    bundleMates: bundleKey ? editTargets(rows, entity, bundleKey).length - 1 : 0,
  }
}

/** 편집 창에서 적용한 값을 보관한다. 묶음 동기화 항목은 같은 묶음 주문에도 쓴다. */
export function applyEdit(store: EditStore, rows: Entity[], entity: Entity, values: Record<string, string>) {
  const address = store.value(entity, "to_addr1")
  for (const [k, v] of Object.entries(values) as [EditKey, string][]) {
    // 주소를 바꾸면 우편번호도 묶음 전체에 함께 맞춘다(이 주문의 우편번호가 그대로여도).
    const withAddress = k === "to_zipcd" && values.to_addr1 !== undefined && values.to_addr1 !== address
    if (v === store.value(entity, k) && !withAddress) continue
    store.set(editTargets(rows, entity, k), k, v)
  }
}

/** 고친 값이 있는 칸에 보일 글자. 주소 칸은 ERP처럼 [우편번호]주소 상세주소. */
export function editedText(store: EditStore, entity: Entity, colKey: string): string {
  if (colKey === "to_addr1") {
    const zip = store.value(entity, "to_zipcd")
    const a1 = store.value(entity, "to_addr1")
    const a2 = store.value(entity, "to_addr2")
    return `${zip ? `[${zip}]` : ""}${a1}${a2 ? ` ${a2}` : ""}`
  }
  return store.value(entity, colKey as EditKey)
}
