import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

// docs/design-tokens.md 「대비」. 글자는 4.5:1, 포커스 선은 3:1 이상이어야 한다.
const app = readFileSync("src/styles/app.css", "utf8")
const host = app.slice(app.indexOf(":host {"), app.indexOf("@theme {"))

function luminance(name: string) {
  const hex = host.match(new RegExp(`^\\s*--${name}:\\s*#([\\da-f]{6});`, "mi"))?.[1]
  assert(hex, `--${name}은 여섯 자리 hex여야 한다`)
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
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
  atLeast(4.5, "sidebar-muted-foreground", ["sidebar", "sidebar-panel", "sidebar-panel-hover"])
})

test("색조 글자는 자기 면과 흰 바탕에서 읽힌다", () => {
  for (const tone of ["success", "danger", "warning", "info", "violet"]) atLeast(4.5, `${tone}-fg`, ["background", `${tone}-bg`, `${tone}-fill`])
  for (const tone of ["neutral", "memo-open", "corp-1", "corp-2", "corp-3", "corp-4", "corp-5"]) atLeast(4.5, `${tone}-fg`, ["background", `${tone}-fill`])
  atLeast(4.5, "destructive-foreground", ["destructive", "destructive-hover"])
  for (const tone of ["warning", "danger"]) atLeast(4.5, `${tone}-fg`, ["field", "field-hover", "panel-field", "panel-field-hover"])
})

test("단독 메모 아이콘은 선택한 현재 행과 그 위 버튼에서도 알아볼 수 있다", () => {
  for (const icon of ["memo-open-fg", "danger-fg", "neutral-fg"]) {
    atLeast(3, icon, ["background", "panel", "row-stripe", "row-current", "row-selected", "row-selected-hover", "row-selected-strong"])
  }
})

test("포커스 선은 놓이는 면과 구분된다", () => {
  atLeast(3, "ring", ["background", "panel", "field", "panel-field", "field-hover", "panel-field-hover", "row-current", "row-selected", "row-selected-hover", "row-selected-strong", "danger-bg", "edited"])
  // 검은 선택 면(face-selected)과 고른 칩의 밝은 선
  atLeast(3, "secondary", ["primary", "selected-hover"])
})
