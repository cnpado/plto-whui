import * as esbuild from "esbuild"
import {readFileSync,writeFileSync} from "node:fs"
import {join} from "node:path"
import {memoStates} from "../previews/memo-states.mjs"
import {states} from "../previews/states.mjs"

export async function buildStates({root,css,globalCss}) {
  for(const memo of [false,true]) await buildGallery({root,css,globalCss,memo,states:memo?memoStates:states})
  await buildGallery({root,css,globalCss,tabs:true,states:[
    ["안내","현재 탭 다시 선택","current"],
    ["안내","설정 저장 제한","session"],
    ["오류","목록 열기 실패","failed"],
  ]})
}

async function buildGallery({root,css,globalCss,memo=false,tabs=false,states}) {
  const path=file=>join(root,"previews",file)
  const file=tabs?"tabs.html":memo?"memos.html":"states.html"
  const app=await esbuild.build({
    entryPoints:[path(tabs?"tab-frame.jsx":memo?"memo-frame.jsx":"frame.jsx")],tsconfig:join(root,"tsconfig.json"),bundle:true,
    format:"iife",target:"chrome116",jsx:"automatic",write:false,metafile:true,
    minify:true,charset:"utf8",legalComments:"inline",define:{"process.env.NODE_ENV":'"production"'},
    plugins:memo?[{name:"demo-data",setup(b){
      b.onResolve({filter:/^@\/bridge\/(erp-shell|erp-grid|memo-nav|team-memos|hold-memo|consultation|memo-log)$/},()=>({path:path("memo-bindings.js")}))
      b.onResolve({filter:/^\.\/(erp-shell|erp-grid|team-memos|template|useDeployment|SystemSettings)$/},()=>({path:path("memo-fixture.js")}))
    }}]:[],
    alias:memo?{}:{"@/bridge/team-memos":path("sms-fixture.js"),"@/bridge/consultation":path("sms-fixture.js")}
  })
  const inputs=Object.keys(Object.values(app.metafile.outputs)[0].inputs).map(p=>p.replaceAll("\\","/"))
  const component=tabs?"ui/shell/TabNotice.tsx":memo?"ui/TeamMemos.tsx":"ui/ContactActions.tsx"
  if(!inputs.some(p=>p.endsWith(component)) || inputs.some(p=>p.includes("src/bridge/") && !(memo && /\/(memo-log|mentions|order-status|consultation)\.ts$/.test(p))))
    throw Error("실제 UI와 가상 데이터 연결을 확인하세요. "+inputs.filter(p=>p.includes("src/bridge/")).join(", "))
  const frame=app.outputFiles[0].text
  if(new Set(states.map(s=>s[2])).size!==states.length) throw Error("중복된 미리보기 상태")
  const data=JSON.stringify({states,css,globalCss,frame,memo,tabs}).replaceAll("<","\\u003c")
  let html=readFileSync(path("gallery.template.html"),"utf8").replace("/*PREVIEW_DATA*/",()=>data)
  if(memo) html=html.replace("문자 작성 · PLTO","메모 · PLTO").replace("문자 작성과 전송 결과","메모 패널")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","가상 데이터로 직접 조작할 수 있습니다. 카드의 초기화를 누르면 처음 상태로 돌아갑니다.")
    .replace("문자 작성 상태","메모 상태").replace("min(348px","min(416px")
  if(tabs) html=html.replace("문자 작성 · PLTO","업무 탭 · PLTO").replace("문자 작성과 전송 결과","업무 탭 안내")
    .replace("가상 번호와 계정으로 동작합니다. 문자를 실제로 보내지 않고 전송 과정을 확인할 수 있습니다.","비교할 수 있도록 안내 문구를 계속 표시합니다. 실제 플토 화면으로 이동하지 않습니다.")
    .replace("문자 작성 상태","업무 탭 안내 상태").replace("min(348px","min(448px")
  writeFileSync(path(file),html)
  console.log(path(file)+" · "+states.length+"개 상태")
}
