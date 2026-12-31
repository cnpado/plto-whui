/*
 * 카테고리 템플릿 관리 화면(시안, 아직 플토에 연결하지 않음).
 * 쇼핑몰별 카테고리 목록은 설정 창(CategoryTemplateDialog)의 것을 그대로 쓰고,
 * 화면에만 있는 일(분류 묶음·즐겨찾기·이름과 분류 수정·고정·일괄 적용·내역·삭제)을 더한다.
 */
import { SupportPanel } from "@/components/ui/panel"
import { useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { ChevronRight, Ellipsis, EyeOff, Folder, FolderOpen, Plus, Star, Trash2 } from "@/components/icons"

import type { CategoryDialogSource, CategoryDialogView, CategoryTemplate } from "@/bridge/category-dialog"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { EmptyMessage } from "@/components/ui/empty-message"
import { FilterChip } from "@/components/ui/filter-chip"
import { Input, SearchInput } from "@/components/ui/input"
import { ListButton } from "@/components/ui/list-button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ShopList } from "@/ui/CategoryTemplateDialog"
import { cn } from "@/lib/utils"

export interface ManagedTemplate extends CategoryTemplate {
  /** 분류 묶음 */
  group: string
  starred: boolean
}

export interface CategoryScreenView extends CategoryDialogView {
  list: ManagedTemplate[]
  groups: string[]
  /** 고른 템플릿의 표준 카테고리 코드 */
  standardCode: string
  listState: "ready" | "loading"
}

export interface CategoryScreenSource extends Omit<CategoryDialogSource, "view" | "apply" | "close"> {
  view(): CategoryScreenView
  star(id: number): void
  pin(shop: number): void
  rename(name: string): void
  move(group: string): void
  applyProducts(): void
  history(): void
  remove(): void
  hidden(): void
}

type Scope = "all" | "starred"

export function CategoryTemplateScreen({ source }: { source: CategoryScreenSource }) {
  const view = useSyncExternalStore(source.subscribe, source.view)
  return (
    <div className="flex h-full min-h-0 flex-col bg-background text-table text-foreground">
      <header className="flex min-h-12 shrink-0 items-center gap-2 px-4">
        <h1 className="mr-auto type-title">카테고리 템플릿 관리</h1>
        <Button variant="outline">엑셀 다운로드</Button>
        <Button onClick={source.create}><Plus /> 새 템플릿</Button>
      </header>
      <div className="flex min-h-0 flex-1 gap-3 px-4 pb-4">
        <TemplateTree view={view} source={source} />
        <Detail view={view} source={source} />
      </div>
    </div>
  )
}

function TemplateTree({ view, source }: { view: CategoryScreenView; source: CategoryScreenSource }) {
  const [query, setQuery] = useState("")
  const [scope, setScope] = useState<Scope>("all")
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  const word = query.trim().toLowerCase()
  const groups = useMemo(() => view.groups.map((name) => ({
    name,
    items: view.list.filter((t) => t.group === name && (scope === "all" || t.starred) && `${t.name} ${t.id}`.toLowerCase().includes(word)),
  })).filter((g) => g.items.length), [view.groups, view.list, scope, word])
  const toggle = (name: string) => setClosed((prev) => {
    const next = new Set(prev)
    if (!next.delete(name)) next.add(name)
    return next
  })

  return (
    <SupportPanel layout="list" aria-label="템플릿 목록" className="flex w-72 shrink-0 flex-col">
      <div className="flex shrink-0 flex-col gap-2 px-3 pt-3 pb-2">
        <SearchInput value={query} onValueChange={setQuery} placeholder="템플릿 이름이나 코드 찾기" aria-label="템플릿 찾기" autoComplete="off" spellCheck={false} />
        <div role="group" aria-label="템플릿 범위" className="flex flex-wrap gap-1">
          <FilterChip pressed={scope === "all"} onPressedChange={() => setScope("all")}>전체</FilterChip>
          <FilterChip pressed={scope === "starred"} onPressedChange={() => setScope("starred")}>즐겨찾기</FilterChip>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {view.listState === "loading" ? (
          <div role="status" aria-label="템플릿을 불러오는 중" className="flex flex-col gap-3 px-2 py-2">
            {[120, 176, 144, 160, 104].map((w) => <span key={w} className="block h-4 motion-safe:animate-pulse rounded bg-muted" style={{ width: w }} />)}
          </div>
        ) : (
          <ul>
            {groups.map((g) => {
              // 찾는 동안에는 접어 둔 묶음도 펼쳐 보인다.
              const open = !!word || !closed.has(g.name)
              const Icon = open ? FolderOpen : Folder
              return (
                <li key={g.name}>
                  <ListButton className="h-7 w-full gap-1 px-1 py-0 font-medium" aria-expanded={open} onClick={() => toggle(g.name)}>
                    <ChevronRight className={cn("transition-transform", open && "rotate-90")} />
                    <Icon className="text-subtle-foreground" />
                    <span className="min-w-0 flex-1 truncate">{g.name}</span>
                    <span className="font-normal text-muted-foreground tabular-nums">{g.items.length}</span>
                  </ListButton>
                  {open && (
                    <ul>
                      {g.items.map((t) => <TemplateRow key={t.id} template={t} selected={t.id === view.selected} source={source} />)}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {view.listState === "ready" && !groups.length && (
          <EmptyMessage className="py-12">{word ? "맞는 템플릿이 없습니다." : scope === "starred" ? "즐겨찾는 템플릿이 없습니다." : "저장한 템플릿이 없습니다."}</EmptyMessage>
        )}
      </div>
      <Button variant="ghost" size="sm" className="m-2 shrink-0 justify-start text-muted-foreground" onClick={source.hidden}>
        <EyeOff /> 숨긴 카테고리 보기
      </Button>
    </SupportPanel>
  )
}

function TemplateRow({ template, selected, source }: { template: ManagedTemplate; selected: boolean; source: CategoryScreenSource }) {
  return (
    <li className={cn("group/row flex h-7 items-center rounded-md pl-6", selected ? "face-selected font-semibold" : "hover:bg-field")}>
      <ListButton className="h-7 flex-1 truncate bg-transparent px-0 py-0 hover:bg-transparent aria-[current=true]:font-semibold" title={template.name} aria-current={selected || undefined} onClick={() => source.select(template)}>
        <span className="min-w-0 truncate">{template.name}</span>
      </ListButton>
      <Button variant="ghost" size="icon-xs" aria-pressed={template.starred} aria-label={`${template.name} 즐겨찾기`} title="즐겨찾기"
        className={cn("aria-pressed:bg-transparent", template.starred ? "" : "text-subtle-foreground opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100")}
        onClick={() => source.star(template.id)}>
        <Star className={cn(template.starred && "fill-current")} />
      </Button>
    </li>
  )
}

const GUIDE = [
  "새 템플릿에 분류와 이름을 정합니다.",
  "쇼핑몰 카테고리를 검색해 추천을 고르거나, 줄을 펼쳐 직접 고릅니다.",
  "쇼핑몰별 필수 항목을 확인하고 저장합니다.",
]

function Detail({ view, source }: { view: CategoryScreenView; source: CategoryScreenSource }) {
  const { selected, shops, busy } = view
  const template = view.list.find((t) => t.id === selected)
  const [name, setName] = useState(template?.name ?? "")
  useEffect(() => { setName(template?.name ?? "") }, [selected, template?.name])
  const working = !!busy || view.opening !== null

  if (selected === null) return (
    <section aria-label="템플릿 상세" className="flex min-w-0 flex-1 flex-col items-center justify-center gap-4">
      <p className="text-body font-semibold">왼쪽에서 템플릿을 고르거나 새로 만드세요.</p>
      <ol className="list-decimal pl-6 text-muted-foreground">{GUIDE.map((g) => <li key={g} className="py-1">{g}</li>)}</ol>
    </section>
  )

  return (
    <section aria-label="템플릿 상세" className="flex min-w-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-col gap-3 px-5 pt-3 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={template?.group ?? ""} onValueChange={source.move}>
            <SelectTrigger aria-label="카테고리 분류" className="w-40"><SelectValue placeholder="분류 선택" /></SelectTrigger>
            <SelectContent>{view.groups.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}</SelectContent>
          </Select>
          <Input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} onBlur={() => source.rename(name)} placeholder="카테고리 이름" aria-label="카테고리 이름" className="w-64 font-semibold" />
          <span className="mr-auto text-caption text-muted-foreground tabular-nums">{name.length} / 100</span>
          {selected !== "new" && <Button variant="outline" onClick={source.applyProducts}>개별 상품에 일괄 적용</Button>}
          <Button disabled={!view.saveCount || working} onClick={source.save} loading={busy === "save"}>
            저장{view.saveCount > 0 && ` (${view.saveCount}/${shops.length})`}
          </Button>
          {selected !== "new" && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="더 보기"><Ellipsis /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={source.history}>정보 수정 내역</DropdownMenuItem>
                <DropdownMenuItem onSelect={source.remove}><Trash2 /> 템플릿 삭제</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        <p className="type-help tabular-nums">
          {selected === "new" ? "저장하면 카테고리 코드가 만들어집니다." : `카테고리 코드 ${selected} · 표준 카테고리 코드 ${view.standardCode || "-"}`}
        </p>
      </div>
      <ShopList key={selected} view={view} source={source} working={working} onPin={source.pin} />
    </section>
  )
}
