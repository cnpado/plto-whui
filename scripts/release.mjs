// 배포: 버전을 올려 빌드하고 공개 GitHub 저장소(빌드 파일만)에 릴리스로 올린다. 각 PC가 5분마다 최신 릴리스를 받아 간다.
//
//   npm run release              버전 마지막 자리 +1 → 빌드 → 릴리스 v<버전> 만들기
//   npm run release -- --no-bump 버전을 올리지 않고 지금 버전 릴리스의 파일만 바꾸기(설치 스크립트만 고쳤을 때 등)
//
// 릴리스 파일
//   plto-whui.zip  extension\(확장) · 설치.cmd · 제거.cmd · install.ps1 · uninstall.ps1 · update.ps1 · update.vbs · source.txt
//   version.txt    각 PC가 5분마다 이것만 받아 보고, 바뀌었으면 plto-whui.zip을 받는다
// 소스 코드는 올리지 않는다. 이 PC의 gh 로그인으로 올린다.
import { execFileSync } from "node:child_process"
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const REPO = "cnpado/plto-whui"
const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const bump = !process.argv.slice(2).includes("--no-bump")

// 0) 시작 전에 gh 로그인과 저장소를 확인한다(버전을 올린 뒤 실패하지 않게).
const gh = (...a) => execFileSync("gh", a, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })
try {
  gh("repo", "view", REPO, "--json", "name")
} catch (e) {
  console.error(`GitHub 저장소 ${REPO}에 닿지 않습니다. gh auth login 으로 로그인했는지 확인해 주세요.\n${e.stderr ?? e.message}`)
  process.exit(1)
}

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

// 3) 묶기
const work = join(root, "node_modules", ".cache", "release")
const pkgDir = join(work, "pkg")
rmSync(work, { recursive: true, force: true })
mkdirSync(pkgDir, { recursive: true })
cpSync(join(root, "dist"), join(pkgDir, "extension"), { recursive: true })
cpSync(join(root, "scripts", "deploy"), pkgDir, { recursive: true })
writeFileSync(join(pkgDir, "source.txt"), `https://github.com/${REPO}/releases/latest/download\r\n`)
// 버전이 같아도(--no-bump) 다시 올린 것을 각 PC가 알아보도록 올린 시각을 같이 적는다.
const stamp = `${version}\r\n${new Date().toISOString()}\r\n`
const versionFile = join(work, "version.txt")
writeFileSync(versionFile, stamp)
const zip = join(work, "plto-whui.zip")
// Windows의 압축(.NET)으로 묶는다. 한글 파일 이름(설치.cmd)이 탐색기·Expand-Archive에서 그대로 풀린다.
execFileSync(
  "powershell.exe",
  [
    "-NoProfile",
    "-Command",
    `Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::CreateFromDirectory('${pkgDir}', '${zip}')`,
  ],
  { stdio: "inherit" },
)
if (!existsSync(zip)) throw new Error("압축 파일을 만들지 못했습니다")

// 4) 릴리스 올리기
const tag = `v${version}`
let exists = true
try {
  gh("release", "view", tag, "--repo", REPO, "--json", "tagName")
} catch {
  exists = false
}
if (exists) {
  execFileSync("gh", ["release", "upload", tag, zip, versionFile, "--clobber", "--repo", REPO], { stdio: "inherit", cwd: root })
} else {
  const notes = `PLTO whUI ${version}\n\n처음 설치: plto-whui.zip을 받아 압축을 풀고 설치.cmd를 실행합니다. 설치한 PC는 이후 새 버전을 알아서 받아 두고 알림을 띄웁니다.`
  execFileSync(
    "gh",
    ["release", "create", tag, zip, versionFile, "--repo", REPO, "--title", `PLTO whUI ${version}`, "--notes", notes, "--latest"],
    { stdio: "inherit", cwd: root },
  )
}

console.log(`\n배포했습니다: ${version} → https://github.com/${REPO}/releases/tag/${tag}`)
console.log("각 PC는 5분 안에 받아 두고, 1분 안에 「업데이트가 있습니다」 알림을 띄웁니다. 누르면 적용되고 플토 탭이 새로고침됩니다.")
if (bump) console.log("src/manifest.json·package.json의 버전이 바뀌었습니다. 커밋해 두세요.")
