import { ChevronDown } from "lucide-react"
import type { ProductBranch } from "@/bridge/product-tree"
import { cn } from "@/lib/utils"

export const groupToggleClass = "grid size-5 cursor-pointer place-items-center rounded text-muted-foreground hover:bg-field-hover hover:text-foreground"

export function ProductToggle({ branch, closed, toggle }: {
  branch: ProductBranch
  closed: boolean
  toggle: () => void
}) {
  if (!branch.count) return null
  const label = "쇼핑몰 상품 " + branch.count + "개 " + (closed ? "펼치기" : "접기")
  return <div className="relative flex h-[34px] items-center justify-center">
    {branch.head ? <>
      <button type="button" title={label} aria-label={label} aria-expanded={!closed}
        className={groupToggleClass}
        onClick={toggle} onKeyDown={e => e.stopPropagation()}>
        <ChevronDown className={cn("size-4", !closed && "rotate-180")} />
      </button>
      {!closed && <span className="absolute bottom-0 left-1/2 h-2 w-px bg-subtle-foreground" />}
    </> : <>
      <span className={cn("absolute top-0 left-1/2 w-px bg-subtle-foreground", branch.last ? "h-1/2" : "h-full")} />
      <span className="absolute top-1/2 left-1/2 h-px w-2 bg-subtle-foreground" />
    </>}
  </div>
}
