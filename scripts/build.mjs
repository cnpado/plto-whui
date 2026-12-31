// 빌드: Tailwind(CSS) → rem을 px로 바꾸고 @property 분리 → esbuild로 content.js 한 파일에 묶기 → dist/
// 작업 폴더를 그대로 빌드한다. 크롬이 불러오는 dist/는 publish-dist.mjs가 커밋 기준으로 맞춘다.
// --check: 빌드되는지만 확인하고 dist/는 바꾸지 않는다(npm run build:check).
import { execFileSync } from "node:child_process"
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import * as esbuild from "esbuild"
import { themePlugin } from "./theme.mjs"
import { syncDir } from "./sync-dir.mjs"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const check = process.argv.includes("--check")
// 임시 폴더에 모두 만든 뒤 dist/로 옮긴다. 도중에 실패해도 dist/는 불러올 수 있는 상태로 남는다.
const tmp = mkdtempSync(join(tmpdir(), "whui-build-"))
process.on("exit", () => rmSync(tmp, { recursive: true, force: true }))
const out = join(tmp, "dist")
mkdirSync(out)

// 1) Tailwind
const cssOut = join(tmp, "app.css")
execFileSync(
  process.execPath,
  [join(root, "node_modules", "@tailwindcss", "cli", "dist", "index.mjs"), "-i", join(root, "src/styles/app.css"), "-o", cssOut, "--minify"],
  { stdio: "inherit", cwd: root },
)
let css = readFileSync(cssOut, "utf8")

// 배포 사본과 작업 폴더에서 CSS 검색 범위가 달라지지 않도록 한다.
if (!readFileSync(join(root, "src/styles/app.css"), "utf8").includes('@import "tailwindcss" source(none);'))
  throw Error("app.css에 Tailwind가 확인할 경로를 지정하세요.")
if (!css.includes(".text-table{") || !css.includes(".bg-field{") || !css.includes(".outline-ring{"))
  throw Error("앱의 글자·입력·초점 스타일을 찾지 못했습니다. app.css의 @source를 확인하세요.")

// 2) ERP 문서의 루트 글자 크기가 14px이라 rem 값이 줄어든다. Shadow DOM 안에서는 바꿀 수 없으므로 16px 기준 px로 고정한다.
css = css.replace(/(-?\d*\.?\d+)rem\b/g, (_, n) => `${+(parseFloat(n) * 16).toFixed(4)}px`)

// 3) @property는 Shadow DOM 안에서 무시된다. 문서 쪽에 따로 등록하도록 떼어 낸다.
const properties = []
css = css.replace(/@property\s+[\w-]+\s*\{[^}]*\}/g, (m) => {
  properties.push(m)
  return ""
})

// 4) JS 묶기
const virtual = { "virtual:app-css": css, "virtual:property-css": properties.join("\n") }
const content = await esbuild.build({
  entryPoints: [join(root, "src/content/main.tsx")],
  metafile: process.argv.includes("--states"),
  outfile: join(out, "content.js"),
  bundle: true,
  format: "iife",
  target: "chrome116",
  minify: true,
  legalComments: "none",
  charset: "utf8",
  define: { "process.env.NODE_ENV": '"production"' },
  tsconfig: join(root, "tsconfig.json"),
  loader: { ".svg": "dataurl" },
  plugins: [
    themePlugin,
    {
      name: "virtual-css",
      setup(b) {
        b.onResolve({ filter: /^virtual:/ }, (a) => ({ path: a.path, namespace: "virtual" }))
        b.onLoad({ filter: /.*/, namespace: "virtual" }, (a) => ({ contents: virtual[a.path], loader: "text" }))
      },
    },
  ],
  logLevel: "info",
})

// 4-1) 자동 업데이트 서비스 워커(src/background.ts → background.js)
await esbuild.build({
  entryPoints: [join(root, "src/background.ts"), join(root, "src/mention-bridge.ts")],
  outdir: out,
  bundle: true,
  format: "iife",
  target: "chrome116",
  minify: true,
  legalComments: "none",
  charset: "utf8",
  logLevel: "info",
})

// 5) Asta Sans(가변 글꼴, 글자 범위별 조각). Shadow DOM 안의 @font-face는 무시되므로
//    확장 CSS(content_scripts.css)로 문서에 등록한다. 조각은 쓰는 글자가 있을 때만 받는다.
const fontSrc = join(root, "node_modules", "@fontsource-variable", "asta-sans")
const fontOut = join(out, "fonts")
mkdirSync(fontOut, { recursive: true })
for (const f of readdirSync(join(fontSrc, "files"))) if (f.endsWith(".woff2")) copyFileSync(join(fontSrc, "files", f), join(fontOut, f))
copyFileSync(join(fontSrc, "LICENSE"), join(fontOut, "LICENSE.txt"))
const fontCss = readFileSync(join(fontSrc, "index.css"), "utf8").replace(
  /url\(\.\/files\//g,
  "url(chrome-extension://__MSG_@@extension_id__/fonts/",
)
writeFileSync(join(out, "fonts.css"), fontCss)

copyFileSync(join(root, "src/assets/icon-128.png"), join(out, "icon-128.png"))
// 4-3) 라이선스(빌드 파일을 나눠 줄 때도 같이 가야 한다)
copyFileSync(join(root, "LICENSE.md"), join(out, "LICENSE.md"))
copyFileSync(join(root, "src/manifest.json"), join(out, "manifest.json"))

// 상품 편집 시안은 npm run build -- --products-demo 로 요청한 경우에만 생성한다.
if (process.argv.includes("--products-demo")) {
  const demo = await esbuild.build({
    entryPoints: [join(root, "docs/products-mock.jsx")],
    bundle: true, write: false, minify: true, jsx: "automatic", loader: { ".svg": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"' },
  })
  writeFileSync(join(out, "products-demo.html"), `<!doctype html><html lang="ko"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'">
<title>쇼핑몰 상품 관리 · 가상 편집</title>
<style>${fontCss.replace(/chrome-extension:\/\/[^)]+\/fonts\/([^)]+)/g, (_,file)=>"data:font/woff2;base64,"+readFileSync(join(fontOut,file)).toString("base64"))}${properties.join("")}body{margin:0;font:14px 'Asta Sans Variable','Malgun Gothic',sans-serif}main{display:block;margin:24px auto;width:calc(100% - 48px);max-width:1500px;height:calc(100vh - 48px)}</style>
<style id="app-css">${css}</style><main></main><script>${demo.outputFiles[0].text.replaceAll("</script","<\\/script")}</script></html>`)
}
if (process.argv.includes("--states")) {
  const {buildStates}=await import("./build-states.mjs")
  const fonts=fontCss.replace(/chrome-extension:\/\/[^)]+\/fonts\/([^)]+)/g, (_,file)=>
    "data:font/woff2;base64,"+readFileSync(join(fontOut,file)).toString("base64"))
  await buildStates({root,css,globalCss:fonts+properties.join(""),content:content.metafile})
}
if (!check) syncDir(out, join(root, "dist"))
console.log(`CSS ${(css.length / 1024).toFixed(1)} KB, @property ${properties.length}개 → ${check ? "확인만 함" : "dist/"}`)
