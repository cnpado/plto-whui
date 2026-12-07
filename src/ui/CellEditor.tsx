/*
 * 칸 편집 창. 칸(또는 패널의 줄) 바로 아래에 뜨는 작은 창이다.
 * Enter 적용, Esc 취소, 바깥 클릭은 바뀐 값이 올바르면 적용·아니면 취소.
 * 같은 묶음에 같이 쓰이는 값(연락처·주소)은 안내를 보인다.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { EDIT_FIELDS, bytesOf, editTargets, raw, validate, type EditKey, type EditStore } from "@/bridge/order-edit"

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
  onApply,
  onCancel,
}: {
  req: EditRequest
  onApply: (values: Record<string, string>) => void
  onCancel: () => void
}) {
  const [values, setValues] = useState(req.values)
  const boxRef = useRef<HTMLDivElement>(null)
  const firstRef = useRef<HTMLInputElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: req.rect.left, top: req.rect.bottom + 4 })

  // 화면 밖으로 나가지 않게 자리를 맞춘다(아래가 모자라면 칸 위로).
  useLayoutEffect(() => {
    const h = boxRef.current?.offsetHeight ?? 200
    const left = Math.max(8, Math.min(req.rect.left, window.innerWidth - WIDTH - 8))
    const below = req.rect.bottom + 4
    const top = below + h > window.innerHeight - 8 ? Math.max(8, req.rect.top - h - 4) : below
    setPos({ left, top })
  }, [req])

  useEffect(() => {
    firstRef.current?.focus()
    firstRef.current?.select()
  }, [])

  const errors = Object.fromEntries(req.keys.map((k) => [k, validate(k, values[k] ?? "")]))
  const valid = req.keys.every((k) => !errors[k])
  const dirty = req.keys.some((k) => values[k] !== req.values[k])

  const apply = () => {
    if (!valid) return
    onApply(values)
  }

  return (
    <>
      {/* 바깥 클릭 */}
      <div
        className="fixed inset-0 z-[10001]"
        onPointerDown={(e) => {
          e.preventDefault()
          if (dirty && valid) apply()
          else onCancel()
        }}
      />
      <div
        ref={boxRef}
        role="dialog"
        aria-label="값 고치기"
        style={{ left: pos.left, top: pos.top, width: WIDTH }}
        className="fixed z-[10002] rounded-lg border bg-background p-3 shadow-lg"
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
        <div className="flex flex-col gap-2.5">
          {req.keys.map((k, i) => {
            const f = EDIT_FIELDS[k]
            const v = values[k] ?? ""
            const changed = v !== req.originals[k]
            return (
              <label key={k} className="flex flex-col gap-1">
                <span className="flex items-center gap-1 text-label text-muted-foreground">
                  {f.label}
                  {f.required && <span className="text-destructive">*</span>}
                  <span className={cn("ml-auto tabular-nums", bytesOf(v) > f.maxBytes && "text-destructive")}>
                    {bytesOf(v)}/{f.maxBytes}
                  </span>
                </span>
                <input
                  ref={i === 0 ? firstRef : undefined}
                  value={v}
                  onChange={(e) => setValues((o) => ({ ...o, [k]: e.target.value }))}
                  aria-invalid={!!errors[k]}
                  spellCheck={false}
                  className={cn(
                    "h-8 w-full rounded-md border bg-background px-2 text-table outline-none",
                    "focus:border-ring focus:ring-2 focus:ring-ring/20",
                    changed && "border-warning bg-warning-bg",
                    errors[k] && "border-destructive bg-danger-bg focus:border-destructive focus:ring-destructive/20",
                  )}
                />
                {errors[k] ? (
                  <span className="text-caption text-destructive">{errors[k]}</span>
                ) : changed ? (
                  <span className="truncate text-caption text-muted-foreground" title={req.originals[k]}>
                    원래: {req.originals[k] || "(비어 있음)"}
                  </span>
                ) : null}
              </label>
            )
          })}
        </div>
        {req.bundleMates > 0 && req.keys.some((k) => EDIT_FIELDS[k].bundle) && (
          <p className="mt-2 rounded bg-info-bg px-2 py-1 text-caption text-info-fg">
            같은 묶음의 주문 {req.bundleMates}건에도 같은 값이 들어갑니다.
          </p>
        )}
        <div className="mt-3 flex items-center gap-2">
          <span className="text-caption text-muted-foreground">Enter 적용 · Esc 취소</span>
          <Button variant="ghost" size="xs" className="ml-auto h-7" onClick={onCancel}>
            취소
          </Button>
          <Button size="xs" className="h-7 px-3" disabled={!valid} onClick={apply}>
            적용
          </Button>
        </div>
      </div>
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
  for (const [k, v] of Object.entries(values) as [EditKey, string][]) {
    if (v === store.value(entity, k)) continue
    store.set(editTargets(rows, entity, k), k, v)
  }
}

/** 고친 값이 있는 칸에 보일 글자. 주소 칸은 ERP처럼 [우편번호]주소 상세주소. */
export function editedText(store: EditStore, entity: Entity, colKey: string): string {
  if (colKey === "to_addr1") {
    const zip = raw(entity, "to_zipcd")
    const a1 = store.value(entity, "to_addr1")
    const a2 = store.value(entity, "to_addr2")
    return `${zip ? `[${zip}]` : ""}${a1}${a2 ? ` ${a2}` : ""}`
  }
  return store.value(entity, colKey as EditKey)
}
