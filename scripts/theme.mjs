import { readFileSync } from "node:fs"

// 원본 CSS는 Shadow DOM 바깥에 있어 :host 변수를 상속하지 않는다.
// 빌드할 때 같은 선언을 풀어 원본 CSS, 가상 표의 픽셀 계산, 예시와 시험에 넘긴다.
export function readTheme(source = readFileSync(new URL("../src/styles/app.css", import.meta.url), "utf8")) {
  const raw = new Map()
  for (const [, block] of source.replace(/\/\*[^]*?\*\//g, "").matchAll(/^(?::host|@theme(?: inline)?)\s*\{([^}]+)}/gm)) {
    for (const [, name, value] of block.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
      if (name.startsWith("color-") || name.startsWith("shadow-")) continue
      if (raw.has(name)) throw Error("중복 토큰 " + name)
      raw.set(name, value.trim())
    }
  }
  const values = {}
  const get = (name, seen = []) => {
    if (Object.hasOwn(values, name)) return values[name]
    if (seen.includes(name) || !raw.has(name)) throw Error("잘못된 토큰 참조 " + [...seen, name].join(" → "))
    const value = raw.get(name).replace(/var\(--([\w-]+)\)/g, (_, key) => get(key, [...seen, name]))
      .replace(/(-?\d*\.?\d+)rem\b/g, (_, n) => Number(n) * 16 + "px")
      .replace(/^calc\((\d+)px ([+-]) (\d+)px\)$/, (_, a, op, b) => (op === "+" ? +a + +b : a - b) + "px")
    values[name] = value
    return value
  }
  for (const name of raw.keys()) get(name)
  return values
}

export const themePlugin = {
  name: "whui-theme",
  setup(build) {
    build.onResolve({filter:/^virtual:theme$/}, () => ({path:"theme", namespace:"whui"}))
    build.onLoad({filter:/^theme$/, namespace:"whui"}, () => ({contents:JSON.stringify(readTheme()), loader:"json"}))
  },
}
