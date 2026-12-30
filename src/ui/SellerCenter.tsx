import { useState } from "react"
import { notify } from "@/lib/ask"
import { ChevronDown, ExternalLink, Star, Store } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/empty-message"
import { SearchInput } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { openSeller, readSellers, type Seller } from "@/bridge/seller-center"
import { CorpChip } from "./CorpChip"

function favorites(owner: string | null): string[] {
  try {
    const data = owner && JSON.parse(localStorage.getItem(owner) ?? "[]")
    if (Array.isArray(data)) return data.filter(x => typeof x === "string")
  } catch { /* 저장소를 사용할 수 없으면 빈 목록으로 연다. */ }
  return []
}

export function SellerCenter({ className, onOpen }: { className?: string; onOpen: () => void }) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Seller[]>([])
  const [query, setQuery] = useState("")
  const [stars, setStars] = useState<string[]>([])
  const [notice, setNotice] = useState("")

  function change(next: boolean) {
    if (next) {
      onOpen()
      const accounts = readSellers()
      setItems(accounts)
      setStars(favorites(accounts[0]?.owner))
      setQuery("")
      setNotice("")
    }
    setOpen(next)
  }

  function toggle(item: Seller) {
    if (!item.owner) return
    const next = stars.includes(item.key) ? stars.filter(k => k !== item.key) : [...stars, item.key]
    setStars(next)
    try {
      localStorage.setItem(item.owner, JSON.stringify(next))
    } catch {
      setNotice("즐겨찾기를 저장할 수 없습니다.")
    }
  }

  const words = query.toLowerCase().trim().split(/\s+/)
  const matches = items.filter(item => {
    const text = [item.name, item.id, item.nick].join(" ").toLowerCase()
    return words.every(word => text.includes(word))
  })
  return <Popover open={open} onOpenChange={change}>
    <PopoverTrigger asChild>
      <Button variant="ghost" size="sm" className={className}>
        <Store />판매자센터<ChevronDown />
      </Button>
    </PopoverTrigger>
    <PopoverContent aria-label="판매자센터" align="end" sideOffset={8} className="flex max-h-[min(70vh,560px)] w-96 flex-col gap-2">
      <SearchInput aria-label="판매자센터 검색" placeholder="쇼핑몰, 계정 ID, 별칭 검색" value={query}
        onValueChange={setQuery} containerClassName="shrink-0" />
      {notice && <p role="status" className="text-label text-warning-fg">{notice}</p>}
      <div className="min-h-0 overflow-y-auto">
        {!matches.length && <EmptyMessage className="p-4">{items.length ? "일치하는 계정이 없습니다." : "판매자센터에 연결할 계정이 없습니다."}</EmptyMessage>}
        {[true, false].map(starred => {
          const group = matches.filter(item => stars.includes(item.key) === starred)
          if (!group.length) return null
          return <section key={String(starred)}>
            <h3 className="px-2 py-2 text-label font-medium text-muted-foreground">{starred ? "즐겨찾기" : "전체 쇼핑몰"}</h3>
            {group.map((item, index) => {
              const label = [item.name, item.id, item.nick].filter(Boolean).join(" · ")
              return <div key={item.key + ":" + index} className="flex items-center gap-1 rounded-md hover:bg-accent">
                {item.owner && <Button size="icon-sm" variant="ghost" aria-pressed={starred}
                  title={starred ? "즐겨찾기 해제" : "즐겨찾기 추가"} aria-label={label + " 즐겨찾기"} onClick={() => toggle(item)}>
                  <Star className={starred ? "fill-current" : "text-subtle-foreground"} />
                </Button>}
                <Button variant="ghost" className="h-auto min-w-0 flex-1 justify-start gap-2 px-1 py-2 text-table"
                  title={label + " 판매자센터 열기"} onClick={() => {
                    if (openSeller(item)) setOpen(false)
                    else setNotice("계정을 확인할 수 없습니다. 목록을 다시 여세요.")
                  }}>
                  <img className="h-5 w-12 shrink-0 object-contain" src={item.logo} alt="" />
                  <span className="min-w-0 flex-1 text-left">
                    <span className="flex items-center gap-1">
                      {item.corp && <CorpChip corp={item.corp} />}
                      <span className="truncate">{item.name} {item.alias}</span>
                    </span>
                    <span className="block truncate text-label font-normal text-muted-foreground">{item.id}</span>
                  </span>
                  <ExternalLink className="size-4 text-muted-foreground" />
                </Button>
              </div>
            })}
          </section>
        })}
      </div>
    </PopoverContent>
  </Popover>
}

export function SellerLink({ item }: { item: Seller }) {
  const label = [item.name, item.id, item.nick, "판매자센터 열기"].filter(Boolean).join(" · ")
  return <Button variant="ghost" size="icon-xs" aria-label={label} title={label}
    className="absolute right-0 top-1/2 hidden -translate-y-1/2 bg-background group-hover/seller:inline-flex group-focus-within/seller:inline-flex"
    onMouseDown={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}
    onClick={e => {
      e.stopPropagation()
      if (!openSeller(item)) notify("판매자센터 계정을 찾지 못했습니다", "위쪽 ‘판매자센터’에서 계정을 고르세요.")
    }}><ExternalLink /></Button>
}
