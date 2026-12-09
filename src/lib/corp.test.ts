/* 법인 색인 시험. 값은 모두 지어낸 것이다. */
import assert from "node:assert/strict"
import { test } from "node:test"

import { CORP_TONES, corpGroups, corpTone, parseNick, pickedCorps, sortCorps } from "./corp"

test("별칭 맨 앞 #법인명을 법인으로 떼어 낸다", () => {
  assert.deepEqual(parseNick("#에이상사 메인"), { corp: "에이상사", alias: "메인" })
  assert.deepEqual(parseNick("  #에이상사   로켓 배송 "), { corp: "에이상사", alias: "로켓 배송" })
  assert.deepEqual(parseNick("#비상회"), { corp: "비상회", alias: "" })
  assert.deepEqual(parseNick("메인 #에이상사"), { corp: null, alias: "메인 #에이상사" })
  assert.deepEqual(parseNick("# 메인"), { corp: null, alias: "# 메인" })
  assert.deepEqual(parseNick(null), { corp: null, alias: "" })
})

test("법인 색은 가나다순 자리로 주고, 다섯을 넘으면 다시 처음부터 쓴다", () => {
  const known = sortCorps(["비상회", "에이상사", "가나물산", "비상회"])
  assert.deepEqual(known, ["가나물산", "비상회", "에이상사"])
  assert.equal(corpTone("가나물산", known), 0)
  assert.equal(corpTone("에이상사", known), 2)
  const many = ["가", "나", "다", "라", "마", "바"]
  assert.equal(corpTone("바", many), 5 % CORP_TONES)
  const t = corpTone("목록에없음", known)
  assert(t >= 0 && t < CORP_TONES)
  assert.equal(corpTone("목록에없음", known), t)
})

const opts = [
  { value: "s1", corp: "에이상사" },
  { value: "s2" },
  { value: "s3", corp: "비상회" },
  { value: "s4", corp: "에이상사" },
]

test("법인(가나다순) → 법인 없음 순으로 묶고, 법인이 없으면 묶지 않는다", () => {
  const g = corpGroups(opts)!
  assert.deepEqual(
    g.map((x) => [x.corp, x.options.map((o) => o.value)]),
    [
      ["비상회", ["s3"]],
      ["에이상사", ["s1", "s4"]],
      [null, ["s2"]],
    ],
  )
  assert.equal(corpGroups([{ value: "a" }, { value: "b" }]), null)
})

test("고른 계정이 법인 단위로 딱 떨어질 때만 법인으로 요약한다", () => {
  assert.deepEqual(pickedCorps(opts, ["s1", "s4"]), ["에이상사"])
  assert.deepEqual(pickedCorps(opts, ["s4", "s1", "s3"]), ["비상회", "에이상사"])
  assert.equal(pickedCorps(opts, ["s1"]), null)
  assert.equal(pickedCorps(opts, ["s1", "s4", "s2"]), null)
  assert.equal(pickedCorps(opts, []), null)
})
