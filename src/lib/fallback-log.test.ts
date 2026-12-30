import { test } from "node:test"
import assert from "node:assert/strict"
import { actionLabel, cleanLabel, cleanNote, fallbackFeedback, shouldAsk } from "./fallback-log"

const el = (tagName: string, attrs: Record<string, string> = {}, text = "") => ({
  tagName, id: attrs.id ?? "", textContent: text,
  classList: { contains: (c: string) => (attrs.class ?? "").split(" ").includes(c) },
  getAttribute: (n: string) => attrs[n] ?? null,
})
const table = el("DIV", { class: "whui-table-host" })

test("새 화면 밖을 누르면 남기지 않는다", () => {
  assert.equal(actionLabel([el("BUTTON", {}, "조회"), el("BODY")]), null)
})

test("버튼은 aria-label을 먼저, 없으면 글자를 남긴다", () => {
  assert.equal(actionLabel([el("SPAN"), el("BUTTON", { "aria-label": "새로고침" }, "x"), table]), "새로고침")
  assert.equal(actionLabel([el("DIV", { role: "menuitem" }, "  송장   출력 "), table]), "송장 출력")
  assert.equal(actionLabel([el("BUTTON", {}, "원래 표"), el("DIV", { id: "whui-frame" })]), "원래 표")
})

test("표 행과 개인 정보 영역은 내용 대신 자리 이름만 남긴다", () => {
  assert.equal(actionLabel([el("BUTTON", {}, "홍길동"), el("TD"), el("TR"), table]), "표")
  assert.equal(actionLabel([el("BUTTON", {}, "서울시 강남구"), el("ASIDE", { "data-whui-area": "주문 상세" }), table]), "주문 상세")
  assert.equal(actionLabel([el("BUTTON", {}, "김철수 010-1234-5678"), el("DIV", { "data-whui-area": "공동 메모" }), el("DIV", { id: "whui-shell" })]), "공동 메모")
})

test("숫자는 가리고 길이를 줄인다", () => {
  assert.equal(cleanLabel("주문 20261218-0001 보기"), "주문 # 보기")
  assert.equal(cleanNote("010-1234-5678 고객 주소 수정이 안 돼요"), "# 고객 주소 수정이 안 돼요")
  assert.equal(cleanLabel("가".repeat(40)).length, 24)
})

test("같은 화면은 하루 한 번만 묻는다", () => {
  assert.equal(shouldAsk({}, "main.order", "2026-12-18"), true)
  assert.equal(shouldAsk({ "main.order": "2026-12-18" }, "main.order", "2026-12-18"), false)
  assert.equal(shouldAsk({ "main.order": "2026-12-17" }, "main.order", "2026-12-18"), true)
})

test("의견 없이 전환할 때와 이유를 묻지 않은 전환에는 입력한 의견을 남기지 않는다", () => {
  assert.deepEqual(fallbackFeedback("skip", "보내지 않을 내용"), { reason: "skip" })
  assert.deepEqual(fallbackFeedback(undefined, "보내지 않을 내용"), {})
  assert.deepEqual(fallbackFeedback("hard", "  "), { reason: "hard" })
  assert.deepEqual(fallbackFeedback("error", " 오류 1234 "), { reason: "error", note: "오류 #" })
})

test("전환을 건너뛰면 직전 클릭 기록으로도 고른 이유가 새지 않는다", () => {
  const reason = el("BUTTON", {role: "radio"}, "찾기 어려워요")
  const area = el("DIV", {"data-whui-area": "화면 전환"})
  assert.equal(actionLabel([reason, area, table]), "화면 전환")
})
