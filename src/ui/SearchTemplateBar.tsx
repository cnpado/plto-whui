import { Bookmark, FolderPlus, Plus, Settings2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SimpleSelect } from "@/components/ui/select"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

type Named = { id:string; name:string }
type TemplateGroup = Named & { templates:Named[] }
export type TemplateChoice = { id:string; name:string; count:number }

export function SearchTemplateBar<G extends TemplateGroup>({
  groups, active, choices, value, pending, selectGroup, select, editGroup, add, edit,
}: {
  groups:G[]; active?:G; choices:TemplateChoice[]; value:string; pending:boolean
  selectGroup:(id:string)=>void; select:(id:string)=>void
  editGroup:(group?:G)=>void; add:(group:G)=>void; edit:(group:G,id:string)=>void
}) {
  function chip({id,name,count}:TemplateChoice) {
    return <Button key={id} size="sm" variant="outline" aria-pressed={value===id}
      className="max-w-full gap-1 rounded-full aria-pressed:border-brand aria-pressed:bg-accent aria-pressed:font-semibold aria-pressed:text-brand"
      onClick={()=>select(id)}>
      <span className="max-w-48 truncate" title={name}>{name}</span>
      <span className={value===id ? "tabular-nums" : "text-muted-foreground tabular-nums"}>{pending ? "–" : count.toLocaleString()}</span>
    </Button>
  }
  const saved = new Set(active?.templates.map(t=>t.id))
  return <div role="group" aria-label="검색 템플릿" className="my-3 flex flex-wrap items-start gap-2 px-5 [@media(height<800px)]:my-1">
    <div className="flex min-h-8 items-center gap-2">
      <Bookmark className="size-4 text-muted-foreground" aria-hidden/>
      {active ? <SimpleSelect aria-label="검색 템플릿 그룹" className="max-w-48" value={active.id}
        options={groups.map(g=>({value:g.id,label:g.name}))} onChange={selectGroup}/> :
        <span className="text-table text-muted-foreground">템플릿 관리에서 그룹을 먼저 만들어 주세요.</span>}
    </div>
    {active && <div className="flex min-h-8 min-w-0 flex-1 basis-60 flex-wrap items-center gap-1">
      {choices.filter(c=>!c.id || saved.has(c.id)).map(chip)}
      <Button size="icon-sm" variant="outline" className="rounded-full border-dashed" title="검색 템플릿 추가"
        aria-label="검색 템플릿 추가" onClick={()=>add(active)}><Plus/></Button>
      {choices.filter(c=>c.id && !saved.has(c.id)).map(chip)}
    </div>}
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="ml-auto h-8"><Settings2/>템플릿 관리</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48 max-w-80">
        <DropdownMenuItem onSelect={()=>editGroup()}><FolderPlus/>그룹 만들기</DropdownMenuItem>
        {active && <>
          <DropdownMenuItem onSelect={()=>editGroup(active)}>그룹 편집</DropdownMenuItem>
          <DropdownMenuSeparator/>
          <DropdownMenuItem onSelect={()=>add(active)}><Plus/>템플릿 추가</DropdownMenuItem>
          {!!active.templates.length && <DropdownMenuLabel>템플릿 편집</DropdownMenuLabel>}
          {active.templates.map(t=><DropdownMenuItem key={t.id} onSelect={()=>edit(active,t.id)}>
            <span className="truncate" title={t.name}>{t.name}</span>
          </DropdownMenuItem>)}
        </>}
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
}
