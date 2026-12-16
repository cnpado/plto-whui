// node scripts/workspace-preview.mjs — ERP 접속이나 확장 빌드 없이 실행하는 시안
import {build} from "esbuild"
import {readFileSync, writeFileSync, mkdirSync} from "node:fs"
import {fileURLToPath} from "node:url"
import {resolve} from "node:path"
import {renderToStaticMarkup} from "react-dom/server"
import {createElement} from "react"
import {createRequire} from "node:module"
import assert from "node:assert/strict"
const root=fileURLToPath(new URL("../",import.meta.url))
const read=path=>readFileSync(resolve(root,path),"utf8")
const folder=resolve(root,"docs/workspaces")
const output=resolve(root,"previews")
const bundle=async (contents,server=false)=>(await build({
  stdin:{contents,resolveDir:folder,loader:"jsx"},jsx:"automatic",bundle:true,write:false,
  define:{"process.env.NODE_ENV":'"production"'},minify:!server,platform:server?"node":"browser",
  ...(server?{format:"cjs",packages:"external"}:{}),
})).outputFiles[0].text
const test=await bundle('export {App} from "./App";export {Workspace} from "./Workspace";export * from "./catalog";export * from "./records"',true)
const ctx={exports:{}}
new Function("module","exports","require",test)(ctx,ctx.exports,createRequire(import.meta.url))
const {pages,App,Workspace,dataset,pattern}=ctx.exports
assert.equal(new Set(pages.map(p=>p.name)).size,pages.length)
let variants=0
for(const p of pages){
  const entry=renderToStaticMarkup(createElement(App,{initial:p.name}))
  assert(entry.includes("<h1>"+p.name+"</h1>"),p.name)
  assert(pattern(p).every(Boolean))
  for(const tab of [undefined,...p.tabs]){
    const result=renderToStaticMarkup(createElement(Workspace,{p,initialTab:tab}))
    const {rows,columns}=dataset(p,tab||p.tabs[0])
    assert(rows.every(r=>r.values.length===columns.length && !r.values.includes(undefined)),p.name)
    assert(!result.includes("NaN")&&!result.includes("undefined")&&result.includes("<tbody><tr"),p.name+" "+tab)
    variants++
  }
}
const js=await bundle(`import {createRoot} from "react-dom/client"
import {App} from "./App"
import {pages} from "./catalog"
const index=Number(location.hash.slice(1))
createRoot(document.getElementById("root")).render(<App initial={index>0?pages[index-1]?.name:undefined}/>)`)
const tokens=read("src/styles/app.css").match(/:host\s*\{[^}]+\}/)[0].replace(":host",":root")
const font=readFileSync(resolve(root,"node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2")).toString("base64")
const license=read("node_modules/pretendard/dist/LICENSE.txt")
const html=`<!DOCTYPE html><html lang="ko"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; connect-src 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>PLTO whUI · 업무 화면 시안</title>
<style>@font-face{font-family:Pretendard;font-weight:100 900;src:url(data:font/woff2;base64,${font}) format("woff2")}
${tokens}
${read("docs/workspaces/sheet.css")}</style>
<!-- ${license.replaceAll("--","—")} -->
<div id="root"></div><script>${js.replaceAll("</script","<\\/script")}</script></html>`
mkdirSync(output,{recursive:true})
writeFileSync(resolve(output,"workspaces.html"),html)
console.log(pages.length+" screens, "+variants+" render checks passed → previews/workspaces.html")
