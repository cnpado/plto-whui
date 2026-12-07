// 화면 코드가 디자인 토큰만 쓰는지 검사한다(docs/design-tokens.md).
// 팔레트 이름(zinc-500, blue-600 …), Tailwind 기본 글자 크기(text-sm …), 임의 글자 크기(text-[13px])를 찾는다.
import { readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const dirs = ["src/ui", "src/components"]

const PALETTE = "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose"
const rules = [
  { re: new RegExp(`\\b(?:bg|text|border|ring|outline|fill|stroke|divide|from|via|to|shadow|decoration|caret|accent)-(?:${PALETTE})-\\d{2,3}\\b`, "g"), why: "팔레트 색 대신 역할 토큰" },
  { re: new RegExp(`--color-(?:${PALETTE})-\\d{2,3}\\b`, "g"), why: "팔레트 색 변수 대신 역할 토큰" },
  { re: /\b(?:bg|text|border|ring)-(?:white|black)\b/g, why: "white/black 대신 역할 토큰" },
  { re: /\btext-(?:xs|sm|base|lg|xl|[2-9]xl)\b/g, why: "글자 단계(text-caption·label·table·body·title)" },
  { re: /\btext-\[\d+(?:\.\d+)?px\]/g, why: "임의 글자 크기 대신 글자 단계" },
  { re: /\btracking-\[[^\]]+\]/g, why: "자간은 글자 단계에 포함" },
  { re: /(?<![-\w])shadow(?:-(?:2xs|xs|sm|md|lg|xl|2xl))?(?![-\w[])/g, why: "그림자를 쓰지 않음(테두리로 구분)" },
  { re: /(?<![-\w])shadow-\[(?!inset)[^\]]+\]/g, why: "그림자를 쓰지 않음(안쪽 선 표시만 inset 허용)" },
]

function* files(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) yield* files(p)
    else if (/\.tsx?$/.test(n)) yield p
  }
}

let count = 0
for (const d of dirs) {
  for (const f of files(join(root, d))) {
    readFileSync(f, "utf8")
      .split("\n")
      .forEach((line, i) => {
        for (const { re, why } of rules) {
          for (const m of line.matchAll(re)) {
            count++
            console.log(`${relative(root, f)}:${i + 1}  ${m[0]}  → ${why}`)
          }
        }
      })
  }
}
if (count) {
  console.log(`\n토큰 규칙 위반 ${count}건`)
  process.exit(1)
}
console.log("토큰 규칙 위반 없음")
