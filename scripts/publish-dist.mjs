// 크롬이 불러오는 dist/를 현재 커밋(HEAD)의 내용으로 맞춘다. npm run build와 dev의 커밋·병합 훅이 실행한다.
// 작업 폴더가 아니라 커밋을 임시 폴더에 꺼내 빌드하므로, 다른 작업의 미커밋 변경이나 시험 파일이 섞이지 않는다.
// 빌드가 실패하면 기존 dist/를 그대로 둔다.
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, statSync, symlinkSync, unlinkSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { syncDir } from "./sync-dir.mjs"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const lock = join(root, "node_modules", ".cache", "whui-dist.lock")

// 훅 안에서는 Git이 GIT_DIR, GIT_INDEX_FILE 등을 넘긴다. 커밋 중인 색인을 건드리지 않게 모두 뺀다.
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k)))
const git = (args, extra = {}) => execFileSync("git", args, { cwd: root, encoding: "utf8", env: { ...env, ...extra } }).trim()
const head = () => git(["rev-parse", "HEAD"])

function publish(sha) {
  const tmp = mkdtempSync(join(tmpdir(), "whui-dist-"))
  const snapshot = join(tmp, "src")
  const modules = join(snapshot, "node_modules")
  let linked = false
  try {
    mkdirSync(snapshot)
    const index = { GIT_INDEX_FILE: join(tmp, "index") }
    git(["read-tree", sha], index)
    git(["checkout-index", "--all", `--prefix=${snapshot.replaceAll("\\", "/")}/`], index)
    symlinkSync(join(root, "node_modules"), modules, "junction")
    linked = true
    execFileSync(process.execPath, [join(snapshot, "scripts", "build.mjs"), ...process.argv.slice(2)], { stdio: "inherit", cwd: snapshot, env })
    syncDir(join(snapshot, "dist"), join(root, "dist"))
  } finally {
    // 연결을 먼저 끊어야 공유하는 node_modules가 함께 지워지지 않는다.
    if (linked) unlinkSync(modules)
    rmSync(tmp, { recursive: true, force: true })
  }
}

// 커밋이 잇따르면 한 번에 하나씩 빌드한다. 중간에 꺼져 남은 잠금은 2분 뒤 무시한다.
async function acquire() {
  mkdirSync(dirname(lock), { recursive: true })
  for (;;) {
    try {
      return mkdirSync(lock)
    } catch (e) {
      if (e.code !== "EEXIST") throw e
    }
    const age = Date.now() - (statSync(lock, { throwIfNoEntry: false })?.mtimeMs ?? Date.now())
    if (age > 120_000) rmSync(lock, { recursive: true, force: true })
    else await new Promise((r) => setTimeout(r, 200))
  }
}

await acquire()
try {
  let sha
  do {
    sha = head()
    publish(sha)
  } while (head() !== sha)
  console.log(`dist/ = ${git(["log", "-1", "--format=%h %s", sha])}`)
  if (git(["status", "--porcelain", "--untracked-files=no"])) console.log("커밋하지 않은 변경은 dist/에 넣지 않았습니다. 커밋하면 자동으로 반영됩니다.")
} catch (e) {
  console.error(`\n빌드 실패: dist/는 이전 내용 그대로입니다. 고친 뒤 다시 커밋하거나 npm run build를 실행하세요.\n${e.message}`)
  process.exitCode = 1
} finally {
  rmSync(lock, { recursive: true, force: true })
}
