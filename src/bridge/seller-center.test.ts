import { test } from "node:test"
import assert from "node:assert/strict"
import { sellerLookup, sellerKey } from "./seller-center"

test("로고와 ID가 같은 계정은 별칭을 대조하고 실제 쇼핑몰 코드로 구분한다", () => {
  const common = { shop_id: "demo", pa_shop_cd: "A077" }
  const first = { ...common, shop_cd: "1077", seller_nick: "#IP 메인" }
  const second = { ...common, shop_cd: "A077", seller_nick: "#KH 서브" }
  const list = [first, second]
  const lookup = sellerLookup(list)
  assert.equal(lookup("A077", "demo", "#IP 메인"), first)
  assert.equal(lookup("A077", "demo", "#KH 서브"), second)
  assert.equal(new Set(list.map(item => sellerKey(item.shop_cd, item.shop_id))).size, 2)
  assert.equal(lookup("A077", "demo", ""), undefined)
  assert.equal(sellerLookup([...list, first])("A077", "demo", "#IP 메인"), undefined)
  assert.equal(sellerLookup([...list, first, first])("A077", "demo", "#IP 메인"), undefined)
})
