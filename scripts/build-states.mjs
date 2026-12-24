import * as esbuild from "esbuild"
import {readFileSync,writeFileSync} from "node:fs"
import {join} from "node:path"
import {states} from "../previews/states.mjs"

export async function buildStates({root,css,globalCss}) {
  const path=file=>join(root,"previews",file)
  const app=await esbuild.build({
    entryPoints:[path("frame.jsx")],tsconfig:join(root,"tsconfig.json"),bundle:true,
    format:"iife",target:"chrome116",jsx:"automatic",write:false,metafile:true,
    minify:true,charset:"utf8",legalComments:"inline",define:{"process.env.NODE_ENV":'"production"'},
    alias:{"@/bridge/team-memos":path("sms-fixture.js"),"@/bridge/consultation":path("sms-fixture.js")}
  })
  const inputs=Object.keys(Object.values(app.metafile.outputs)[0].inputs).map(p=>p.replaceAll("\\","/"))
  if(!inputs.some(p=>p.endsWith("ui/ContactActions.tsx")) || inputs.some(p=>p.includes("src/bridge/")))
    throw Error("실제 UI와 가상 데이터 연결을 확인하세요.")
  const frame=app.outputFiles[0].text
  if(new Set(states.map(s=>s[2])).size!==states.length) throw Error("중복된 미리보기 상태")
  const data=JSON.stringify({states,css,globalCss,frame}).replaceAll("<","\\u003c")
  const html=readFileSync(path("gallery.template.html"),"utf8").replace("/*PREVIEW_DATA*/",()=>data)
  writeFileSync(path("states.html"),html)
  console.log(path("states.html")+" · "+states.length+"개 상태")
}
