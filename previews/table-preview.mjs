import { join } from "node:path"

// 표가 쓰는 계산과 화면 부품은 그대로 두고 플토, 서버, 다른 화면으로의 이동만 대체한다.
const live = new Set([
  "erp-grid","erp-shell","erp-search","erp-toolbar","team-memos","consultation","seller-center",
  "category-assign","category-edit","price-io","quick-actions","order-navigation","detail-target",
  "product-reference","memo-log","memo-nav","recheck","erp-help","dispatch-job","shipment-orders",
])

const allowed = new Set([
  "action-model","grid-cell","grid-edit","grid-editing","grid-summary","grid-lookup","memo-flags","grid-memo","grid-activity","grid-actions","grid-workspace","bundle-products","dispatch","memo-sort","order-edit","order-review","product-review","order-save","order-status","price-products",
  "price-runs","product-content","product-edits","product-fields","product-tree","related","row-actions",
  "sale-status","service-status","table-refresh","template",
])

export const tableModule = p => allowed.has(p.split("/").at(-1).replace(/\.ts$/,""))

export function tablePreview(root, dispatch, shell = false) {
  return {name:"example-table",setup(build) {
    const fixture = name => ({path:join(root,"previews",name+"-fixture.js")})
    build.onResolve({filter:/^@\/bridge\/|^\.\//},a=>{
      if(!a.path.startsWith("@/bridge/")&&!a.importer.replaceAll("\\","/").includes("/src/bridge/"))return
      const name=a.path.split("/").at(-1)
      if(dispatch && (name==="dispatch-job"||name==="shipment-orders"))return fixture("dispatch")
      if(live.has(name))return fixture(shell?"shell":"table")
    })
    if(!shell)build.onResolve({filter:/^(?:@\/ui\/shell\/Shell|\.\/Shell)$/},()=>fixture("table"))
  }}
}
