import { verify, createPublicKey } from "node:crypto"
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from "node:fs"
import { resolve, dirname, join } from "node:path"
import { pathToFileURL, fileURLToPath } from "node:url"
import { fork } from "node:child_process"
import { once } from "node:events"
import { DatabaseSync } from "node:sqlite"

const endpoint = "https://github.com/cnpado/plto-whui/releases/latest/download/memo-server.json"
const script = fileURLToPath(import.meta.url)
const valid = str => typeof str === "string" && /^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(str)
export function signedRelease(raw, key, installed) {
  const { version, code, signature } = JSON.parse(raw)
  if (!valid(version) || !valid(installed) || typeof code !== "string" || !code || code.length > 2000000 ||
    key.asymmetricKeyType !== "ed25519" ||
    !verify(null, Buffer.from(version+"\n"+code), key, Buffer.from(signature,"base64"))) throw Error("서명 검증 실패")
  const delta = version.split(".").map((part,i)=>Number(part)-Number(installed.split(".")[i]))
  return delta.find(n=>n!==0) > 0 ? {version,code} : null
}

const json = path => JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/,""))

async function worker(path, file, version) {
  const config = json(path)
  const releases = {version, status:null, command:(op,version)=>process.send({op,version})}
  const { start } = await import(pathToFileURL(file).href)
  const server = start(config,releases)
  await once(server,"listening")
  process.on("message", msg => {
    if (msg.op === "stop") {
      server.close(()=>process.exit(0))
    } else releases.status = msg
  })
  process.on("disconnect",()=>process.exit(1))
  process.send({ready:true})
}

export async function supervise(path, download = fetch) {
  const config = json(path)
  const versions = join(dirname(resolve(config.database)),"versions")
  mkdirSync(versions,{recursive:true})
  const pointer = join(versions,"active")
  const key = config.updatePublicKey ? createPublicKey(readFileSync(config.updatePublicKey)) : null
  let version = existsSync(pointer) ? readFileSync(pointer,"utf8").trim() : "0.0.0"
  if (!valid(version)) throw Error("서버 버전 설정 오류")
  let candidate = null, busy = false, child, failedVersion
  const status = { state:key ? "확인 대기" : "서명 공개 키 미설정", available:null, checked:null }
  function notify(state) {
    status.state = state
    status.available = candidate?.version ?? null
    if (child?.connected) child.send(status)
  }
  function launch(v) {
    const file = v === "0.0.0" ? join(dirname(script),"memos.mjs") : join(versions,v+".mjs")
    return new Promise((ok, fail)=>{
      const proc = fork(script,["worker",path,file,v],{windowsHide:true,stdio:["ignore","inherit","inherit","ipc"]})
      const timer = setTimeout(()=>proc.kill(),20000)
      proc.once("exit",()=>{
        clearTimeout(timer)
        if (child === proc) process.exit(1)
        fail(Error("서버 시작 실패"))
      })
      proc.on("message",msg=>{
        if (msg.ready) { clearTimeout(timer); child = proc; proc.send(status); ok() }
        else if (msg.op === "admin.check") void check()
        else if (msg.op === "admin.apply" && candidate && msg.version === candidate.version) void apply()
      })
    })
  }
  async function check() {
    if (busy || !key) return
    busy = true
    notify("확인 중")
    try {
      const res = await download(endpoint,{signal:AbortSignal.timeout(15000)})
      if (!res.ok) throw Error()
      candidate = signedRelease(await res.text(),key,version)
      status.checked = Date.now()
      notify(candidate ? "업데이트 가능" : "최신 버전")
    } catch { candidate = null; notify("다운로드 또는 서명 확인 실패") }
    finally { busy = false }
    if (candidate && candidate.version !== failedVersion && config.autoUpdate === true) await apply()
  }
  async function stop() {
    const old = child
    child = null
    const done = once(old,"exit")
    old.send({op:"stop"})
    await done
  }
  async function apply() {
    if (busy || !candidate) return
    busy = true
    notify("백업 및 적용 중")
    try {
      const next = candidate.version
      writeFileSync(join(versions,next+".mjs"),candidate.code)
      await stop()
      const db = new DatabaseSync(config.database)
      try {
        const dir = join(dirname(config.database),"backups")
        mkdirSync(dir,{recursive:true})
        db.prepare("VACUUM INTO ?").run(join(dir,"memo-"+Date.now()+".sqlite"))
      } finally { db.close() }
      await launch(next)
      writeFileSync(pointer+".tmp",next)
      renameSync(pointer+".tmp",pointer)
      version = next
      candidate = null
      notify("적용 완료")
    } catch {
      failedVersion = candidate?.version
      if (child && child.connected && child.spawnargs.at(-1) !== version) await stop()
      if (!child) await launch(version)
      notify("적용 실패 · 기존 버전 유지")
    } finally { busy = false }
  }
  await launch(version)
  const timer = key ? setInterval(check,300000) : null
  const ready = key ? check() : Promise.resolve()
  return { ready, check, status, async close() { clearInterval(timer); await stop() } }
}

if (process.argv[1] && resolve(process.argv[1]) === script) {
  if (process.argv[2] === "worker") await worker(...process.argv.slice(3))
  else await supervise(resolve(process.argv[2]))
}
