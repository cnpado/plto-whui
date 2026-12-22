import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { nativeColors, overlayCss } from "./overlays"

const app = readFileSync("src/styles/app.css", "utf8")
const token = (name: string) => app.match(new RegExp(`^\\s*--${name}:\\s*([^;]+);`, "m"))?.[1].trim()
const same = (v?: string) => v?.toLowerCase().replace(/^#([\da-f])([\da-f])([\da-f])$/, "#$1$1$2$2$3$3")

test("문서 쪽 색 상수는 app.css 토큰과 같다", () => {
  const map = {
    background: "background", fg: "foreground", muted: "muted-foreground", subtle: "subtle-foreground", text: "neutral-fg",
    border: "border", input: "input", field: "field", fieldHover: "field-hover", accent: "accent", overlay: "overlay",
    success: "success", danger: "danger", dangerFg: "danger-fg", dangerBg: "danger-bg", warning: "warning", elev2: "elev-2", elev3: "elev-3",
    info: "info", infoFg: "info-fg", infoBg: "info-bg", infoLine: "info-line",
  } as const
  for (const [key, name] of Object.entries(map)) {
    assert(token(name), `app.css에 --${name}이 없다`)
    assert.equal(same(nativeColors[key as keyof typeof map]), same(token(name)), `${key} ↔ --${name}`)
  }
})

test("문서 쪽 스타일은 정한 색과 모서리만 쓴다", () => {
  const css = overlayCss("html").replace(/url\("[^"]*"\)/g, "")
  const allowed = new Set(Object.values(nativeColors).map(same))
  for (const [hex] of css.matchAll(/#[\da-f]{3,8}\b(?=[^{}]*[;}])/gi)) assert(allowed.has(same(hex)), `직접 지정한 색 ${hex}`)
  // 5px는 고르기 묶음의 안쪽 칸(toggle-group), 7px는 8px 표에서 테두리를 뺀 안쪽 모서리다.
  const radii = new Set(["0", "4px", "5px", "6px", "7px", "8px", "50%"])
  for (const [, value] of css.matchAll(/border(?:-(?:top|bottom)-(?:left|right))?-radius:\s*([^;}!]+)/g)) {
    for (const v of value.trim().split(/\s+/)) assert(radii.has(v), `정하지 않은 모서리 ${value}`)
  }
})
