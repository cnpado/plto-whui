/*
 * 칸 편집 창. 칸(또는 패널의 줄) 바로 아래에 뜨는 작은 창이다. 표에서는 여러 값을 함께 고치는 칸(우편번호·주소·상세주소)만 쓴다.
 * 우편번호는 주소 검색에서 고른 값으로만 바뀐다. 검색하는 동안에는 창이 겹치지 않게 이 창을 숨긴다.
 * Enter 적용, Esc 취소, 바깥 클릭은 바뀐 값이 올바르면 적용·아니면 취소. 설명 글은 두지 않고 오류만 보인다.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react"

import { Search } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useSheetEditor } from "./sheet-save"
import { Input } from "@/components/ui/input"
import type { AddressRow, AddressSource } from "@/bridge/address-search"
import { AddressSearch } from "./AddressSearch"
import { cn } from "@/lib/utils"
import { EDIT_FIELDS, editTargets, validate, type EditKey, type EditStore } from "@/bridge/order-edit"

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

const WIDTH = 340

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
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: req.rect.left, top: req.rect.bottom + 4 })

  // 화면 밖으로 나가지 않게 자리를 맞춘다(아래가 모자라면 칸 위로).
  useLayoutEffect(() => {
    const h = boxRef.current?.offsetHeight ?? 200
    const left = Math.max(8, Math.min(req.rect.left, window.innerWidth - WIDTH - 8))
    const below = req.rect.bottom + 4
    const top = below + h > window.innerHeight - 8 ? Math.max(8, req.rect.top - h - 4) : below
    setPos({ left, top })
  }, [req, search])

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
    if (!valid) return
    onApply(values)
  }
  useSheetEditor(boxRef, () => {
    if (!valid) return false
    if (dirty) apply()
    else onCancel()
    return true
  })

  return (
    <>
      {/* 바깥 클릭 */}
      {search === "open" && (
        <AddressDialog source={{ search: searchAddress, pick: pickAddress, close: () => setSearch("closed") }} />
      )}
      {search !== "open" && <div
        className="fixed inset-0 z-(--z-editor-scrim)"
        onPointerDown={(e) => {
          e.preventDefault()
          if (dirty && valid) apply()
          else onCancel()
        }}
      />}
      <div
        ref={boxRef}
        role="dialog"
        aria-label="값 고치기"
        style={{ left: pos.left, top: pos.top, width: WIDTH }}
        className={cn("face-card fixed z-(--z-editor) rounded-lg bg-background p-3 shadow-elev-2", search === "open" && "invisible")}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault()
            onCancel()
          } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault()
            apply()
          }
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col gap-3">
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
                      onKeyDown={(e) => {
                        // 버튼의 Enter가 창 전체의 「적용」으로 올라가지 않게 한다.
                        if (e.key === "Enter") e.stopPropagation()
                      }}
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
                  {f.required && <span className="text-destructive">*</span>}
                </span>
                <Input
                  ref={k === "to_addr2" ? detailRef : k === "to_addr1" ? firstRef : undefined}
                  value={v}
                  onChange={(e) => setValues((o) => ({ ...o, [k]: e.target.value }))}
                  aria-invalid={!!errors[k]}
                  data-edited={changed}
                  spellCheck={false}
                />
                {errors[k] && <span className="text-caption text-destructive">{errors[k]}</span>}
                {/* 쇼핑몰이 동·호수까지 주소 한 칸에 넣은 주문은 검색 결과로 바꾸면 그 부분이 빠진다. 옮겨 적도록 이전 값을 남긴다. */}
                {k === "to_addr1" && search === "picked" && req.values[k] && v !== req.values[k] && (
                  <span className="text-caption break-words text-muted-foreground">이전 주소: {req.values[k]}</span>
                )}
              </label>
            )
          })}
        </div>
        <div className="mt-3 flex items-center justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onCancel}>
            취소
          </Button>
          <Button size="sm" disabled={!valid} onClick={apply}>
            적용
          </Button>
        </div>
      </div>
    </>
  )
}

/** 주소 검색 창. 브라우저의 대화창이라 뒤 화면은 눌리지 않고 Esc로 닫힌다. */
function AddressDialog({ source }: { source: AddressSource }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => node.close()
  }, [])
  const stop = (e: React.SyntheticEvent) => e.stopPropagation()
  return (
    <dialog
      ref={ref}
      aria-label="주소 검색"
      onCancel={(e) => {
        e.preventDefault()
        source.close()
      }}
      onClick={stop}
      onDoubleClick={stop}
      onKeyDown={stop}
      className="visible pointer-events-auto fixed inset-0 m-auto w-[600px] max-w-[calc(100vw-32px)] overflow-hidden rounded-lg bg-background p-0 text-table text-foreground shadow-elev-3 backdrop:bg-overlay"
    >
      <AddressSearch source={source} />
    </dialog>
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
