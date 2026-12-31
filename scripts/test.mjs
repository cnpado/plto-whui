// 시험: src 아래 *.test.ts를 esbuild로 묶어 Node 내장 시험기(node --test)로 돌린다. ERP·브라우저 없이 도는 모의 시험만 둔다.
import { execFileSync } from "node:child_process"
import { mkdirSync, readdirSync, rmSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import * as esbuild from "esbuild"
import { themePlugin } from "./theme.mjs"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const out = join(root, "node_modules", ".cache", "whui-test")
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })

const tests = readdirSync(join(root, "src"), { recursive: true })
  .map(String)
  .filter((f) => /\.test\.tsx?$/.test(f))
  .map((f) => join(root, "src", f))
if (!tests.length) {
  console.log("시험 파일이 없습니다.")
  process.exit(0)
}

const outFiles = tests.map((f) => join(out, relative(join(root, "src"), f).replace(/[\\/]/g, "__").replace(/\.tsx?$/, ".mjs")))
await Promise.all(
  tests.map((f, i) =>
    esbuild.build({
      entryPoints: [f],
      outfile: outFiles[i],
      bundle: true,
      plugins: [themePlugin],
      platform: "node",
      format: "esm",
      target: "node22",
      tsconfig: join(root, "tsconfig.json"),
      logLevel: "warning",
    }),
  ),
)

try {
  execFileSync(process.execPath, ["--test", "scripts/design-check.test.mjs", ...outFiles], { stdio: "inherit", cwd: root })
} catch {
  process.exit(1)
}
