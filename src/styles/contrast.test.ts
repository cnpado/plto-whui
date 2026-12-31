import assert from "node:assert/strict"
import theme from "virtual:theme"
import { test } from "node:test"

// docs/design-tokens.md 「대비」. 글자는 4.5:1, 포커스 선은 3:1 이상이어야 한다.
function rgb(name: string) {
  const hex = theme[name]?.match(/^#([\da-f]{6})$/i)?.[1]
  assert(hex, `--${name}은 여섯 자리 hex여야 한다`)
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
}

/** 이름이 「배지 면@줄 면」이면 투명한 배지를 그 줄 위에 얹은 색이다. */
function luminance(name: string) {
  const [face, row] = name.split("@")
  let channels: number[]
  if (row) {
    const tint = theme[face]?.match(/^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/)?.slice(1).map(Number)
    assert(tint, `--${face}은 rgb(빨강 초록 파랑 / 투명도)여야 한다`)
    channels = rgb(row).map((v, i) => tint[i] * tint[3] + v * (1 - tint[3]))
  } else channels = rgb(face)
  const [r, g, b] = channels.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function atLeast(limit: number, front: string, backs: string[]) {
  for (const back of backs) {
    const [light, dark] = [luminance(front), luminance(back)].sort((a, b) => b - a)
    const ratio = (light + 0.05) / (dark + 0.05)
    assert(ratio >= limit, `--${front} / --${back} 대비 ${ratio.toFixed(2)} < ${limit}`)
  }
}

test("보조 글자는 평소 놓이는 면에서 읽힌다", () => {
  atLeast(4.5, "muted-foreground", ["background", "panel", "field", "field-hover", "panel-field", "panel-field-hover", "row-stripe", "row-hover", "row-group-hover"])
  // 지금 보는 줄과 고른 줄은 보조 글자를 neutral-fg로 바꾼다.
  atLeast(4.5, "neutral-fg", ["row-current", "row-selected", "row-selected-hover", "row-selected-strong"])
  atLeast(4.5, "selected-foreground-muted", ["primary", "selected-hover"])
  atLeast(4.5, "sidebar-muted-foreground", ["sidebar", "sidebar-hover", "sidebar-panel", "sidebar-panel-hover"])
  // 업무 탭 줄(face-bar): 이름과 건수, 급한 숫자, 연결 문제 아이콘
  for (const front of ["sidebar-foreground", "sidebar-danger-fg", "warning"]) atLeast(4.5, front, ["sidebar", "sidebar-hover", "sidebar-panel", "sidebar-panel-hover"])
  for (const front of ["sidebar-active-foreground", "selected-foreground-muted", "danger-line", "warning"]) atLeast(4.5, front, ["sidebar-active"])
  for (const front of ["sidebar-active-foreground", "selected-foreground-muted", "danger-line"]) atLeast(4.5, front, ["sidebar-active-hover"])
})

test("어두운 면은 바탕, 올림, 고름 순으로 밝아진다", () => {
  for (const steps of [["sidebar", "sidebar-hover", "sidebar-active", "sidebar-active-hover"], ["sidebar-panel", "sidebar-panel-hover", "sidebar-active"]]) {
    steps.slice(1).forEach((name, i) => assert(luminance(name) > luminance(steps[i]), `--${name}은 --${steps[i]}보다 밝아야 한다`))
  }
})

test("색조 글자는 자기 면과 흰 바탕에서 읽힌다", () => {
  for (const tone of ["success", "danger", "warning", "info", "violet"]) atLeast(4.5, `${tone}-fg`, ["background", `${tone}-bg`])
  atLeast(4.5, "primary-foreground", ["destructive", "destructive-hover"])
  for (const tone of ["warning", "danger"]) atLeast(4.5, `${tone}-fg`, ["field", "field-hover", "panel-field", "panel-field-hover"])
})

test("투명한 배지의 글자는 어느 줄에 놓여도 읽힌다", () => {
  const on = (tone: string, rows: string[]) => rows.map((row) => `${tone}-fill@${row}`)
  for (const tone of ["success", "danger", "warning", "violet", "neutral", "memo-open", "corp-1", "corp-2", "corp-3", "corp-4", "corp-5"]) {
    atLeast(4.5, `${tone}-fg`, on(tone, ["background", "panel", "row-stripe", "row-group-hover", "danger-bg", "danger-bg-hover"]))
    // 지금 보는 줄(face-current)과 고른 줄(face-picked)
    atLeast(4.5, `${tone}-fg-deep`, on(tone, ["row-current", "row-selected", "row-selected-hover"]))
  }
  atLeast(4.5, "info-fg", on("info", ["background", "row-group-hover", "row-current", "row-selected", "row-selected-hover"]))
})

test("단독 메모 아이콘은 선택한 현재 행과 그 위 버튼에서도 알아볼 수 있다", () => {
  for (const icon of ["memo-open-fg", "danger-fg", "neutral-fg"]) {
    atLeast(3, icon, ["background", "panel", "row-stripe", "row-current", "row-selected", "row-selected-hover", "row-selected-strong"])
  }
})

test("포커스 선은 놓이는 면과 구분된다", () => {
  atLeast(3, "ring", ["background", "panel", "field", "panel-field", "field-hover", "panel-field-hover", "row-current", "row-selected", "row-selected-hover", "row-selected-strong", "danger-bg", "edited"])
  // 검은 선택 면(face-selected)과 고른 칩의 밝은 선
  atLeast(3, "field-base", ["primary", "selected-hover", "sidebar", "sidebar-hover", "sidebar-panel", "sidebar-panel-hover", "sidebar-active", "sidebar-active-hover"])
})
