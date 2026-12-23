import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { syncDir } from "./sync-dir.mjs"

test("새 빌드와 같게 맞추고 남은 시험 파일은 지운다", () => {
  const dir = mkdtempSync(join(tmpdir(), "whui-sync-"))
  try {
    const from = join(dir, "from")
    const to = join(dir, "to")
    mkdirSync(join(from, "fonts"), { recursive: true })
    mkdirSync(join(to, "_h"), { recursive: true })
    writeFileSync(join(from, "content.js"), "new")
    writeFileSync(join(from, "fonts", "a.woff2"), "a")
    writeFileSync(join(to, "content.js"), "old")
    writeFileSync(join(to, "_h", "index.html"), "x")
    syncDir(from, to)
    assert.deepEqual(readdirSync(to).sort(), ["content.js", "fonts"])
    assert.equal(readFileSync(join(to, "content.js"), "utf8"), "new")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
