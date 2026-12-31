import { test } from "node:test"
import assert from "node:assert/strict"
import theme from "virtual:theme"
import { cn } from "@/lib/utils"
import { dialog } from "@/styles/theme"
import { dialogWidth } from "@/ui/DialogFrame"
import { TABLE } from "@/lib/table-tokens"
import { buttonVariants } from "@/components/ui/button"
import { fieldControl } from "@/components/ui/input"
import { fieldTrigger } from "@/components/ui/field-trigger"

test("표 행과 머리, 글자 크기와 줄 높이를 바꾸지 않는다", () => {
  assert.deepEqual([TABLE.headHeight, TABLE.rowHeight, theme["text-table"], theme["text-table--line-height"]], [36, 36, "13px", "20px"])
})

test("버튼·입력·선택 크기와 인라인 예외는 한 곳에서 정한다", () => {
  for (const [size, token, height] of [["default", "control", 32], ["sm", "compact", 28], ["xs", "cell", 24]] as const) {
    assert.equal(theme["spacing-" + token], height + "px")
    assert(buttonVariants({size}).split(" ").includes("h-" + token))
    if (size === "xs") continue
    for (const input of [fieldControl, fieldTrigger]) assert(input(size === "sm").split(" ").includes("h-" + token))
  }
  assert(buttonVariants({size:"icon-inline"}).includes("size-5"))
})

test("이름이 붙은 간격과 폭도 중복되는 유틸리티를 남기지 않는다", () => {
  assert.equal(cn("h-8 gap-4 px-3", "h-compact gap-related px-window"), "h-compact gap-related px-window")
  assert.equal(cn("p-window w-dialog-task", "p-panel w-full"), "p-panel w-full")
  assert.equal(cn("size-control", "size-6"), "size-6")
  assert.equal(cn("h-control", "h-auto min-h-control"), "h-auto min-h-control")
})
test("새 창과 원본 창은 같은 다섯 단계의 폭을 사용한다", () => {
  assert.deepEqual(Object.values(dialog), ["480px", "600px", "840px", "1280px", "1440px"])
  for (const [role, name] of Object.entries(dialogWidth)) {
    assert.equal(theme[name.replace("w-", "spacing-")], dialog[role as keyof typeof dialog])
  }
})

test("뒤에 온 글자 역할이 앞의 역할·크기·굵기를 대신하고 따로 준 색과 굵기는 남는다", () => {
  assert.equal(cn("type-badge", "type-status"), "type-status")
  assert.equal(cn("text-table", "font-medium", "type-help"), "type-help")
  assert.equal(cn("type-table text-muted-foreground", "font-semibold"), "type-table text-muted-foreground font-semibold")
  assert.equal(cn(buttonVariants({ size: "sm" }), "type-help").match(/type-\S+|font-\S+/g)?.join(" "), "type-help")
})
