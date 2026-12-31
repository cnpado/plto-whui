/*
 * 빈 목록: 어떤 조건 때문에 비었는지(기간·상태·검색어·필터)와 「조건 초기화」를 같이 보인다.
 * 값은 머리말과 같은 ERP 검색바에서 읽는다. 검색바가 없는 화면이면 글만 보인다.
 */
import { useSyncExternalStore } from "react"
import { RotateCcw, SearchX } from "@/components/icons"

import { Button } from "@/components/ui/button"
import { DATE_PRESETS, type ErpSearch } from "@/bridge/erp-search"
import { Loading } from "@/components/ui/loading"

const noop = () => () => {}
const zero = () => 0

export function EmptyState({ search, loading, subject = "주문이" }: { search: ErpSearch | null; loading: boolean; subject?: string }) {
  useSyncExternalStore(search?.subscribe ?? noop, search?.getVersion ?? zero)
  if (loading) return <Loading>불러오는 중…</Loading>

  let expand = false
  const conditions: string[] = []
  if (search) {
    const s = search.snapshot()
    if (s.hasDate) {
      expand = s.form.selectDate !== "ALL"
      const type = s.dateTypes.find((o) => o.value === s.form.date_type)?.label
      const preset = DATE_PRESETS.find((p) => p.key === s.form.selectDate)?.label
      const range = s.form.sdate && s.form.edate ? `${s.form.sdate} ~ ${s.form.edate}` : ""
      const period = [type, preset === "전체" ? "전체 기간" : range].filter(Boolean).join(" ")
      if (period) conditions.push(period)
    }
    // 첫 상태 탭(「전체」, 결제완료 화면의 「결제완료」)은 화면 전체라 조건으로 치지 않는다. 이름 뒤에 붙은 건수는 지운다.
    // 판매 상태는 여럿을 고르고 첫 상태도 조건이므로 고른 것을 모두 보인다.
    const picked = search.isOnlineProductList
      ? s.states.filter((t) => t.active && !/^전체/.test(t.label))
      : s.states.slice(1).filter((t) => t.active).slice(0, 1)
    const stateName = picked.map((t) => t.label.replace(/\s*[\d,]+$/, "").trim()).join(", ")
    if (stateName) conditions.push(`상태 ${stateName}`)
    if (s.hasWord && s.form.search_word.trim()) {
      const key = s.keyItems.find((o) => o.value === s.form.search_key)?.label
      conditions.push(`${key ? `${key} ` : ""}「${s.form.search_word.trim()}」`)
    }
    if (search.categoryName) conditions.push(`분류 ${search.categoryName}`)
    for (const f of search.filters()) if (f.selected.length) conditions.push(`${f.label} ${f.selected.length > 1 ? `${f.selected.length}개` : (f.options.find((o) => o.value === f.selected[0])?.label ?? "")}`.trim())
  }

  return (
    <div className="flex flex-col items-center gap-2 text-muted-foreground">
      <SearchX className="size-6 text-subtle-foreground" />
      <p className="text-foreground">조건에 맞는 {subject} 없습니다.</p>
      {conditions.length > 0 && (
        <p className="flex max-w-xl flex-wrap justify-center gap-x-2 gap-y-1 text-label">
          {conditions.map((c) => (
            <span key={c} className="rounded bg-field px-2 py-1">
              {c}
            </span>
          ))}
        </p>
      )}
      {search && expand && (
        <Button variant="outline" size="sm" onClick={() => search.preset("ALL")}>전체 기간으로 다시 검색</Button>
      )}
      {search && (
        <Button variant="outline" size="sm" className="mt-1" onClick={() => search.reset()}>
          <RotateCcw /> 조건 초기화
        </Button>
      )}
    </div>
  )
}
