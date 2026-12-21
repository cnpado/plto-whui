import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { deepStrictEqual } from "node:assert"

const file = "src/lib/changelog.ts"
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim()

// PR 코드를 실행하지 않고 두 버전에서 문자열로 작성된 안내 항목만 읽는다.
function entries(source) {
  const json = source.match(/^export const changes = (\[[\s\S]*?^\])/m)?.[1]
  if (!json) throw Error("changes 배열을 찾을 수 없습니다.")
  const ids = new Set()
  return JSON.parse(json).map(({ id, title, body }) => {
    if (![id, title, body].every(v => typeof v === "string" && v.trim() && !/[\r\n]/.test(v))) {
      throw Error("id, title, body에 한 줄 문자열을 입력하세요.")
    }
    if (ids.has(id)) throw Error("중복된 변경 ID " + id)
    ids.add(id)
    return [id, title, body]
  })
}

const check = process.argv.includes("--check")
const pr = check && JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8")).pull_request
const base = pr ? pr.base.sha : git("merge-base", process.env.CHANGELOG_BASE || "origin/main", "HEAD")
const previous = git("ls-tree", "--name-only", base, "--", file)
  ? entries(git("show", base + ":" + file)) : []
const current = entries(readFileSync(file, "utf8"))
const count = current.length - previous.length
deepStrictEqual(current.slice(count), previous, "기존 변경 내역과 순서를 유지하고 새 항목을 맨 앞에 추가하세요.")

const lines = current.slice(0, count).map(([, title, body]) => "- **" + title + "** " + body)
const heading = "## 사용자 변경 사항"
console.log(heading + "\n\n" + (lines.join("\n") || "없음 - 사유를 입력하세요"))
if (check) {
  const sections = (pr.body ?? "").replace(/\r\n/g, "\n").replace(/<!--[\s\S]*?-->/g, "").split(/^## /m)
  const notes = sections.slice(1).filter(s => s.startsWith("사용자 변경 사항\n"))
  const text = notes[0]?.split("\n").slice(1).join("\n").trim() ?? ""
  const valid = count ? text === lines.join("\n") : /^없음 - \S.+$/.test(text) && text !== "없음 - 사유를 입력하세요"
  if (notes.length !== 1 || !valid) {
    throw Error("PR 본문의 사용자 변경 사항을 위 출력과 맞추세요. 새 항목이 없다면 생략 사유를 작성하세요.")
  }
}
