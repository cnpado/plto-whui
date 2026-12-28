/* 행 우클릭 메뉴의 「분류에 넣기」. 분류 폴더와 같은 나무를 하위 메뉴로 편다. */
import type { ReactNode } from "react"

import {
  ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger,
} from "@/components/ui/context-menu"
import { categoryTree, type CategoryNode, type ProductCategory } from "@/lib/product-category"

const MENU = "max-h-[min(520px,var(--radix-context-menu-content-available-height))] min-w-48 max-w-72 overflow-y-auto"

export interface CategoryMenuProps {
  /** 넣을 마스터상품 수 */
  count: number
  categories: ProductCategory[]
  run: (id: number) => void
}

/** 폴더 하나. 하위가 있으면 하위 메뉴로 열고, 그 안의 첫 항목이 이 폴더 자신이다. */
function CategoryItem({ node, run }: { node: CategoryNode; run: (id: number) => void }) {
  const pick = (name: ReactNode) => (
    // 창을 여는 동작이므로 메뉴가 닫히고 포커스가 정리된 뒤 실행한다.
    <ContextMenuItem data-row-only className="text-table" onSelect={() => window.setTimeout(() => run(node.id), 0)}>{name}</ContextMenuItem>
  )
  if (!node.children.length) return pick(<span className="truncate">{node.name}</span>)
  return (
    <ContextMenuSub>
      <ContextMenuSubTrigger className="text-table"><span className="truncate">{node.name}</span></ContextMenuSubTrigger>
      <ContextMenuSubContent className={MENU}>
        {pick(<span className="truncate">「{node.name}」에 넣기</span>)}
        <ContextMenuSeparator />
        {node.children.map((c) => <CategoryItem key={c.id} node={c} run={run} />)}
      </ContextMenuSubContent>
    </ContextMenuSub>
  )
}

export function CategoryMenu({ count, categories, run }: CategoryMenuProps) {
  return <>
    <ContextMenuSeparator />
    <ContextMenuSub>
      <ContextMenuSubTrigger className="text-table" disabled={!count || !categories.length}>분류에 넣기</ContextMenuSubTrigger>
      <ContextMenuSubContent className={MENU}>
        <ContextMenuLabel className="text-label font-normal text-muted-foreground">마스터상품 {count.toLocaleString()}개</ContextMenuLabel>
        {categoryTree(categories).map((c) => <CategoryItem key={c.id} node={c} run={run} />)}
      </ContextMenuSubContent>
    </ContextMenuSub>
  </>
}
