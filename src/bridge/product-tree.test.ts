import { test } from "node:test"
import assert from "node:assert/strict"
import { productTree, visibleProducts } from "./product-tree"
import type { ErpRow } from "./erp-grid"

function row(uid:string, sale_no:number, shop_cd:string, sale_status="판매중") {
  return {uid,isSelected:false,entity:{sale_no,shop_cd,sale_status,shop_sale_no:uid}} as ErpRow
}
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
