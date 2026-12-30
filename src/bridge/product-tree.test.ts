import { test } from "node:test"
import assert from "node:assert/strict"
import { productTree, visibleProducts } from "./product-tree"
import { ErpGrid, type ErpRow } from "./erp-grid"

function row(uid:string, sale_no:number, shop_cd:string, sale_status="판매중") {
  return {uid,isSelected:false,entity:{sale_no,shop_cd,sale_status,shop_sale_no:uid}} as ErpRow
}

test("마스터를 켜고 끌 때 접힌 하위 상품을 포함하고 다른 묶음과 개별 선택을 보존한다", () => {
  const rows = [row("a", 1, "A"), row("m", 1, "Z000"), row("b", 1, "B"), row("c", 2, "A")]
  const find = (entity: ErpRow["entity"]) => rows.find(r => r.entity === entity)!
  const selection = {
    toggleRowSelection(entity: ErpRow["entity"]) {
      const target = find(entity)
      target.isSelected = !target.isSelected
    },
    selectRow(entity: ErpRow["entity"]) { find(entity).isSelected = true },
  }
  const grid: ErpGrid = Object.create(ErpGrid.prototype, {
    grid: { value: { api: { selection } } },
    productQuery: { value: {} },
    businessRows: { value: () => rows },
    apply: { value: (fn: () => void) => fn() },
  })
  const selected = () => rows.filter(r => r.isSelected).map(r => r.uid)
  const [head] = visibleProducts(productTree(rows, "", "", false), new Set(["1"]))
  grid.toggleRow(rows[3])
  grid.toggleRow(rows[0])
  grid.toggleRow(head)
  assert.deepEqual(selected(), ["a", "m", "b", "c"])
  grid.toggleRow(rows[0])
  assert.deepEqual(selected(), ["m", "b", "c"])
  grid.toggleRow(head)
  assert.deepEqual(selected(), ["c"])
  grid.selectRows([head, rows[0]])
  assert.deepEqual(selected(), ["a", "m", "b", "c"])
})
test("마스터만 빼도 하위 상품의 선택은 남는다", () => {
  const rows = [row("m", 1, "Z000"), row("a", 1, "A"), row("n", 2, "Z000"), row("b", 2, "B")]
  rows.slice(0, 2).forEach(r => { r.isSelected = true })
  const selection = { toggleRowSelection(entity: ErpRow["entity"]) {
    const target = rows.find(r => r.entity === entity)!
    target.isSelected = !target.isSelected
  } }
  const grid: ErpGrid = Object.create(ErpGrid.prototype, {
    grid: { value: { api: { selection } } },
    businessRows: { value: () => rows },
    apply: { value: (fn: () => void) => fn() },
  })
  grid.deselectMasters()
  assert.deepEqual(rows.filter(r => r.isSelected).map(r => r.uid), ["a"])
})
test("이 행만 선택과 우클릭은 마스터상품의 하위 상품을 넣지 않는다", () => {
  const rows = [row("m", 1, "Z000"), row("a", 1, "A"), row("b", 1, "B")]
  const find = (entity: ErpRow["entity"]) => rows.find(r => r.entity === entity)!
  const clearSelectedRows = () => rows.forEach(r => { r.isSelected = false })
  const selection = { clearSelectedRows, selectRow(entity: ErpRow["entity"]) { find(entity).isSelected = true } }
  const element = () => ({ setAttribute() {}, style: {}, appendChild() {}, remove() {}, dispatchEvent: () => {
    // ERP 처리기: 우클릭한 행을 선택에 더하고 메뉴를 만든다.
    rows[0].isSelected = true
    appScope.contextMenu = []
  } })
  const appScope: { contextMenu?: unknown[] } = {}
  const host = { hasAttribute: () => false, parentElement: { firstElementChild: null as unknown }, appendChild() {} }
  host.parentElement.firstElementChild = host
  const grid: ErpGrid = Object.create(ErpGrid.prototype, {
    grid: { value: { rows, appScope, api: { selection } } },
    gridEl: { value: { querySelectorAll: () => [host], closest: () => null } },
    productQuery: { value: {} },
    businessRows: { value: () => rows },
    apply: { value: (fn: () => void) => fn() },
  })
  const selected = () => rows.filter(r => r.isSelected).map(r => r.uid)
  const saved = { document: globalThis.document, MouseEvent: globalThis.MouseEvent }
  Object.assign(globalThis, { document: { createElement: element }, MouseEvent: class {} })
  try {
    assert.equal(grid.beginContext(rows[0]), true)
    assert.deepEqual(grid.prepareContextMenu(rows[0]), [])
  } finally {
    Object.assign(globalThis, saved)
  }
  assert.deepEqual(selected(), ["m"])
  assert.equal(grid.contextOnly(), true)
  grid.endContext()
  assert.deepEqual(selected(), [])
  // 작업 중 선택이 달라졌으면 그대로 둔다.
  grid.beginContext(rows[1])
  rows[1].isSelected = rows[2].isSelected = true
  assert.equal(grid.contextOnly(), false)
  grid.endContext()
  assert.deepEqual(selected(), ["a", "b"])
  // 고른 행은 선택 전체가 대상이고, 고르지 않은 행은 막는다.
  assert.equal(grid.beginContext(rows[1]), true)
  assert.equal(grid.contextOnly(), false)
  assert.equal(grid.beginContext(rows[0]), false)
  assert.deepEqual(selected(), ["a", "b"])
  grid.selectOnly(rows[0])
  assert.deepEqual(selected(), ["m"])
})
test("마스터 우선, 검색 일치 하위 상품 우선, 접어도 원본 보존",()=>{
  const rows=[row("a",1,"A"),row("b",2,"Z000"),row("m",1,"Z000"),row("c",1,"B","품절")]
  const tree=productTree(rows,"c","shop_sale_no",true)
  assert.deepEqual(tree.ordered.map(r=>r.uid),["m","c","a","b"])
  assert.equal(tree.branches.get("m")?.summary,"품절 1 · 판매중 1")
  rows[0].isSelected = true
  assert.equal(tree.branches.get("m")?.selected, 1)
  assert.deepEqual(visibleProducts(tree,new Set(tree.ids)).map(r=>r.uid),["m","b"])
  assert.deepEqual(rows.map(r=>r.uid),["a","b","m","c"])
})
test("상위 행이 없거나 중복되면 원본 순서와 개별 행을 유지",()=>{
  const rows=[row("a",1,"A"),row("b",2,"Z000"),row("c",2,"Z000"),row("d",2,"B")]
  const tree=productTree(rows,"","",false)
  assert.deepEqual(tree.ids,[])
  assert.deepEqual(tree.ordered,rows)
})

test("상품 띠는 단독 상품도 세고 한 묶음은 같은 면을 유지한다", () => {
  const rows = [row("a", 1, "Z000"), row("b", 2, "A"), row("m", 2, "Z000"), row("c", 3, "A"), row("d", 4, "B")]
  const tree = productTree(rows, "", "", false)
  assert.deepEqual(tree.alternate, new Set(["b", "m", "d"]))
  assert.deepEqual(tree.ids, ["2"])
})
