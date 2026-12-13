import { build } from "esbuild"
import { readFileSync, writeFileSync } from "node:fs"
const js = await build({entryPoints:["docs/order-search-mock.jsx"],bundle:true,write:false,minify:true,jsx:"automatic",loader:{".svg":"dataurl"},define:{"process.env.NODE_ENV":'"production"'}})
const dir="node_modules/.cache/whui/"
const properties=[]
const css=readFileSync(dir+"app.css","utf8").replace(/@property\s+[\w-]+\s*\{[^}]*\}/g, rule=>{properties.push(rule);return ""})
writeFileSync(dir+"order-search.html", `<!doctype html><meta charset="utf-8"><title>주문 검색 시안</title><main style="display:block;max-width:1080px;margin:32px auto;font:14px sans-serif"></main><style>${properties.join("")}</style><style id="app-css">${css}</style><script>onerror=m=>document.body.append(String(m))</script><script>${js.outputFiles[0].text.replaceAll("</script","<\\/script")}</script>`)
