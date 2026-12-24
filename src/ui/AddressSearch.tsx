/*
 * 주소 검색 창의 안쪽 화면. 창 자체(가림막, Esc)는 이 화면을 띄운 쪽이 맡는다: 주소 수정 창(CellEditor) 또는 ERP 우편번호 검색 창(content/address-dialog).
 * Enter로 검색하고 ↓로 결과에 내려가 Enter로 고른다. 결과 자리의 높이는 상태가 바뀌어도 그대로 둔다.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { CircleAlert, Loader2, Search, X } from "lucide-react"

import type { AddressPage, AddressSource } from "@/bridge/address-search"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { Input } from "@/components/ui/input"
import { ListButton } from "@/components/ui/list-button"
import { cn } from "@/lib/utils"
import { TablePager } from "./TablePager"

type Result = { keyword: string; page: number; data: AddressPage }

/** 원본 안내와 같은 기준: 이보다 많으면 검색어를 더 자세히 적도록 권한다. */
const MANY = 20

export function AddressSearch({ source }: { source: AddressSource }) {
  const [keyword, setKeyword] = useState("")
  const [result, setResult] = useState<Result | null>(null)
  const [failed, setFailed] = useState<{ keyword: string; page: number } | null>(null)
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const request = useRef(0)

  useEffect(() => {
    inputRef.current?.focus()
    return () => { request.current++ }
  }, [])

  // 새 결과는 그린 다음 첫 줄부터 보인다.
  useLayoutEffect(() => { listRef.current?.scrollTo({ top: 0 }) }, [result])

  const run = async (word: string, page: number) => {
    // 늦게 온 이전 검색의 응답은 버린다.
    const id = ++request.current
    setFailed(null)
    if (!word) {
      setResult(null)
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const data = await source.search(word, page)
      if (id !== request.current) return
      setResult({ keyword: word, page, data })
    } catch {
      if (id !== request.current) return
      setResult(null)
      setFailed({ keyword: word, page })
    }
    setLoading(false)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.nativeEvent.isComposing) return
    const active = (e.currentTarget.getRootNode() as ShadowRoot).activeElement
    if (e.key === "Tab") {
      // ERP 창의 Tab 가두기는 Shadow DOM 안쪽을 보지 못하므로 창 안에서 여기서 돌린다.
      const items = [...e.currentTarget.querySelectorAll<HTMLElement>("input, button:not(:disabled)")]
      const edge = e.shiftKey ? items[0] : items.at(-1)
      if (active !== edge) return
      e.preventDefault()
      ;(e.shiftKey ? items.at(-1) : items[0])?.focus()
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const rows = [...(listRef.current?.querySelectorAll<HTMLElement>("[data-address]") ?? [])]
      const at = rows.indexOf(active as HTMLElement)
      if (!rows.length || (at < 0 && (active !== inputRef.current || e.key === "ArrowUp"))) return
      e.preventDefault()
      const next = at + (e.key === "ArrowDown" ? 1 : -1)
      if (next < 0) inputRef.current?.focus()
      else rows[next]?.focus()
    }
  }

  const data = result?.data
  return (
    <div className="flex max-h-[calc(100vh-64px)] flex-col" onKeyDown={onKeyDown}>
      <header className="flex shrink-0 items-center justify-between py-3 pr-3 pl-5">
        <h2 className="text-title font-semibold">주소 검색</h2>
        <Button variant="ghost" size="icon" aria-label="닫기" onClick={() => source.close()}>
          <X />
        </Button>
      </header>
      <form
        className="flex shrink-0 gap-2 px-5 pb-3"
        onSubmit={(e) => {
          e.preventDefault()
          void run(keyword.trim(), 1)
        }}
      >
        <Input
          ref={inputRef}
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          aria-label="검색할 주소"
          placeholder="도로명과 건물번호 또는 동과 번지"
          autoComplete="off"
          spellCheck={false}
        />
        <Button type="submit" disabled={!keyword.trim()}>
          <Search /> 검색
        </Button>
      </form>

      <div ref={listRef} aria-busy={loading} className="h-96 min-h-0 overflow-y-auto [overflow-anchor:none] px-3 pb-2">
        {failed ? (
          <div role="alert" className="flex flex-col items-center gap-3 py-12">
            <span className="flex items-center gap-2 text-danger-fg">
              <CircleAlert className="size-4" /> 주소를 불러오지 못했습니다.
            </span>
            <Button variant="outline" onClick={() => run(failed.keyword, failed.page)}>다시 시도</Button>
          </div>
        ) : !data ? (
          loading ? (
            <p role="status" className="flex items-center justify-center gap-2 py-12 text-muted-foreground">
              <Loader2 aria-hidden className="size-4 motion-safe:animate-spin" /> 검색 중…
            </p>
          ) : (
            <EmptyMessage className="py-12">예) 디지털로26길 123, 구로동 222-31</EmptyMessage>
          )
        ) : !data.rows.length ? (
          <EmptyMessage className={cn("py-12 break-words", loading && "opacity-50")}>{`「${result.keyword}」 검색 결과가 없습니다.`}</EmptyMessage>
        ) : (
          <div className={cn(loading && "pointer-events-none opacity-50")}>
            {data.total > MANY && (
              <p className="px-2 pb-2 text-label text-muted-foreground">결과가 많습니다. 건물번호나 번지까지 입력하면 줄어듭니다.</p>
            )}
            <ul aria-label="검색 결과">
              {data.rows.map((row, i) => (
                <li key={`${row.zipNo}|${row.roadAddr}|${i}`}>
                  <ListButton data-address="" className="w-full items-start gap-3 whitespace-normal" onClick={() => source.pick(row)}>
                    <span className="w-12 shrink-0 text-body text-muted-foreground tabular-nums">{row.zipNo}</span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1 break-words">
                      <span className="text-body">{row.roadAddr}</span>
                      {row.jibunAddr && <span className="text-label text-muted-foreground">지번 {row.jibunAddr}</span>}
                    </span>
                  </ListButton>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <footer className="h-11 shrink-0">
        {result && data && data.total > 0 && (
          <TablePager page={result.page} totalPages={data.pages} pageSize={10} pageSizes={[]} onPageSize={() => {}}
            onPage={(page) => { if (!loading) void run(result.keyword, page) }}>
            <span className="ml-auto px-2 tabular-nums">총 {data.total.toLocaleString("ko-KR")}건</span>
          </TablePager>
        )}
      </footer>
    </div>
  )
}
