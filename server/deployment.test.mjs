import test from "node:test"
import assert from "node:assert/strict"
import {generateKeyPairSync,createPublicKey} from "node:crypto"
import {readFileSync} from "node:fs"
import {once} from "node:events"
import {releaseListener,start} from "./memos.mjs"
import {signedSignal,publishSignal} from "../scripts/signal.mjs"
import worker,{authenticated,ReleaseRoom} from "../deploy/relay/worker.mjs"
import {deploymentState} from "../src/lib/deployment.ts"

const {publicKey,privateKey}=generateKeyPairSync("ed25519")
const key=publicKey.export({format:"der",type:"spki"}).toString("base64")
const origin="https://fixture.workers.dev"
const signal=signedSignal("0.1.10",privateKey)
test("릴리스 전용 서명만 허용하고 공개키가 서버와 일치한다",async()=>{
  const pem=readFileSync(new URL("../PLTO-release-public.pem",import.meta.url))
  const expected=createPublicKey(pem).export({format:"der",type:"spki"}).toString("base64")
  assert.ok(readFileSync(new URL("../deploy/relay/worker.mjs",import.meta.url),"utf8").includes(expected))
  assert.equal(await authenticated(signal,key),true)
  assert.equal(await authenticated({...signal,version:"0.1.11"},key),false)
  assert.equal(await authenticated(signal),false)
  const body=JSON.stringify(signal)
  const res=await worker.fetch(new Request(origin+"/publish",{method:"POST",body,headers:{"Content-Length":String(body.length)}}),{})
  assert.equal(res.status,403)
})
test("배포 성공 신호가 서버와 대기 중인 PC에 전달되고 재전송과 역순 신호를 무시한다",async t=>{
  let socket,last,published=0
  class Socket {constructor(){socket=this} close(){}}
  const checks=[]
  const listener=releaseListener({version:"0.1.9",command:op=>checks.push(op)},publicKey,origin,Socket)
  t.after(()=>listener.close())
  socket.onopen()
  const received=[]
  listener.wait("0.1.9",{once(){},end:body=>received.push(JSON.parse(body).version)})
  const send=data=>socket.onmessage({data})
  send(JSON.stringify({...signal,version:"0.1.99"}))
  assert.deepEqual(checks,[])
  const room=new ReleaseRoom({storage:{get:()=>last,put:(_,event)=>{last=event}},
    getWebSockets:()=>[{send:data=>{published++;send(data)}}]})
  const relay=(url,options)=>room.fetch(new Request(url,options))
  assert.ok(await publishSignal(origin,signal,relay))
  assert.ok(await publishSignal(origin,signal,relay))
  assert.ok(await publishSignal(origin,signedSignal("0.1.9",privateKey),relay))
  send(JSON.stringify(last))
  assert.equal(published,1)
  assert.deepEqual(received,["0.1.10"])
  assert.deepEqual(checks,["admin.check"])
  assert.equal(listener.state.status,"연결됨")
})
test("프로필별 상태 보고, 관리자 한정 조회, 서버 교체 전 대기 요청 종료",async t=>{
  const server=start({port:0,database:":memory:",company:"1",releaseSignal:false},{version:"0.1.10"})
  t.after(()=>{if(server.listening) server.close()})
  await once(server,"listening")
  const base="http://127.0.0.1:"+server.address().port
  const post=(account,op,extra={})=>fetch(base+"/memos",{method:"POST",headers:{Origin:"https://app.playauto.io"},
    body:JSON.stringify({account,op,profile:{login:account==="1:1"?"boss":"staff",name:"테스트"},...extra})})
  for(const account of ["1:1","1:2"]) assert.ok((await post(account,"list")).ok)
  await post("1:1","admin.grant",{target:"1:1",login:"boss"})
  const data={device:"a".repeat(32),running:"0.1.9",disk:"0.1.10",observed:"0.1.9"}
  assert.equal((await (await post("1:2","deployment.report",data)).json()).version,"0.1.10")
  assert.equal((await post("1:2","deployment.report",{...data,disk:"bad"})).ok,false)
  assert.equal((await (await post("1:2","admin.status")).json()).deployment,undefined)
  const status=async()=> (await (await post("1:1","admin.status")).json()).deployment
  const {devices,now}=await status()
  const d=devices[0]
  assert.equal(deploymentState(d,"0.1.10",now)[0],"적용 대기")
  assert.equal(deploymentState(d,"0.1.10",now+121000)[0],"오프라인")
  assert.equal(deploymentState({...d,disk:d.running},"0.1.10",now)[0],"다운로드 대기")
  await post("1:2","deployment.report",{...data,running:data.disk})
  const updated=await status()
  assert.equal(updated.devices.length,1)
  assert.equal(deploymentState(updated.devices[0],"0.1.10",now)[0],"최신")
  const get=v=>fetch(base+"/deployment",{headers:{"X-PLTO-Version":v}})
  assert.equal((await (await get("0.1.9")).json()).version,"0.1.10")
  const pending=once(server,"request")
  const wait=get("0.1.10")
  await pending
  server.close()
  assert.equal((await (await wait).json()).version,"0.1.10")
})
