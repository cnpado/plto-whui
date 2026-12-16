import { build } from "esbuild"
import { readFileSync, writeFileSync } from "node:fs"
for (const [name,title] of [["order-search","주문 검색"],["tab-motion","업무 탭 모션"],["products","쇼핑몰 상품 관리"]]) {
const js = await build({entryPoints:["docs/"+name+"-mock.jsx"],bundle:true,write:false,minify:true,jsx:"automatic",loader:{".svg":"dataurl",".css":"text"},define:{"process.env.NODE_ENV":'"production"'}})
const dir="node_modules/.cache/whui/"
const properties=[]
const css=readFileSync(dir+"app.css","utf8").replace(/@property\s+[\w-]+\s*\{[^}]*\}/g, rule=>{properties.push(rule);return ""})
writeFileSync(dir+name+".html", `<!doctype html><meta charset="utf-8"><title>${title} 시안</title><main style="display:block;max-width:1080px;margin:32px auto;font:14px sans-serif"></main><style>${properties.join("")}</style><style id="app-css">${css}</style><script>onerror=m=>document.body.append(String(m))</script><script>${js.outputFiles[0].text.replaceAll("</script","<\\/script")}</script>`)
if(name==="order-search") writeFileSync(dir+"shared-memo.html",readFileSync(dir+name+".html","utf8").replace("주문 검색 시안","메모 통합 시안"))
}
