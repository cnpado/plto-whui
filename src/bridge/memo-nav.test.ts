import { test } from "node:test"
import assert from "node:assert/strict"
import { destinationQuery } from "./memo-nav"

test("주문 메모는 전체 주문 조회에서 앞 주문번호와 수집일로 찾는다",()=>{
  assert.deepEqual(destinationQuery({kind:"order",number:"13105004119820 766149817843728",ordered:"2026-12-21"}),
    {state:"main.order_shipment_integrated_list",search_key:"shop_ord_no",search_word:"13105004119820",date_type:"wdate",sdate:"2026-12-21"})
  assert.equal(destinationQuery({kind:"order",number:"A-1"})?.sdate,"2001-01-01")
  assert.equal(destinationQuery({kind:"claim",number:"A-1"})?.state,"main.order_shipment_claim_list")
  assert.equal(destinationQuery({kind:"order",number:" "}),null)
})

test("상품 메모는 쇼핑몰 상품코드, 판매자관리코드, SKU코드 순으로 찾는다",()=>{
  assert.deepEqual(destinationQuery({kind:"product",code:"ol_shop_no",saleNo:"6969495208",saleCode:"ms-1"}),
    {state:"main.online_product_list",search_key:"shop_sale_no",search_word:"6969495208",date_type:"wdate",sdate:"2000-01-01"})
  assert.equal(destinationQuery({kind:"product",code:"ol_shop_no",saleCode:"ms-1"})?.search_key,"c_sale_cd")
  assert.deepEqual(destinationQuery({kind:"product",code:"prod_no",saleCode:"SKU1"})?.state,"main.prod_product_list")
  assert.equal(destinationQuery({kind:"product",code:"prod_no"}),null)
})
