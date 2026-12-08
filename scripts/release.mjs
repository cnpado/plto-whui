// 사내 배포: 버전을 올려 빌드하고 배포 폴더(다른 PC가 읽는 공유 폴더)에 올린다.
//
//   npm run release -- --to "D:\PlayautoUX-배포"     처음 한 번(폴더를 기억해 둔다, .release.local.json)
//   npm run release                                  다음부터
//   npm run release -- --no-bump                     버전을 올리지 않고 다시 올리기(설치 스크립트만 고쳤을 때 등)
//
// 배포 폴더 구성: extension\(확장 파일) · version.txt · 설치.cmd · 제거.cmd · install.ps1 · uninstall.ps1 · update.ps1 · update.vbs
// 각 PC의 업데이트 작업이 version.txt를 보고 extension\을 복사해 간다. 그래서 extension\의 manifest.json과 version.txt를 맨 마지막에 쓴다.
import { execFileSync } from "node:child_process"
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const localCfg = join(root, ".release.local.json")
const args = process.argv.slice(2)
const toArg = args.includes("--to") ? args[args.indexOf("--to") + 1] : null
const bump = !args.includes("--no-bump")

const saved = existsSync(localCfg) ? JSON.parse(readFileSync(localCfg, "utf8")).to : null
const to = toArg ? resolve(toArg) : saved
if (!to) {
  console.error('배포 폴더를 알려 주세요: npm run release -- --to "D:\\PlayautoUX-배포"')
  process.exit(1)
}
if (toArg) writeFileSync(localCfg, JSON.stringify({ to }, null, 2) + "\n")

// 1) 버전 올리기(마지막 자리 +1). src/manifest.json과 package.json을 같이 맞춘다.
const manifestPath = join(root, "src", "manifest.json")
let manifestText = readFileSync(manifestPath, "utf8")
const current = JSON.parse(manifestText).version
let version = current
if (bump) {
  const parts = current.split(".").map(Number)
  parts[parts.length - 1] += 1
  version = parts.join(".")
  manifestText = manifestText.replace(`"version": "${current}"`, `"version": "${version}"`)
  writeFileSync(manifestPath, manifestText)
  const pkgPath = join(root, "package.json")
  const pkg = readFileSync(pkgPath, "utf8")
  writeFileSync(pkgPath, pkg.replace(/"version": "[^"]+"/, `"version": "${version}"`))
}

// 2) 빌드
execFileSync(process.execPath, [join(root, "scripts", "build.mjs")], { stdio: "inherit", cwd: root })

// 3) 확장 파일: manifest.json을 뺀 나머지를 먼저 맞추고(없어진 파일은 지움), manifest.json은 마지막에.
const dist = join(root, "dist")
const extOut = join(to, "extension")
mkdirSync(extOut, { recursive: true })
const list = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? list(p) : [p]
  })
const wanted = new Set(list(dist).map((p) => relative(dist, p)))
for (const rel of wanted) {
  if (rel === "manifest.json") continue
  mkdirSync(dirname(join(extOut, rel)), { recursive: true })
  copyFileSync(join(dist, rel), join(extOut, rel))
}
for (const p of list(extOut)) if (!wanted.has(relative(extOut, p))) rmSync(p)
copyFileSync(join(dist, "manifest.json"), join(extOut, "manifest.json"))

// 4) 설치·업데이트 스크립트
const deploy = join(root, "scripts", "deploy")
for (const f of readdirSync(deploy)) copyFileSync(join(deploy, f), join(to, f))

// 5) 마지막에 버전 표시(각 PC는 이것이 바뀌면 가져간다)
writeFileSync(join(to, "version.txt"), version + "\r\n")

console.log(`\n배포했습니다: ${version} → ${to}`)
console.log("각 PC는 5분 안에 받아 두고, 1분 안에 「업데이트가 있습니다」 알림을 띄웁니다. 누르면 적용되고 플토 탭이 새로고침됩니다.")
if (bump) console.log("src/manifest.json·package.json의 버전이 바뀌었습니다. 커밋해 두세요.")
