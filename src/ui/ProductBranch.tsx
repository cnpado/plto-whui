import { ExpandButton } from "@/components/ui/cell-button"
import { BranchLine } from "@/components/ui/branch-line"
import type { ProductBranch } from "@/bridge/product-tree"

export function ProductToggle({ branch, closed, toggle }: {
  branch: ProductBranch
  closed: boolean
  toggle: () => void
}) {
  if (!branch.count) return null
  const label = "쇼핑몰 상품 " + branch.count + "개 " + (closed ? "펼치기" : "접기")
  return <div className="relative flex h-9 items-center justify-center">
    {branch.head ? <>
      <ExpandButton title={label} aria-label={label} expanded={!closed} onClick={toggle} />
      {!closed && <BranchLine part="start" />}
    </> : <BranchLine part={branch.last ? "end" : "fork"} />}
  </div>
}
