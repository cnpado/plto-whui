// 배포: PR이 main에 합쳐지면 GitHub Actions(.github/workflows/release.yml)가 이 스크립트를 돌려 릴리스를 올린다.
// 각 PC가 5분마다 최신 릴리스를 받아 간다(scripts/deploy/update.ps1).
//
// 버전: 마지막 릴리스 다음 번호(마지막 자리 +1). src/manifest.json의 버전이 그보다 크면 그것을 쓴다(0.2.0처럼 크게 올릴 때).
//       정한 버전은 빌드에만 쓰고 저장소에 다시 커밋하지 않는다.
// 릴리스 파일
//   plto-whui.zip  extension\(확장) · 설치.cmd · 제거.cmd · install.ps1 · uninstall.ps1 · update.ps1 · update.vbs · source.txt
//   version.txt    각 PC가 5분마다 이것만 받아 보고, 바뀌었으면 plto-whui.zip을 받는다
//
// 손으로 돌릴 일은 없다. 꼭 이 PC에서 올려야 하면 gh 로그인 후: npm run release -- --local
import { signedSignal, publishSignal } from "./signal.mjs"
import { execFileSync } from "node:child_process"
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const inCi = process.env.GITHUB_ACTIONS === "true"
if (!inCi && !process.argv.includes("--local")) {
  console.error("배포는 PR을 main에 합치면 GitHub Actions가 합니다. 이 PC에서 꼭 올려야 하면: npm run release -- --local")
  process.exit(1)
}
const REPO = process.env.GITHUB_REPOSITORY || "cnpado/plto-whui"
const gh = (...a) => execFileSync("gh", a, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim()

// 1) 버전 정하기
const parse = (v) => v.replace(/^v/, "").split(".").map(Number)
const cmp = (a, b) => {
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) - (b[i] ?? 0)
  return 0
}
let latest = null
try {
  latest = gh("release", "view", "--repo", REPO, "--json", "tagName", "--jq", ".tagName")
} catch {
  // 릴리스가 아직 없음
}
const manifestPath = join(root, "src", "manifest.json")
const manifestText = readFileSync(manifestPath, "utf8")
const base = parse(JSON.parse(manifestText).version)
let next = base
if (latest) {
  const bumped = parse(latest)
  bumped[2] = (bumped[2] ?? 0) + 1
  if (cmp(bumped, base) > 0) next = bumped
}
const version = next.join(".")
console.log(`마지막 릴리스 ${latest ?? "(없음)"} → 이번 버전 ${version}`)

// 2) 버전을 넣어 빌드(저장소에는 커밋하지 않는다. 손으로 돌렸으면 끝나고 되돌린다)
const pkgPath = join(root, "package.json")
const pkgText = readFileSync(pkgPath, "utf8")
writeFileSync(manifestPath, manifestText.replace(/"version": "[^"]+"/, `"version": "${version}"`))
writeFileSync(pkgPath, pkgText.replace(/"version": "[^"]+"/, `"version": "${version}"`))
try {
  execFileSync(process.execPath, [join(root, "scripts", "build.mjs")], { stdio: "inherit", cwd: root })
} finally {
  if (!inCi) {
    writeFileSync(manifestPath, manifestText)
    writeFileSync(pkgPath, pkgText)
  }
}

// 3) 묶기
const work = join(root, "node_modules", ".cache", "release")
const pkgDir = join(work, "pkg")
rmSync(work, { recursive: true, force: true })
mkdirSync(pkgDir, { recursive: true })
cpSync(join(root, "dist"), join(pkgDir, "extension"), { recursive: true })
cpSync(join(root, "scripts", "deploy"), pkgDir, { recursive: true })
writeFileSync(join(pkgDir, "source.txt"), `https://github.com/${REPO}/releases/latest/download\r\n`)
// 올린 시각을 같이 적어, 같은 버전을 다시 올려도 각 PC가 알아보게 한다.
const versionFile = join(work, "version.txt")
writeFileSync(versionFile, `${version}\r\n${new Date().toISOString()}\r\n`)
const zip = join(work, "plto-whui.zip")
// Windows의 압축(.NET)으로 묶는다. 한글 파일 이름(설치.cmd)이 탐색기·Expand-Archive에서 그대로 풀린다. 그래서 Actions도 Windows에서 돈다.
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

// 4) 릴리스 올리기(합친 PR 목록을 릴리스 설명에 붙인다)
const tag = `v${version}`
const notes = "처음 설치: plto-whui.zip을 받아 압축을 풀고 설치.cmd를 실행합니다. 설치한 PC는 이후 새 버전을 알아서 받아 두고 알림을 띄웁니다."
const assets = [zip, versionFile, join(root,"server","install-beeper-watch.ps1")]
let signal
if (inCi && !process.env.MEMO_RELEASE_KEY) throw Error("서버 서명 키를 확인하세요.")
if (process.env.MEMO_RELEASE_KEY) {
  const { sign, createPrivateKey } = await import("node:crypto")
  const key = createPrivateKey(process.env.MEMO_RELEASE_KEY)
  if (key.asymmetricKeyType !== "ed25519") throw Error("Ed25519 서명 키가 필요합니다.")
  const { memoBundle } = await import("./memo-bundle.mjs")
  const code = memoBundle(root,work)
  const signature = sign(null, Buffer.from(version+"\n"+code), key).toString("base64")
  const asset = join(work,"memo-server.json")
  writeFileSync(asset, JSON.stringify({version,code,signature}))
  assets.push(asset)
  signal=signedSignal(version,key)
}
const args = ["release", "create", tag, ...assets, "--repo", REPO, "--title", `PLTO whUI ${version}`, "--notes", notes, "--generate-notes", "--latest"]
if (process.env.GITHUB_SHA) args.push("--target", process.env.GITHUB_SHA)
execFileSync("gh", args, { stdio: "inherit", cwd: root })

if (inCi && signal) {
  const sent=await publishSignal("https://plto-release-signal.master-b5e.workers.dev",signal)
  if (!sent) console.warn("::warning::배포 신호 전송 실패. 사내 서버와 PC가 주기적으로 확인합니다.")
  else console.log("배포 신호 전송 완료")
}

console.log(`\n배포했습니다: ${version} → https://github.com/${REPO}/releases/tag/${tag}`)
