import { ExpandButton } from "@/components/ui/cell-button"
import type { ProductBranch } from "@/bridge/product-tree"
import { cn } from "@/lib/utils"

export function ProductToggle({ branch, closed, toggle }: {
  branch: ProductBranch
  closed: boolean
  toggle: () => void
}) {
  if (!branch.count) return null
  const label = "쇼핑몰 상품 " + branch.count + "개 " + (closed ? "펼치기" : "접기")
  return <div className="relative flex h-[34px] items-center justify-center">
    {branch.head ? <>
      <ExpandButton title={label} aria-label={label} expanded={!closed} onClick={toggle} />
      {!closed && <span className="absolute bottom-0 left-1/2 h-2 w-px bg-subtle-foreground" />}
    </> : <>
      <span className={cn("absolute top-0 left-1/2 w-px bg-subtle-foreground", branch.last ? "h-1/2" : "h-full")} />
      <span className="absolute top-1/2 left-1/2 h-px w-2 bg-subtle-foreground" />
    </>}
  </div>
}
