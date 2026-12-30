import assert from "node:assert/strict"
import { test } from "node:test"
import { optionLimits } from "./option-limits"

const count = (data: object, disabled = {}) => optionLimits({ data: { shop_cd: "X", ...data }, disabled }).length

test("옥션·지마켓은 카테고리가 막았을 때만 알린다", () => {
  assert.equal(/카테고리/.test(optionLimits({ data: { shop_cd: "A001", pa_shop_cd: "A001", std_ol_yn: 1 }, disabled: { esm_opt: true } })[0]), true)
  assert.equal(count({ pa_shop_cd: "A006", std_ol_yn: 1 }, { esm_opt: false }), 0)
})

test("마스터 저장으로 옵션이 바뀌지 않는 상품을 알린다", () => {
  assert.equal(/마스터상품/.test(optionLimits({ data: { shop_cd: "B378", pa_shop_cd: "B378", std_ol_yn: 1 } })[0]), true)
  assert.equal(count({ pa_shop_cd: "A524", std_ol_yn: 0 }), 1)
  assert.equal(count({ pa_shop_cd: "A077", std_ol_yn: 0 }), 0)
  assert.equal(count({ shop_cd: "Z000", pa_shop_cd: "Z000" }), 0)
})
