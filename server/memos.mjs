import { createPublicKey, verify } from "node:crypto"
import { execFile, execFileSync, spawn } from "node:child_process"
import { createInterface } from "node:readline"
import { writeFileSync, existsSync, renameSync, unlinkSync } from "node:fs"
import { DatabaseSync } from "node:sqlite"
import { randomUUID, randomBytes, createHash, createHmac } from "node:crypto"
import { createServer as https } from "node:https"
import { createServer as http } from "node:http"
import { readFileSync, mkdirSync, readdirSync } from "node:fs"
import { resolve, dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const hash = token => createHash("sha256").update(token).digest("hex")
function check(ok, message = "입력값을 확인해 주세요.") {
  if (!ok) throw Object.assign(new Error(message), { status: 400 })
}
function field(value, max) {
  check(typeof value === "string" && value.trim().length <= max)
  return value.trim()
}

// 서명된 서버 릴리스에서만 실행 파일을 채운다. OCX는 사내 서버에 별도 설치한다.
const centrexBinary = ""
const ocxDigest = "91067999bb25a33bf499d6189db47b2a193fe97029997ac1f3c6c9d27cdad1c8"

export function centrexRuntime(database, binary=centrexBinary) {
  if (!binary || process.platform!=="win32" || !database || database===":memory:") return
  try {
    const dir=join(dirname(resolve(database)),"centrex")
    const ocx=join(dir,"LGUBaseOpenApi.ocx")
    if (!existsSync(ocx) || hash(readFileSync(ocx))!==ocxDigest) return
    const bytes=Buffer.from(binary,"base64")
    const exe=join(dir,"line-"+hash(bytes).slice(0,16)+".exe")
    if (!existsSync(exe)) writeFileSync(exe,bytes,{flag:"wx"})
    if (hash(readFileSync(exe))!==hash(bytes)) return
    const opts={cwd:dir,windowsHide:true,env:{SystemRoot:process.env.SystemRoot,USERPROFILE:process.env.USERPROFILE,LOCALAPPDATA:process.env.LOCALAPPDATA,TEMP:process.env.TEMP,TMP:process.env.TMP}}
    return {
      seal(login,password) {
        return new Promise((ok,fail)=>{
          const child=execFile(exe,["seal"],{...opts,timeout:5000,maxBuffer:8192},(err,out)=>{
            if (err || !/^[A-Za-z0-9+/]+=*$/.test(out.trim())) fail(Error("seal"))
            else ok(out.trim())
          })
          child.stdin.on("error",fail)
          child.stdin.end(Buffer.from(login+"\0"+password).toString("base64")+"\n")
        })
      },
      launch(secret,event,exit) {
        const child=spawn(exe,["run"],{...opts,stdio:["pipe","pipe","ignore"]})
        const lines=createInterface({input:child.stdout})
        lines.on("line",event)
        lines.on("error",()=>child.kill())
        child.stdin.on("error",()=>child.kill())
        child.on("error",exit)
        child.once("close",exit)
        child.stdin.write(secret+"\n")
        const stop=()=>{
          child.stdin.end()
          const timeout=setTimeout(()=>child.kill(),2500)
          timeout.unref()
          child.once("close",()=>clearTimeout(timeout))
        }
        stop.dial=phone=>child.stdin.write("dial "+phone+"\n")
        return stop

      }
    }
  } catch { return }
}

export function phoneLines(db,runtime,delay=5000) {
  db.exec("CREATE TABLE IF NOT EXISTS centrex (slot TEXT PRIMARY KEY, body TEXT NOT NULL)")
  const slots=["A","B"]
  const lines=new Map(), busy=new Set()
  let closed=false
  const persist=line=>db.prepare("INSERT OR REPLACE INTO centrex VALUES (?,?)").run(line.data.slot,JSON.stringify(line.data))
  function stop(line) {
    line.pending?.(false)
    line.last=undefined
    line.incoming=undefined
    ++line.generation
    clearTimeout(line.timer)
    line.kill?.()
    line.kill=null
  }
  function connect(line) {
    stop(line)
    const d=line.data
    if (!d.enabled || d.block || !runtime) {
      line.state=d.block || (!d.enabled ? "off" : "module")
      return
    }
    const generation=line.generation
    const current=()=>!closed && generation===line.generation
    const retry=()=>{
      if (!current()) return
      stop(line)
      line.state="retry"
      line.timer=setTimeout(()=>connect(line),Math.min(120000,delay*2**Math.min(6,line.attempt++)))
    }
    const watchdog=ms=>{
      clearTimeout(line.timer)
      line.timer=setTimeout(retry,ms)
    }
    line.state="connecting"
    watchdog(40000)
    try {
      line.kill=runtime.launch(d.secret,message=>{
        if (!current()) return
        if(message==="dial-requested" || message==="dial-error") {
          line.pending?.(message==="dial-requested")
          return
        }
        const phone=/^ring:(0[0-9]{8,10})$/.exec(message)?.[1]
        if (phone) message="ring"
        if (["auth","locked","module"].includes(message)) {
          stop(line)
          line.state=message
          if (message!=="module") {
            line.data={...line.data,block:message,revision:line.data.revision+1}
            try {persist(line)} catch {line.state="storage"}
          }
        } else if (message==="network") retry()
        else if (message==="online" || message==="alive") {
          line.state="online"
          line.attempt=0
          watchdog(20000)
        } else if (line.state==="online" && ["ring","call","end"].includes(message)) {
          const at=Date.now()
          line.last={kind:message,at}
          line.history=[line.last,...(line.history??[])].slice(0,12)
          if (message==="ring") {
            line.incoming={id:randomUUID(),kind:message,at,phone:phone??"",started:at}
            line.recent=[line.incoming,...(line.recent??[]).filter(c=>at-c.started<7200000)].slice(0,20)
          } else if (line.incoming && line.incoming.kind!=="end") {
            if(message==="call") line.incoming.connected??=at
            Object.assign(line.incoming,{kind:message,at})
          }
        }
      },retry)
    } catch {retry()}
  }
  slots.forEach((slot,i)=>{
    const row=db.prepare("SELECT body FROM centrex WHERE slot=?").get(slot)
    let data={slot,name:"온라인팀 "+(i+1),revision:0,enabled:false,accounts:[]}
    if (row) {
      try {
        const stored=JSON.parse(row.body)
        if (stored.slot!==slot || !Array.isArray(stored.accounts) || (stored.enabled && typeof stored.secret!=="string")) throw Error()
        data=stored
      } catch {data.block="storage"}
    }
    const line={data,generation:0,attempt:0}
    lines.set(slot,line)
  })
  for(const line of lines.values()) connect(line)
  function status() {
    return {ready:!!runtime,lines:Array.from(lines.values(),({data:d,state,last,history})=>({history,
      slot:d.slot,name:d.name,accounts:d.accounts,revision:d.revision,enabled:d.enabled,
      configured:!!d.secret,blocked:!!d.block,state,last
    }))}
  }
  async function save(req,authorize) {
    const line=lines.get(req.slot)
    check(line && !busy.has(req.slot),"회선 설정을 다시 확인하세요.")
    const old=line.data
    const name=field(req.name,32)
    const accounts=req.accounts
    check(name && typeof req.enabled==="boolean" && Array.isArray(accounts) && accounts.length<=100 &&
      accounts.every(k=>typeof k==="string") && new Set(accounts).size===accounts.length)
    const replace=req.login!==undefined || req.password!==undefined
    check(!req.enabled || runtime,"서버에서 전화 모듈을 확인하세요.")
    const login=replace ? field(req.login,100) : ""
    if (replace) check(runtime && login && typeof req.password==="string" && req.password.length>0 &&
      req.password.length<=128 && !/[\0\r\n]/.test(login+req.password),"전화기 ID와 비밀번호를 모두 입력하세요.")
    check(!req.enabled || replace || (old.secret && !old.block),"전화기 ID와 비밀번호를 다시 입력하세요.")
    const digest=replace ? hash(login.toLowerCase()) : old.digest
    function validate() {
      check(!closed && old===line.data && old.revision===req.revision,"다른 변경이 있습니다. 새로고침하세요.")
      const staff=authorize()
      check(accounts.every(k=>Object.hasOwn(staff,k) && !staff[k].disabled && staff[k].login),"담당 직원 목록을 갱신하세요.")
      check(!digest || !Array.from(lines.values()).some(other=>other!==line && other.data.digest===digest),
        "다른 회선에 등록된 ID입니다.")
    }
    validate()
    busy.add(req.slot)
    try {
      let secret=old.secret
      if (replace) {
        try {secret=await runtime.seal(login,req.password)}
        catch {check(false,"서버에서 회선 정보를 보호하지 못했습니다.")}
      }
      validate()
      const data={slot:old.slot,name,accounts,enabled:req.enabled,revision:old.revision+1,digest,secret,block:replace ? null : old.block}
      persist({data})
      if(replace || !data.enabled || JSON.stringify(old.accounts)!==JSON.stringify(data.accounts)) {
        line.recent=[]
        line.incoming=undefined
      }
      line.data=data
      if (replace || old.enabled!==data.enabled || line.state==="module") {
        line.history=[]
        line.last=undefined
        line.attempt=0
        connect(line)
      }
      return status()
    } finally {busy.delete(req.slot)}
  }
  function incoming(account,history=false) {
    const calls=[]
    for(const {data,state,incoming:active,recent=[]} of lines.values()) {
      if(!data.enabled || !data.accounts.includes(account)) continue
      for(const c of recent) {
        const ttl={ring:120000,call:14400000,end:15000}[c.kind]
        const live=state==="online" && c===active && Date.now()-c.at<ttl
        if(history ? Date.now()-c.started>=7200000 : !live || c.owner) continue
        const {owner,...fields}=c
        calls.push({...fields,kind:live?c.kind:"end",slot:data.slot,name:data.name,
          mine:owner===account,taken:!!owner})
      }
    }
    return calls.sort((a,b)=>b.started-a.started)
  }
  function assigned(line,account) {
    return line?.data.enabled && line.data.accounts.includes(account)
  }
  function available(line) {
    const ttl={ring:120000,call:14400000}[line.last?.kind]??0
    return line.state==="online" && !busy.has(line.data.slot) && !line.pending &&
      !(Date.now()<line.nextDial) && !(ttl && Date.now()-line.last.at<ttl)
  }
  function outlets(account) {
    return [...lines.values()].filter(l=>assigned(l,account)).map(l=>({
      slot:l.data.slot,name:l.data.name,revision:l.data.revision,available:available(l)
    }))
  }
  async function dial(account,{slot,revision,phone}) {
    const line=lines.get(slot)
    check(assigned(line,account) && line.data.revision===revision,"담당 회선을 다시 확인하세요.")
    check(typeof phone==="string" && /^(?:010\d{8}|0(?:2|3[1-3]|4[1-4]|5[1-5]|6[1-4])\d{7,8}|070\d{8}|050[2-8]\d{7,8})$/.test(phone),"국내 전화번호를 확인하세요.")
    check(available(line),"회선이 연결되지 않았거나 사용 중입니다.")
    line.nextDial=Date.now()+15000
    const requested=await new Promise(resolve=>{
      // 응답이 유실되면 같은 프로세스의 늦은 응답을 다음 요청에 연결하지 않는다.
      const timer=setTimeout(()=>connect(line),5000)
      line.pending=ok=>{
        clearTimeout(timer)
        line.pending=undefined
        resolve(ok)
      }
      try {line.kill.dial(phone)} catch {line.pending(false)}
    })
    check(requested,"발신 결과를 확인하지 못했습니다. 전화기를 먼저 확인하세요.")
    return {requested}
  }
  function answer(account,id) {
    for(const line of lines.values()) {
      const c=line.incoming
      if(!c || c.id!==id || !line.data.accounts.includes(account)) continue
      check(line.state==="online" && c.kind==="call" && Date.now()-c.at<14400000,"이미 종료된 통화입니다.")
      check(!c.owner || c.owner===account,"다른 직원이 먼저 응답했습니다.")
      c.owner=account
      return {id}
    }
    check(false,"담당 회선과 통화 상태를 확인하세요.")
  }
  const prune=setInterval(()=>{
    for(const line of lines.values()) {
      line.recent=line.recent?.filter(c=>Date.now()-c.started<7200000)
      if(line.incoming && Date.now()-line.incoming.started>=7200000) line.incoming=undefined
    }
  },60000)
  prune.unref()
  return {status,incoming,outlets,dial,answer,save,close(){clearInterval(prune);closed=true;for(const line of lines.values()) stop(line)}}
}

// Beeper Desktop은 메모 서버 PC에서만 호출한다. 클라이언트에는 발신 계정 표시값만 전달한다.
export function smsGateway(tokenFile,transport=fetch) {
  const recent=new Map()
  // 조회 경로는 발신 시 Beeper가 돌려준 값만 사용한다. 본문과 원본 전화번호는 보관하지 않는다.
  const receipts=new Map()
  function remember(id,record) {
    receipts.set(id,record)
    setTimeout(()=>receipts.delete(id),1800000).unref()
  }
  async function status(req,actor,allowed) {
    const owner=hash(actor+"\0"+mobile(req.phone))
    const entry=req.receipt ? receipts.get(req.receipt) : [...receipts.values()].reverse().find(r=>r.owner===owner)
    check(entry && entry.owner===owner,"최근 30분 내 이 번호로 보낸 문자의 조회 기록이 없습니다.")
    const {chatID,accountID,messageID,at}=entry
    if(!messageID) return {at,state:entry.state,reason:entry.reason}
    const msg=await api("chats/"+encodeURIComponent(chatID)+"/messages/"+encodeURIComponent(messageID))
    check(allowed() && msg.chatID===chatID && msg.accountID===accountID && msg.isSender!==false,
      "전송한 문자와 조회 결과가 일치하지 않습니다.")
    const result=msg.sendStatus
    if(result?.status==="SUCCESS") {
      const delivered=entry.peer && Array.isArray(result.deliveredToUsers) && result.deliveredToUsers.includes(entry.peer)
      return {at,state:delivered?"delivered":"sent"}
    }
    if(result?.status==="FAIL_RETRIABLE" || result?.status==="FAIL_PERMANENT") {
      const reason=typeof result.message==="string"?result.message.trim().slice(0,160):undefined
      return {at,state:result.status==="FAIL_RETRIABLE"?"retryable":"failed",reason}
    }
    return {at,state:result?.status==="PENDING"?"pending":"unreported"}
  }
  const mobile=value=>typeof value==="string" ? value.replace(/[ ()-]/g,"").replace(/^010/,"+8210") : ""
  async function api(path,body) {
    let token
    try {token=readFileSync(tokenFile,"utf8").trim()} catch {}
    check(token && !/\s/.test(token),"서버 PC의 Beeper 토큰 설정을 확인하세요.")
    try {
      const response=await transport("http://127.0.0.1:23373/v1/"+path,{
        method:body?"POST":"GET",redirect:"error",signal:AbortSignal.timeout(9000),
        headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
        body:body?JSON.stringify(body):undefined
      })
      if(body && path.endsWith("/messages") && [400,401,403,404,409,413,422,429].includes(response.status)) {
        const reason={
          400:"문자 내용을 확인하세요.",401:"Beeper API 키를 확인하세요.",403:"Beeper 계정의 전송 권한을 확인하세요.",
          404:"대화를 찾을 수 없습니다.",409:"대화 상태가 변경됐습니다.",413:"문자 내용이 너무 깁니다.",
          422:"수신 번호와 문자 내용을 확인하세요.",429:"요청이 많습니다. 잠시 후 다시 시도하세요."
        }[response.status]
        throw Object.assign(new Error("전송 거부 (HTTP "+response.status+") · "+reason),{status:400,rejected:true})
      }
      check(response.ok,[401,403].includes(response.status)?"서버의 Beeper 토큰과 권한을 확인하세요.":"Beeper에서 요청을 거부했습니다. 계정과 번호를 확인하세요.")
      return await response.json()
    } catch(err) {
      if(err.status===400) throw err
      check(false,"서버 PC의 Beeper 실행 상태와 Desktop API 설정을 확인하세요.")
    }
  }
  async function accounts() {
    const items=await api("accounts")
    const list=items.filter(a=>a.accountID && (!a.status || a.status==="connected") &&
      (a.bridge?.type==="gmessages" || /^Google Messages$/i.test(a.network??"")))
      .map(a=>({id:hash(a.accountID),label:a.user?.phoneNumber || a.user?.fullName || a.accountID,accountID:a.accountID}))
    check(list.length,"서버 PC의 Beeper에서 Google Messages를 연결하세요.")
    return list
  }
  return async function handle(req,actor,allowed) {
    check(allowed(),"전화 담당자만 문자를 사용할 수 있습니다.")
    if(req.op==="sms.status") return status(req,actor,allowed)
    if(req.op==="sms.accounts") return (await accounts()).map(({id,label})=>({id,label}))
    const phoneNumber=mobile(req.phone),text=field(req.text,1000)
    check(/^\+8210\d{8}$/.test(phoneNumber) && text,"010 휴대전화 번호와 문자 내용을 확인하세요.")
    const now=Date.now(),key=hash(phoneNumber+"\0"+text)
    for(const [id,until] of recent) if(until<=now) recent.delete(id)
    check(!recent.has(key) && !recent.has(actor),"이미 요청한 문자이거나 전송 중입니다. 같은 내용은 1분간 중복 전송할 수 없습니다.")
    recent.set(key,now+60000)
    recent.set(actor,now+3000)
    const receipt=randomUUID()
    let submitted=false
    try {
      const sender=(await accounts()).find(a=>a.id===req.sender)
      check(sender,"발신 계정을 다시 선택하세요.")
      const {accountID}=sender
      const chat=await api("chats/start",{accountID,user:{phoneNumber},allowInvite:false})
      const peers=chat.participants?.items?.filter(p=>!p.isSelf)
      check(chat.id && chat.accountID===accountID && chat.type==="single" && !chat.merge && !chat.isReadOnly &&
        !chat.participants?.hasMore && peers?.length===1 && !peers[0].cannotMessage && mobile(peers[0].phoneNumber)===phoneNumber,
        "상대 번호가 일치하는 1:1 대화를 확인할 수 없어 보내지 않았습니다.")
      check(allowed(),"전화 담당자 설정이 변경되었습니다.")
      submitted=true
      const record={owner:hash(actor+"\0"+phoneNumber),at:Date.now(),chatID:chat.id,accountID,peer:peers[0].id,state:"pending"}
      remember(receipt,record)
      const result=await api("chats/"+encodeURIComponent(chat.id)+"/messages",{text})
      check(typeof result.pendingMessageID==="string" && result.pendingMessageID && result.chatID===chat.id)
      record.messageID=result.pendingMessageID
      return {requested:true,receipt}
    } catch(err) {
      if(submitted) {
        const record=receipts.get(receipt)
        record.state=err.rejected?"failed":"unknown"
        if(err.rejected) {
          record.reason=err.message
          recent.delete(key)
        }
        check(false,record.reason || "접수 여부가 불확실합니다. 중복 전송에 주의하세요.")
      }
      recent.delete(key)
      throw err
    }
  }
}

/** 서버 관리자와 실행 계정만 읽는 임시 파일에 비밀값을 적는다. 확인이 끝나면 호출한 쪽이 실제 파일로 바꾼다. */
function stageSecret(file,value) {
  const temp=file+"."+randomUUID()+".tmp"
  writeFileSync(temp,"",{flag:"wx",mode:0o600})
  try {
    if(process.platform==="win32") {
      execFileSync(join(process.env.SystemRoot,"System32","icacls.exe"),[temp,"/inheritance:r","/grant:r",
        "*S-1-3-4:F","*S-1-5-18:F","*S-1-5-32-544:F","*S-1-5-19:F"],{windowsHide:true,stdio:"ignore",timeout:5000})
    }
    writeFileSync(temp,value)
    return temp
  } catch(err) {
    try {unlinkSync(temp)} catch {}
    throw err
  }
}

export function beeperMonitor(file,transport=fetch) {
  const state={api:"확인 중",messages:"확인 중"}
  let nextVersion=0,failures=0,running=false,saving=false,refresh=false
  async function save(value,authorize) {
    check(!saving,"다른 관리자가 키를 확인 중입니다.")
    const token=field(value,8192)
    check(/^[!-~]+$/.test(token),"Beeper API 키를 확인하세요.")
    saving=true
    let temp
    try {
      // 실제 키 파일을 교체하기 전에 서버 PC의 계정 조회로 검증한다.
      temp=stageSecret(file,token)
      await smsGateway(temp,transport)({op:"sms.accounts"},"",()=>true)
      authorize()
      renameSync(temp,file)
      temp=undefined
      if(running) refresh=true
      else void poll()
    } catch(err) {
      if(err.status===400) throw err
      check(false,"서버 PC의 Beeper 키 파일 저장 권한을 확인하세요.")
    } finally {
      if(temp) try {unlinkSync(temp)} catch {}
      saving=false
    }
  }
  async function version() {
    try {
      const res=await transport("https://api.beeper.com/desktop/download/win32/x64/stable/com.automattic.beeper.desktop",
        {method:"HEAD",redirect:"manual",signal:AbortSignal.timeout(8000)})
      const url=new URL(res.headers.get("location"))
      const latest=decodeURIComponent(url.pathname).match(/\/Beeper x64 (\d+\.\d+\.\d+)\.exe$/i)?.[1]
      if(url.origin==="https://beeper-desktop.download.beeper.com" && releaseVersion(latest)) state.latest=latest
    } catch { /* 외부 버전 조회 실패는 문자 장애와 구분 */ }
  }
  async function poll() {
    if(running) return
    running=true
    try {
      if(!existsSync(file)) {
        state.api="미설정"
        state.messages="확인 불가"
        if(state.seen) state.alert="Beeper 토큰 파일을 확인하세요."
        return
      }
      if(Date.now()>=nextVersion) {
        nextVersion=Date.now()+21600000
        delete state.latest
        void version()
      }
      let api="응답 없음"
      try {
        const gateway=smsGateway(file,async(url,options)=>{
          const response=await transport(url,options)
          const v=response.headers.get("X-Beeper-Desktop-Version")?.replace(/^v/,"")
          if(releaseVersion(v)) state.running=v
          else delete state.running
          api=response.ok?"연결됨":[401,403].includes(response.status)?"인증 필요":"오류"
          if(response.ok) state.seen=Date.now()
          return response
        })
        await gateway({op:"sms.accounts"},"",()=>true)
        state.messages="연결됨"
        failures=0
        delete state.alert
      } catch(e) {
        state.messages=api==="연결됨"?"연결 확인 필요":"확인 불가"
        if(++failures>=2) state.alert=e.status===400?e.message:"서버의 Beeper 연결을 확인하세요."
      }
      state.api=api
    } finally {
      running=false
      if(refresh) {refresh=false;void poll()}
    }
  }
  return {poll,save,status:()=>({...state,configured:existsSync(file),update:state.running && state.latest ? newer(state.latest,state.running):null})}
}

/*
 * 상품 상세설명 이미지: 파일 하나만 올릴 수 있는 R2 요청에 서명해 돌려준다. 이미지는 브라우저가 R2로 직접 보낸다.
 * 내용 해시와 크기까지 서명하므로 받은 서명으로 다른 파일을 올리거나 다른 이름에 덮어쓸 수 없다. 서명은 약 15분 뒤 만료된다.
 * 덮어쓰기는 관리자가 새 판을 따로 올린 뒤 서버가 원래 이름으로 복사한다.
 */
const IMAGE_BYTES = 10_000_000, IMAGES_PER_DAY = 300
const PLTO = "https://app.playauto.io"
// 저장소 연결 확인에 쓰는 1×1 GIF. 이름이 내용 해시라 여러 번 확인해도 파일은 하나다.
const PROBE = Buffer.from("R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==", "base64")

/** 저장소 설정을 확인해 정리한다. 잘못된 항목을 문구로 알린다. */
function imageConfig(input) {
  const text = (key, max = 256) => typeof input[key] === "string" && input[key].trim().length <= max ? input[key].trim() : ""
  const accountId = text("accountId").toLowerCase(), bucket = text("bucket")
  check(/^[a-f0-9]{32}$/.test(accountId), "계정 ID는 32자리입니다. Cloudflare R2 화면에서 복사해 주세요.")
  check(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket), "버킷 이름을 확인해 주세요.")
  let base
  try { base = new URL(text("publicBaseUrl")) } catch {}
  check(base?.protocol === "https:" && !base.username && !base.password && !base.search && !base.hash, "공개 주소는 https://로 시작해야 합니다.")
  const accessKeyId = text("accessKeyId"), secretAccessKey = text("secretAccessKey")
  check(/^[\w-]+$/.test(accessKeyId), "Access Key ID를 확인해 주세요.")
  check(/^[!-~]+$/.test(secretAccessKey), "Secret Access Key를 확인해 주세요.")
  const detailWidth = input.detailWidth ?? 860
  check(Number.isInteger(detailWidth) && detailWidth >= 100 && detailWidth <= 4000, "상세 이미지 폭은 100~4000px로 입력해 주세요.")
  // 덮어쓴 이미지의 캐시를 지우는 연결은 선택이다. 둘은 한 쌍이다.
  const zoneId = text("zoneId").toLowerCase(), purgeToken = text("purgeToken")
  check(!zoneId || /^[a-f0-9]{32}$/.test(zoneId), "영역 ID는 32자리입니다. Cloudflare의 도메인 개요 화면에서 복사하세요.")
  check(!zoneId === !purgeToken && /^[\w-]*$/.test(purgeToken), "캐시 제거에는 영역 ID와 API 토큰이 모두 필요합니다.")
  return { accountId, bucket, publicBaseUrl:base.href.replace(/\/+$/, ""), accessKeyId, secretAccessKey, detailWidth, ...(zoneId && { zoneId, purgeToken }) }
}

/** R2에 보낼 요청의 서명(SigV4). 적은 머리말은 모두 서명하고, 주소의 물음표 뒤는 이름순으로 넘긴다. */
function signR2(config, { method, path, query = "", headers, sha256 }, at) {
  const host = config.accountId + ".r2.cloudflarestorage.com"
  const stamp = new Date(at).toISOString().replace(/[-:]|\.\d{3}/g, "")
  const signed = Object.entries({ ...headers, host, "x-amz-content-sha256":sha256, "x-amz-date":stamp }).sort(([a], [b]) => a < b ? -1 : 1)
  const names = signed.map(([name]) => name).join(";")
  const canonical = [method, path, query, ...signed.map(([name, value]) => name + ":" + value), "", names, sha256].join("\n")
  const scope = [stamp.slice(0, 8), "auto", "s3", "aws4_request"]
  const hmac = (secret, value) => createHmac("sha256", secret).update(value).digest()
  const secret = scope.reduce(hmac, "AWS4" + config.secretAccessKey)
  const signature = hmac(secret, ["AWS4-HMAC-SHA256", stamp, scope.join("/"), hash(canonical)].join("\n")).toString("hex")
  return { url:"https://" + host + path + (query && "?" + query), headers:{ "x-amz-content-sha256":sha256, "x-amz-date":stamp,
    authorization:"AWS4-HMAC-SHA256 Credential=" + config.accessKeyId + "/" + scope.join("/") + ", SignedHeaders=" + names + ", Signature=" + signature } }
}

const imageFile = (sha256, type) => sha256.slice(0, 32) + (type === "image/gif" ? ".gif" : ".jpg")
const isImage = (sha256, type) => typeof sha256 === "string" && /^[a-f0-9]{64}$/.test(sha256) && ["image/jpeg", "image/gif"].includes(type)

// 덮어쓸 수 있는 주소는 짧게만 저장하게 한다. 판마다 따로 두는 파일은 내용이 바뀌지 않는다.
const SHORT_CACHE = "public, max-age=300", LONG_CACHE = "public, max-age=31536000, immutable"
const imageType = id => id.endsWith(".gif") ? "image/gif" : "image/jpeg"

function signImage(config, { sha256, size, type, file = imageFile(sha256, type), cache = SHORT_CACHE }, at) {
  const key = "whui/" + file
  const headers = { "cache-control":cache, "content-type":type }
  // 길이는 보내는 쪽이 자동으로 붙인다. 서명에만 넣어 신고한 크기와 다르면 거절되게 한다.
  const signed = signR2(config, { method:"PUT", path:"/" + config.bucket + "/" + key, headers:{ ...headers, "content-length":String(size) }, sha256 }, at)
  return { upload:signed.url, url:config.publicBaseUrl + "/" + key, headers:{ ...headers, ...signed.headers } }
}

export function imageGateway(file, now = Date.now, transport = fetch) {
  const used = new Map()
  let saving = false
  function settings() {
    try { return imageConfig(JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""))) } catch {}
  }
  /** 직원이 쓰는 순서 그대로 확인한다: 올리기, 공개 주소에서 열기, 플토 화면에서 올릴 수 있는지(CORS). */
  async function verify(config) {
    const signed = signImage(config, { sha256:hash(PROBE), size:PROBE.length, type:"image/gif" }, now())
    const call = (url, options, message) => transport(url, { redirect:"error", signal:AbortSignal.timeout(15000), ...options })
      .catch(() => check(false, message))
    const put = await call(signed.upload, { method:"PUT", headers:signed.headers, body:PROBE },
      "Cloudflare R2에 연결하지 못했습니다. 계정 ID와 서버 PC의 인터넷 연결을 확인해 주세요.")
    check(put.status !== 404, "버킷을 찾을 수 없습니다. 버킷 이름과 계정 ID를 확인해 주세요.")
    check(put.status !== 401 && put.status !== 403, "R2가 키를 거부했습니다. 키 값, 버킷 이름과 쓰기 권한, 서버 PC의 시계를 확인해 주세요.")
    check(put.ok, "R2에 시험 이미지를 올리지 못했습니다(HTTP " + put.status + ").")
    const closed = "시험 이미지가 공개 주소에서 열리지 않습니다. 이 버킷에 연결한 공개 주소인지 확인해 주세요."
    const shown = await call(signed.url, {}, closed)
    check(shown.ok && Buffer.from(await shown.arrayBuffer().catch(() => new ArrayBuffer(0))).equals(PROBE), closed)
    const cors = "버킷의 CORS 정책이 없거나 다릅니다. 아래 정책을 버킷에 추가하고 잠시 뒤 다시 저장해 주세요."
    const asked = Object.keys(signed.headers).sort()
    const preflight = await call(signed.upload, { method:"OPTIONS", headers:{ origin:PLTO,
      "access-control-request-method":"PUT", "access-control-request-headers":asked.join(",") } }, cors)
    const list = name => (preflight.headers.get(name) ?? "").toLowerCase().split(",").map(v => v.trim())
    const allowed = list("access-control-allow-headers")
    check(preflight.ok && [PLTO, "*"].includes(preflight.headers.get("access-control-allow-origin")) &&
      list("access-control-allow-methods").includes("put") && asked.every(name => allowed.includes(name)), cors)
    if (config.zoneId) check(await purge(config, signed.url), "Cloudflare 캐시를 지우지 못했습니다. 공개 주소 도메인의 영역 ID와 ‘캐시 제거’ 권한이 있는 API 토큰인지 확인하세요.")
  }
  /** Cloudflare가 저장해 둔 이전 이미지를 지운다. */
  async function purge({ zoneId, purgeToken }, url) {
    try {
      const res = await transport("https://api.cloudflare.com/client/v4/zones/" + zoneId + "/purge_cache", { method:"POST", redirect:"error", signal:AbortSignal.timeout(10000),
        headers:{ authorization:"Bearer " + purgeToken, "content-type":"application/json" }, body:JSON.stringify({ files:[url] }) })
      return res.ok && (await res.json()).success === true
    } catch { return false }
  }
  async function copy(config, from, to, cache) {
    const headers = { "cache-control":cache, "content-type":imageType(to), "x-amz-copy-source":"/" + config.bucket + "/whui/" + from, "x-amz-metadata-directive":"REPLACE" }
    const signed = signR2(config, { method:"PUT", path:"/" + config.bucket + "/whui/" + to, headers, sha256:hash("") }, now())
    let res, text = ""
    try {
      res = await transport(signed.url, { method:"PUT", headers:{ ...headers, ...signed.headers }, redirect:"error", signal:AbortSignal.timeout(15000) })
      text = await res.text()
    } catch { check(false, "이미지 저장소의 응답을 받지 못했습니다. 이미지가 바뀌었는지 확인하고 다시 시도하세요.") }
    check(res.status !== 404, "저장소에서 이미지를 찾지 못했습니다. 버킷 설정이 바뀌었는지 확인하세요.")
    // 복사는 실패해도 200으로 답할 수 있어 결과까지 확인한다.
    check(res.ok && text.includes("<CopyObjectResult"), "이미지 저장소가 덮어쓰기를 거부했습니다(HTTP " + res.status + ").")
  }
  /** 지금 이미지를 따로 보관하고 그 파일 이름을 돌려준다. 이미 있는 보관본에 덮어쓰지 않도록 새 이름을 쓴다. */
  async function keep(id) {
    const file = randomUUID().replaceAll("-", "") + id.slice(-4)
    await copy(connected(), id, "versions/" + file, LONG_CACHE)
    return file
  }
  /** 보관한 판을 원래 주소에 덮어쓰고 캐시를 지웠는지 돌려준다. */
  async function put({ id, url }, file) {
    const config = connected()
    await copy(config, "versions/" + file, id, SHORT_CACHE)
    return !!config.zoneId && purge(config, url)
  }
  function connected() {
    const config = settings()
    check(config, "시스템 관리에서 이미지 저장소를 연결하세요.")
    return config
  }
  async function save(input, authorize) {
    check(input && typeof input === "object")
    check(!saving, "다른 관리자가 저장소를 확인 중입니다.")
    const old = settings()
    const given = key => typeof input[key] === "string" && input[key].trim()
    // 키를 비워 두면 저장된 키를 쓴다. 둘은 한 쌍이고 다른 계정으로 보내지 않는다.
    const keep = old && !given("accessKeyId") && !given("secretAccessKey") && given("accountId") && input.accountId.trim().toLowerCase() === old.accountId
    // 캐시 제거를 모르는 이전 화면에서 저장하면 그대로 두고, 토큰만 비우면 같은 영역에서만 저장된 토큰을 쓴다.
    const zone = input.zoneId === undefined ? { zoneId:old?.zoneId, purgeToken:old?.purgeToken }
      : !given("purgeToken") && given("zoneId") && input.zoneId.trim().toLowerCase() === old?.zoneId ? { purgeToken:old.purgeToken } : {}
    const config = imageConfig({ ...input, ...zone, ...(keep && { accessKeyId:old.accessKeyId, secretAccessKey:old.secretAccessKey }) })
    saving = true
    let temp
    try {
      await verify(config)
      authorize()
      temp = stageSecret(file, JSON.stringify(config, null, 2))
      renameSync(temp, file)
      temp = undefined
    } catch (err) {
      if (err.status === 400) throw err
      check(false, "서버 PC의 이미지 저장소 설정 파일 저장 권한을 확인하세요.")
    } finally {
      if (temp) try { unlinkSync(temp) } catch {}
      saving = false
    }
  }
  /** 관리 화면용. 비밀 키는 내보내지 않고 Access Key ID는 끝 4자리만 보인다. */
  function status() {
    const config = settings()
    if (!config) return { configured:false }
    const { accountId, bucket, publicBaseUrl, detailWidth, zoneId } = config
    return { configured:true, accountId, bucket, publicBaseUrl, detailWidth, key:config.accessKeyId.slice(-4), ...(zoneId && { zoneId }) }
  }
  /** file을 주면 그 이름으로 올린다. 덮어쓸 새 판은 versions/에 먼저 올린다. */
  function handle(req, account, file) {
    const config = settings()
    if (req.op === "image.config") return { ready:!!config, width:config?.detailWidth }
    check(config, "시스템 관리에서 이미지 저장소를 연결하세요.")
    const { sha256, size, type } = req
    check(isImage(sha256, type))
    check(Number.isInteger(size) && size > 0 && size <= IMAGE_BYTES, "이미지는 10MB까지 올릴 수 있습니다.")
    const at = now()
    const day = new Date(at + 32400000).toISOString().slice(0, 10)
    const count = used.get(account)?.day === day ? used.get(account).count : 0
    check(count < IMAGES_PER_DAY, "오늘 올릴 수 있는 이미지 수(" + IMAGES_PER_DAY + "장)를 넘었습니다.")
    used.set(account, { day, count:count + 1 })
    return signImage(config, { sha256, size, type, ...(file && { file }), ...(file?.startsWith("versions/") && { cache:LONG_CACHE }) }, at)
  }
  /** 저장소의 whui/ 아래에 있는 이미지. 보관함을 만들기 전이나 이전 버전에서 올린 이미지를 찾는다. */
  async function files() {
    const config = settings(), found = [], probe = imageFile(hash(PROBE), "image/gif")
    let next = ""
    for (let page = 0; config && page < 20; page++) {
      const query = (next && "continuation-token=" + encodeURIComponent(next) + "&") + "list-type=2&prefix=whui%2F"
      const { url, headers } = signR2(config, { method:"GET", path:"/" + config.bucket, query, headers:{}, sha256:hash("") }, now())
      const res = await transport(url, { headers, redirect:"error", signal:AbortSignal.timeout(15000) })
      if (!res.ok) throw Error("HTTP " + res.status)
      const xml = await res.text()
      for (const [, item] of xml.matchAll(/<Contents>(.*?)<\/Contents>/gs)) {
        const id = item.match(/<Key>whui\/([a-f0-9]{32}\.(?:jpg|gif))<\/Key>/)?.[1]
        const added = Date.parse(item.match(/<LastModified>([^<]+)</)?.[1])
        if (id && id !== probe) found.push({ id, url:config.publicBaseUrl + "/whui/" + id, added:added || now() })
      }
      next = xml.match(/<NextContinuationToken>([^<]+)</)?.[1].replace(/&amp;/g, "&") ?? ""
      if (!next) break
    }
    return found
  }
  function locate(sha256, type, id = imageFile(sha256, type)) {
    const config = connected()
    return { id, url:config.publicBaseUrl + "/whui/" + id }
  }
  return Object.assign(handle, { status, save, files, locate, keep, put })
}

const PURPOSES = ["shipping", "notice", "brand", "cert", "guide", "detail", "thumbnail"]
const SCAN_EVERY = 3600000, SCAN_WAIT = 4000
/**
 * 이미지 보관함. 이미지는 R2에, 이름·용도·대상·사용 횟수와 세트는 여기에 둔다. 지우지 않고 숨기기만 한다.
 * 덮어쓰면 주소는 그대로 두고 내용만 바꾸며, 이전 판은 R2의 whui/versions/에 남긴다.
 */
export function imageShelf(db, images, now = Date.now) {
  db.exec("CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY, body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS image_sets (id TEXT PRIMARY KEY, body TEXT NOT NULL)")
  const rows = table => db.prepare("SELECT id, body FROM " + table).all().map(r => ({ id:r.id, ...JSON.parse(r.body) }))
  const read = id => {
    const row = typeof id === "string" && db.prepare("SELECT body FROM images WHERE id=?").get(id)
    check(row, "이미지를 찾을 수 없습니다. 보관함을 다시 불러와 주세요.")
    return { id, ...JSON.parse(row.body) }
  }
  const write = ({ id, ...body }) => {
    db.prepare("INSERT INTO images VALUES (?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body").run(id, JSON.stringify(body))
    return { id, ...body }
  }
  const several = (ids, max) => {
    check(Array.isArray(ids) && ids.length > 0 && ids.length <= max)
    return [...new Set(ids)].map(read)
  }
  const side = value => { check(Number.isInteger(value) && value >= 0 && value <= 100000); return value }
  const FIELDS = { name:v => { const name = field(v, 100); check(name, "이미지 이름을 입력해 주세요."); return name },
    purpose:v => { check(v === null || PURPOSES.includes(v)); return v },
    brand:v => field(v, 100), product:v => field(v, 300), code:v => field(v, 100),
    hidden:v => { check(typeof v === "boolean"); return v } }
  let scanned = -Infinity, scanning
  function scan() {
    if (scanning || !images.files || now() - scanned < SCAN_EVERY) return scanning
    return scanning = images.files().then(found => {
      const known = db.prepare("SELECT 1 FROM images WHERE id=?")
      for (const { id, url, added } of found) if (!known.get(id))
        write({ id, url, name:"이전에 올린 이미지 " + id.slice(0, 6), purpose:null, brand:"", product:"", code:"", width:0, height:0, added, by:"", used:0 })
      scanned = now()
    // 목록 권한이 없거나 연결이 끊겨도 이미 기록한 이미지는 쓸 수 있다. 다음에 열 때 다시 찾는다.
    }).catch(() => {}).finally(() => { scanning = undefined })
  }
  /**
   * 올릴 이미지의 이름. 원래는 내용 해시지만, 한 번이라도 덮어쓴 이름에는 처음 이미지를 다시 올려도 쓰지 않는다.
   * 그대로 쓰면 덮어쓴 내용이 말없이 되돌아간다.
   */
  function vacant(sha256, type) {
    check(isImage(sha256, type))
    for (let n = 0, id = imageFile(sha256, type);; id = imageFile(hash(sha256 + ":" + ++n), type)) {
      const row = db.prepare("SELECT body FROM images WHERE id=?").get(id)
      if (!row || !JSON.parse(row.body).shared) return id
    }
  }
  const changing = new Set()
  /** next: 새로 올린 파일 또는 되돌릴 판. 이전 판을 먼저 보관하고 기록한 뒤에 덮어써, 도중에 끊겨도 원래 이미지를 잃지 않는다. */
  async function overwrite(req, by, next) {
    const start = read(req.id)
    check(req.version === (start.shared?.version ?? 1), "그사이 다른 직원이 이 이미지를 바꿨습니다. 보관함을 다시 불러와 확인하세요.")
    check(!changing.has(start.id), "다른 직원이 이 이미지를 바꾸는 중입니다. 잠시 후 확인하세요.")
    const target = next(start)
    changing.add(start.id)
    try {
      if (!start.shared) {
        const file = await images.keep(start.id)
        write({ ...read(start.id), shared:{ version:1, at:start.added, by:start.by, file, previous:[] } })
      }
      const purged = await images.put(start, target.file)
      // 기다리는 사이 고친 이름과 용도를 지킨다.
      const image = read(start.id), { previous, version, at, by:who, file } = image.shared
      const reach = purged || image.quick ? "soon" : "stuck"
      return { reach, images:[write({ ...image, width:target.width, height:target.height, quick:reach === "soon",
        shared:{ version:version + 1, at:now(), by, file:target.file, previous:[{ version, at, by:who, file, width:image.width, height:image.height }, ...previous] } })] }
    } finally { changing.delete(start.id) }
  }
  const any = () => !!db.prepare("SELECT 1 FROM images LIMIT 1").get()
  function handle(req, by, manager) {
    const { op } = req
    if (op === "image.replace" || op === "image.restore")
      check(manager, "이미지 덮어쓰기는 관리자만 할 수 있습니다.")
    if (op === "image.replace") return overwrite(req, by, image => {
      check(isImage(req.sha256, req.type))
      check(req.type === imageType(image.id), "움직이는 GIF와 일반 이미지는 서로 덮어쓸 수 없습니다.")
      const file = imageFile(req.sha256, req.type)
      check(file !== (image.shared?.file ?? image.id), "지금 이미지와 같은 이미지입니다.")
      return { file, width:side(req.width), height:side(req.height) }
    })
    if (op === "image.restore") return overwrite(req, by, image => {
      const old = image.shared?.previous.find(p => p.version === req.to)
      check(old, "되돌릴 이미지를 찾을 수 없습니다. 보관함을 다시 불러오세요.")
      return old
    })
    if (op === "image.list") {
      const list = () => ({ canReplace:manager, images:rows("images"), sets:rows("image_sets").sort((a, b) => a.added - b.added) })
      const found = scan()
      return found ? Promise.race([found, new Promise(done => setTimeout(done, SCAN_WAIT).unref())]).then(list) : list()
    }
    if (op === "image.add") {
      const { id, url } = images.locate(req.sha256, req.type, vacant(req.sha256, req.type))
      const old = db.prepare("SELECT body FROM images WHERE id=?").get(id)
      // 같은 이미지를 다시 올리면 정리해 둔 이름과 용도를 지킨다.
      if (old) return { images:[write({ id, ...JSON.parse(old.body), hidden:false })] }
      const text = Object.fromEntries(["name", "purpose", "brand", "product", "code"].map(key => [key, FIELDS[key](req[key])]))
      return { images:[write({ id, url, ...text, width:side(req.width), height:side(req.height), added:now(), by, used:0, quick:true })] }
    }
    if (op === "image.update") {
      const { patch } = req
      check(patch && typeof patch === "object" && Object.keys(patch).length > 0 && Object.keys(patch).every(key => Object.hasOwn(FIELDS, key)))
      const next = Object.fromEntries(Object.entries(patch).map(([key, value]) => [key, FIELDS[key](value)]))
      // 상품 이름을 직접 고치면 올릴 때 적어 둔 상품코드는 더 맞지 않는다.
      if ("product" in next && !("code" in next)) next.code = ""
      return { images:several(req.ids, 200).map(image => write({ ...image, ...next })) }
    }
    if (op === "image.use") return { images:several(req.ids, 200).map(image => write({ ...image, used:image.used + 1, lastUsed:now() })) }
    if (op === "image.size") {
      const image = read(req.id)
      return { images:[image.width ? image : write({ ...image, width:side(req.width), height:side(req.height) })] }
    }
    if (op === "image.set") {
      const name = field(req.name, 40), list = several(req.images, 50).map(image => image.id)
      check(name, "세트 이름을 입력해 주세요.")
      check(!rows("image_sets").some(set => set.name === name), "같은 이름의 세트가 있습니다. 다른 이름을 입력해 주세요.")
      db.prepare("INSERT INTO image_sets VALUES (?,?)").run(randomUUID(), JSON.stringify({ name, images:list, by, added:now() }))
    } else {
      check(op === "image.unset")
      check(db.prepare("DELETE FROM image_sets WHERE id=?").run(field(req.id, 36)).changes === 1, "이미 푼 세트입니다.")
    }
    return { sets:rows("image_sets").sort((a, b) => a.added - b.added) }
  }
  return Object.assign(handle, { any, vacant })
}

const LEASE = 180000, PRICE_RETRY = 600000, PRICE_TRIES = 5, DAY = 86400000
/**
 * 가격 조정 기록과 원복 예약. 플토에는 여기서 연결하지 않는다. 저장과 원복은 직원의 플토 탭이 하고 결과를 여기에 적는다.
 * 플토에 저장하기 전에 원래 가격부터 남겨, 도중에 창이 닫혀도 무엇을 되돌릴지 알 수 있다.
 * 한 번에 한 탭만 처리하도록 임대(lease)를 준다. 3분 동안 소식이 없으면 다른 탭이 이어받는다.
 * 상품의 상태: waiting 저장 확인 전 · changed 조정됨 · failed 저장 안 됨 · restored 원복됨 · kept 다른 가격이라 그대로 둠 · gone 찾을 수 없음
 */
export function priceBook(db, now = Date.now) {
  db.exec("CREATE TABLE IF NOT EXISTS price_runs (id TEXT PRIMARY KEY, body TEXT NOT NULL); " +
    "CREATE TABLE IF NOT EXISTS price_items (run TEXT, id TEXT, state TEXT, body TEXT NOT NULL, PRIMARY KEY (run, id))")
  const tally = db.prepare("SELECT state, COUNT(*) AS n FROM price_items WHERE run=? GROUP BY state")
  const counts = id => Object.fromEntries(tally.all(id).map(r => [r.state, r.n]))
  const left = id => { const n = counts(id); return (n.waiting ?? 0) + (n.changed ?? 0) }
  const read = id => {
    const row = typeof id === "string" && db.prepare("SELECT body FROM price_runs WHERE id=?").get(id)
    check(row, "가격 조정 기록을 찾을 수 없습니다. 새로고침해 주세요.")
    return JSON.parse(row.body)
  }
  const write = run => {
    run.version++
    db.prepare("INSERT INTO price_runs VALUES (?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body").run(run.id, JSON.stringify(run))
    return show(run)
  }
  const held = run => !!run.lease && run.lease.until > now()
  const due = run => run.state !== "done" && run.due !== null && run.due <= now()
  const ready = run => due(run) && !held(run) && run.tries < PRICE_TRIES && (run.retry ?? 0) <= now()
  // 임대 번호는 처리하는 탭만 안다.
  const show = ({ lease, ...run }) => ({ ...run, busy:held({ lease }), counts:counts(run.id) })
  const rows = () => db.prepare("SELECT body FROM price_runs").all().map(r => JSON.parse(r.body))
  const note = (run, kind, by, more = {}) => { run.log.push({ at:now(), kind, by, ...more }); if (run.log.length > 100) run.log.splice(1, 1) }
  const date = value => {
    check(value === null || (Number.isSafeInteger(value) && value > now() && value < now() + 366 * DAY), "원복일은 내일부터 1년 안으로 고르세요.")
    return value
  }
  const owned = req => {
    const run = read(req.id)
    check(run.lease && run.lease.token === req.token, "다른 화면에서 이 가격 조정을 처리하고 있습니다.")
    run.lease.until = now() + LEASE
    return run
  }
  const whole = (value, min) => { check(Number.isSafeInteger(value) && value >= min); return value }
  const whose = db.prepare("SELECT i.run, r.body FROM price_items i JOIN price_runs r ON r.id=i.run WHERE i.id=? AND i.state IN ('waiting','changed')")
  function add(run, items) {
    check(Array.isArray(items) && items.length > 0 && items.length <= 100)
    const insert = db.prepare("INSERT INTO price_items VALUES (?,?,'waiting',?)")
    for (const item of items) {
      const id = field(item?.id, 20)
      check(/^[1-9]\d*$/.test(id))
      // 같은 상품이 두 기록에 들어가면 어느 가격으로 되돌릴지 정할 수 없다.
      check(!whose.all(id).some(r => JSON.parse(r.body).state !== "done"), "이미 조정 중인 상품이 있습니다. 먼저 원복하거나 끝내 주세요.")
      const body = { product:whole(item.product, 1), before:whole(item.before, 1), after:whole(item.after, 1) }
      check(body.before !== body.after)
      for (const [key, max] of [["title", 300], ["masterCode", 100], ["code", 100], ["shopCode", 20], ["shop", 60], ["account", 100]]) body[key] = field(item[key] ?? "", max)
      insert.run(run.id, id, JSON.stringify(body))
      run.title ??= body.title
      if (!run.shops.includes(body.shop)) run.shops.push(body.shop)
    }
  }
  const lease = run => { run.lease = { token:randomUUID(), until:now() + LEASE }; return run.lease.token }
  /** 되돌릴 상품이 남지 않았으면 끝낸다. 원복한 것이 있으면 상품전송 확인을 기다린다. */
  const settle = run => {
    delete run.lease
    if (left(run.id)) { run.state = "active"; return }
    run.state = "done"
    run.ended = now()
    run.transfer = !!counts(run.id).restored
  }
  function apply(req, by) {
    const { op } = req
    if (op === "price.list") {
      const all = rows(), done = all.filter(r => r.state === "done").sort((a, b) => b.ended - a.ended)
      return { runs:[...all.filter(r => r.state !== "done").sort((a, b) => b.at - a.at), ...done.slice(0, 100)].map(show) }
    }
    if (op === "price.held") return { held:db.prepare("SELECT i.id, r.body FROM price_items i JOIN price_runs r ON r.id=i.run WHERE i.state IN ('waiting','changed')").all()
      .map(r => ({ id:r.id, run:JSON.parse(r.body) })).filter(r => r.run.state !== "done").map(r => ({ id:r.id, run:r.run.id, due:r.run.due })) }
    if (op === "price.items") return { run:show(read(req.id)), items:db.prepare("SELECT id, state, body FROM price_items WHERE run=? ORDER BY rowid").all(req.id)
      .map(r => ({ id:r.id, state:r.state, ...JSON.parse(r.body) })) }
    if (op === "price.create") {
      check(["raise", "lower"].includes(req.direction) && Number.isInteger(req.rate) && req.rate > 0 && req.rate < 10000)
      const run = { id:randomUUID(), version:0, at:now(), by, direction:req.direction, rate:req.rate, due:date(req.due), state:"applying", tries:0, shops:[], log:[] }
      const token = lease(run)
      note(run, "create", by, { due:run.due })
      add(run, req.items)
      return { run:write(run), token }
    }
    if (op === "price.claim") {
      const run = read(req.id), auto = req.auto === true
      check(run.state !== "done", "이미 끝난 가격 조정입니다.")
      check(!held(run), "다른 화면에서 이 가격 조정을 처리하고 있습니다.")
      check(!auto || ready(run), "아직 원복할 때가 아닙니다.")
      const token = lease(run)
      run.state = "restoring"
      if (auto) run.tries++
      return { run:write(run), token }
    }
    if (op === "price.add") { const run = owned(req); check(run.state === "applying"); add(run, req.items); return { run:write(run) } }
    if (op === "price.renew") return { run:write(owned(req)) }
    if (op === "price.report") {
      const run = owned(req), allowed = run.state === "applying" ? ["changed", "failed"] : ["restored", "kept", "gone"]
      check(Array.isArray(req.results) && req.results.length > 0 && req.results.length <= 200)
      for (const { id, state, price } of req.results) {
        check(allowed.includes(state))
        const row = db.prepare("SELECT state, body FROM price_items WHERE run=? AND id=?").get(run.id, String(id))
        check(row && ["waiting", "changed"].includes(row.state))
        const body = { ...JSON.parse(row.body), ...(price === undefined ? {} : { last:whole(price, 0) }) }
        db.prepare("UPDATE price_items SET state=?, body=? WHERE run=? AND id=?").run(state, JSON.stringify(body), run.id, String(id))
      }
      return { run:write(run) }
    }
    if (op === "price.finish") {
      const run = owned(req), applying = run.state === "applying"
      const error = req.error === undefined ? undefined : field(req.error, 300)
      settle(run)
      note(run, applying ? "apply" : "restore", by, { auto:req.auto === true || undefined, error, counts:counts(run.id) })
      if (!applying && run.state === "active") { run.error = error || "원복하지 못한 상품이 있습니다."; run.retry = now() + PRICE_RETRY }
      else delete run.error
      return { run:write(run) }
    }
    const run = read(req.id)
    check(run.version === req.version, "다른 직원이 먼저 변경했습니다. 새로고침 후 확인해 주세요.")
    if (op === "price.sent") {
      check(run.transfer)
      run.transfer = false
      note(run, "sent", by)
    } else {
      check(run.state !== "done" && !held(run), "처리 중이거나 이미 끝난 가격 조정입니다.")
      if (op === "price.due") {
        run.due = date(req.due)
        run.tries = 0
        delete run.retry
        delete run.error
        note(run, "due", by, { due:run.due })
      } else {
        check(op === "price.close")
        delete run.lease
        Object.assign(run, { state:"done", ended:now(), transfer:false })
        delete run.error
        note(run, "close", by)
      }
    }
    return { run:write(run) }
  }
  function handle(req, by) {
    db.exec("BEGIN IMMEDIATE")
    try {
      const result = apply(req, by)
      db.exec("COMMIT")
      return result
    } catch (err) {
      db.exec("ROLLBACK")
      throw err
    }
  }
  /** 메모 목록과 함께 보내는 요약. due는 지금 원복할 기록 번호, alert는 사람이 확인할 기록 수다. */
  function summary() {
    const all = rows(), open = all.filter(r => r.state !== "done")
    return { active:open.length, due:open.filter(ready).map(r => r.id),
      alert:open.filter(r => r.error || (r.state !== "active" && !held(r))).length + all.filter(r => r.transfer).length }
  }
  return Object.assign(handle, { summary })
}

const RELEASE = 30 * 60000, REPEAT_DAYS = 7, KST = 9 * 3600000
export const LATER = ["쇼핑몰 답변을 기다림", "구매자에게 확인 중", "플토에 맞는 상태가 없음"]
/**
 * 주문재확인의 담당자와 처리 기록. 주문 내용은 두지 않고 플토 주문 식별자(uniq)와 상태, 직원, 시각만 남긴다.
 * 먼저 맡은 직원 한 명만 담당이 된다. 30분 동안 진행이 없으면 담당이 풀린다.
 */
export function recheckBook(db, now = Date.now) {
  db.exec("CREATE TABLE IF NOT EXISTS rechecks (id TEXT PRIMARY KEY, updated INTEGER, body TEXT NOT NULL)")
  const read = id => JSON.parse(db.prepare("SELECT body FROM rechecks WHERE id=?").get(id)?.body ?? '{"log":[]}')
  const held = r => !!r.owner && r.owner.at + RELEASE > now()
  const waiting = r => !!r.later && r.later.until > now()
  // 직원 PC의 시계가 달라도 되도록 시각 대신 지난 시간을 보낸다.
  const show = (id, r) => ({
    id,
    owner:held(r) ? { by:r.owner.by, from:r.owner.from, minutes:Math.floor((now() - r.owner.at) / 60000) } : undefined,
    released:!!r.owner && !held(r) || undefined,
    later:waiting(r) ? { by:r.later.by, reason:r.later.reason } : undefined,
    done:r.done ? now() - r.done : undefined,
    log:r.log.slice(-5),
  })
  const list = () => db.prepare("SELECT id, body FROM rechecks ORDER BY updated DESC LIMIT 100").all().map(r => show(r.id, JSON.parse(r.body)))
  const midnight = days => (Math.floor((now() + KST) / DAY) + days) * DAY - KST
  function handle(req, by, staff) {
    const { op } = req, id = field(req.id, 20)
    check(/^[1-9]\d*$/.test(id))
    const r = read(id)
    const note = (kind, more = {}) => { r.log.push({ at:now(), kind, by, ...more }); r.log = r.log.slice(-50) }
    const status = value => { const s = field(value, 20); check(/^[가-힣]+$/.test(s)); return s }
    if (op === "recheck.take") {
      // 다른 직원이 담당 중이면 바꾸지 않고 누가 맡았는지 돌려준다.
      if (held(r) && r.owner.by !== by) return { rechecks:list() }
      r.owner = { ...(held(r) ? r.owner : {}), by, at:now() }
      delete r.later
      delete r.done
    } else {
      check(held(r) && r.owner.by === by, "담당이 풀렸거나 다른 직원이 맡았습니다. 클레임 목록에서 다시 확인해 주세요.")
      delete r.owner
      if (op === "recheck.later") {
        check(LATER.includes(req.reason))
        r.later = { by, reason:req.reason, until:midnight(1) }
        note("later", { reason:req.reason })
      } else if (op === "recheck.repeat") {
        const to = status(req.to)
        r.later = { by, reason:"되돌아오는 반복 건", until:midnight(REPEAT_DAYS) }
        note("repeat", { to })
      } else if (op === "recheck.hand") {
        check(staff.includes(req.to) && req.to !== by, "담당을 넘길 직원을 확인해 주세요.")
        r.owner = { by:req.to, from:by, at:now() }
        note("hand", { to:req.to })
      } else {
        check(op === "recheck.done")
        r.done = now()
        note("done", { from:status(req.from), to:status(req.to) })
      }
    }
    db.prepare("INSERT OR REPLACE INTO rechecks VALUES (?,?,?)").run(id, now(), JSON.stringify(r))
    return { rechecks:list() }
  }
  return Object.assign(handle, { list })
}

export function createStore(path, users = {}, releases, configuredCompany, runtime, sms=smsGateway(join(dirname(path),"beeper.token")),monitor,images=imageGateway(join(dirname(path),"r2.json"))) {
  const staff = Object.values(users).map(u => u.id)
  check(new Set(staff).size === staff.length &&
    staff.every(id => /^[가-힣\w.-]{1,32}$/u.test(id)) &&
    new Set(Object.values(users).map(u => u.hash)).size === staff.length &&
    Object.values(users).every(u => /^[a-f0-9]{64}$/.test(u.hash)), "직원 ID와 키 해시 설정을 확인하세요.")
  const tenants = new Set(Object.keys(users).map(key => key.split(":")[0]))
  if (configuredCompany !== undefined) tenants.add(String(configuredCompany))
  check(tenants.size === 1 && /^[1-9]\d*$/.test([...tenants][0]) && Object.keys(users).every(key => /^\d+:\d+$/.test(key)), "한 서버에는 같은 회사의 계정만 등록하세요.")
  const db = new DatabaseSync(path)
  db.exec("CREATE TABLE IF NOT EXISTS notes (id TEXT PRIMARY KEY, body TEXT); CREATE TABLE IF NOT EXISTS owner (company TEXT PRIMARY KEY)")
  db.exec("CREATE TABLE IF NOT EXISTS deployments (device TEXT PRIMARY KEY, account TEXT, running TEXT, disk TEXT, seen INTEGER)")
  const company = [...tenants][0]
  const owner = db.prepare("SELECT company FROM owner").get()
  if (!owner) db.prepare("INSERT INTO owner VALUES (?)").run(company)
  else check(owner.company === company, "다른 회사의 데이터베이스입니다.")
  db.exec("CREATE TABLE IF NOT EXISTS members (account TEXT PRIMARY KEY, id TEXT UNIQUE, hash TEXT, disabled INTEGER)")
  db.exec("CREATE TABLE IF NOT EXISTS profiles (account TEXT PRIMARY KEY, login TEXT, name TEXT, alias TEXT, last INTEGER)")
  // login이 NULL이면 기존 설정 파일의 관리자 키도 해제한 계정이다.
  db.exec("CREATE TABLE IF NOT EXISTS admins (account TEXT PRIMARY KEY, login TEXT)")
  // 플레이오토 메모(주문·상품)의 중요 표시. 메모 자체는 플레이오토에 있고 여기에는 메모 번호와 대상만 둔다.
  db.exec("CREATE TABLE IF NOT EXISTS flags (memo TEXT PRIMARY KEY, body TEXT)")
  const shelf = imageShelf(db, images)
  const prices = priceBook(db)
  const rechecks = recheckBook(db)
  const flags = () => db.prepare("SELECT memo, body FROM flags").all().map(r => ({ memo:r.memo, ...JSON.parse(r.body) }))
  const role = db.prepare("SELECT login FROM admins WHERE account=?")
  function access(account) {
    const row = role.get(account)
    return { login:row?.login, legacy:!row && users[account]?.admin === true && !!users[account].hash }
  }
  // 원래 화면 전환 기록(src/lib/fallback-log.ts). 직원은 서버마다 다른 소금으로 만든 8자 별칭으로만 구분하고, 90일 뒤 지운다.
  db.exec("CREATE TABLE IF NOT EXISTS events (at INTEGER, who TEXT, body TEXT); CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)")
  if (!db.prepare("SELECT value FROM meta WHERE key='salt'").get()) db.prepare("INSERT INTO meta VALUES ('salt',?)").run(randomBytes(16).toString("hex"))
  const salt = db.prepare("SELECT value FROM meta WHERE key='salt'").get().value
  const KINDS = ["shell","table","edit","return"], REASONS = ["missing","hard","error","habit","skip"]
  const ms = v => v === undefined || (Number.isSafeInteger(v) && v >= 0 && v <= 30*86400000)
  function record(account, event) {
    check(event && typeof event === "object" && KINDS.includes(event.kind))
    check(event.kind !== "return" || KINDS.slice(0,2).includes(event.from))
    check(event.reason === undefined || REASONS.includes(event.reason))
    check(typeof event.screen === "string" && /^[\w.]{0,80}$/.test(event.screen))
    check(Array.isArray(event.actions) && event.actions.length <= 5 && event.actions.every(a => typeof a === "string" && a.length <= 40))
    check(ms(event.screenMs) && ms(event.backMs))
    const body = { kind:event.kind, from:event.from, screen:event.screen, title:field(event.title ?? "",40), reason:event.reason,
      note:event.note === undefined ? undefined : field(event.note,100), actions:event.actions, screenMs:event.screenMs, backMs:event.backMs }
    const now = Date.now()
    db.prepare("DELETE FROM events WHERE at < ?").run(now - 90*86400000)
    db.prepare("INSERT INTO events VALUES (?,?,?)").run(now, hash(salt+account).slice(0,8), JSON.stringify(body))
    return { ok:true }
  }
  const fallbacks = () => db.prepare("SELECT at, who, body FROM events WHERE at >= ? ORDER BY at DESC, rowid DESC LIMIT 500")
    .all(Date.now() - 30*86400000).map(r => ({ at:r.at, who:r.who, ...JSON.parse(r.body) }))
  const members = () => {
    const result = {...users}
    for (const row of db.prepare("SELECT * FROM members").all()) {
      const base = users[row.account]
      check(!base || base.id === row.id, "직원 계정이 설정과 다릅니다.")
      if (!base?.admin) result[row.account] = { id:row.id, hash:row.hash ?? base?.hash, disabled:!!row.disabled }
    }
    for (const p of db.prepare("SELECT * FROM profiles").all()) {
      if (result[p.account]) result[p.account] = { ...result[p.account], ...p }
    }
    return result
  }

  function syncProfile(account, profile, accounts) {
    const login = field(profile.login,128)
    const name = field(profile.name,80)
    check(login && !accounts[account]?.disabled)
    if (!accounts[account]) {
      let id = "user_" + account.split(":")[1]
      const used = new Set(Object.values(accounts).map(u => u.id))
      while (used.has(id)) id += "_"
      db.prepare("INSERT INTO members VALUES (?,?,NULL,0)").run(account,id)
    }
    const before = accounts[account]
    if (before?.login !== login || before.name !== name || Date.now()-before.last >= 60000) {
      db.prepare("INSERT INTO profiles(account,login,name,last) VALUES(?,?,?,?) ON CONFLICT(account) DO UPDATE SET login=excluded.login,name=excluded.name,last=excluded.last")
        .run(account,login,name,Date.now())
      return members()
    }
    return accounts
  }

  function mentionNames(accounts) {
    const people = Object.values(accounts)
    const used = new Set(people.map(u=>u.id))
    const names = new Map()
    for (const u of people) {
      const base = u.alias || (u.name || u.login || u.id).replace(/[^가-힣\w.-]/gu,"").replace(/\.+$/,"").slice(0,32) || u.id
      let tag = base
      if (used.has(tag) && tag !== u.id) tag = base+"_"+u.account.split(":")[1]
      while (used.has(tag) && tag !== u.id) tag += "_"
      used.add(tag)
      names.set(u.id,tag)
    }
    return Object.fromEntries(names)
  }
  const directory = join(dirname(resolve(path)), "backups")
  const latest = () => path !== ":memory:" && readdirSync(dirname(resolve(path))).includes("backups")
    ? readdirSync(directory).filter(n => /^memo-\d{13}\.sqlite$/.test(n)).sort().at(-1) : null
  function backup() {
    check(path !== ":memory:", "파일 DB가 필요합니다.")
    mkdirSync(directory, {recursive:true})
    const name = "memo-" + Date.now() + ".sqlite"
    db.prepare("VACUUM INTO ?").run(join(directory,name))
    return name
  }
  let phones=phoneLines(db,runtime)
  // 서버 업데이트 후 LG 모듈을 설치해도 다음 관리 요청에서 인식한다.
  function detectPhones() {
    if (runtime) return
    runtime=centrexRuntime(path)
    if (runtime) {
      phones.close()
      phones=phoneLines(db,runtime)
    }
  }
  function manage(req, accounts, local=false, actor) {
    if (req.op==="admin.phones" || req.op==="admin.phoneSave") detectPhones()
    if (req.op==="admin.phones") return phones.status()
    const authorizeSettings=()=>{
      const current=members()
      const key=actor ?? req.account
      const role=access(key)
      check(current[key] && !current[key].disabled && (actor ? !!role.login && role.login===current[key].login : role.legacy),
        "관리 권한이 변경되었습니다.")
      return current
    }
    if(req.op==="admin.phoneSave") return phones.save(req,authorizeSettings)
    if(req.op==="admin.beeperSave") {
      check(monitor,"메모 서버를 업데이트하세요.")
      return monitor.save(req.apiKey,authorizeSettings).then(()=>manage({op:"admin.status"},members(),local,actor))
    }
    if(req.op==="admin.imageSave") return images.save(req.store,authorizeSettings).then(()=>manage({op:"admin.status"},members(),local,actor))
    const { op, target } = req
    if (op === "admin.grant" || op === "admin.revoke") {
      check(local && typeof target === "string" && Object.hasOwn(accounts,target))
      const user = accounts[target]
      const current = access(target)
      const granting = op === "admin.grant"
      if (granting) {
        check(!user.disabled && !current.login && user.login && user.login === req.login,
          "접속 정보가 변경되었습니다. 새로고침 후 다시 확인하세요.")
      } else check(current.legacy || current.login, "이미 해제된 계정입니다.")
      db.prepare("INSERT OR REPLACE INTO admins VALUES (?,?)").run(target,granting ? user.login : null)
    } else if (op === "admin.backup") backup()
    else if (op === "admin.check" || op === "admin.apply") {
      check(releases, "업데이트 서비스가 연결되지 않았습니다.")
      releases.command(op, req.version)
    } else if (op !== "admin.status") {
      check(typeof target === "string" && /^\d+:\d+$/.test(target) && target.split(":")[0] === company)
      const old = accounts[target]
      check(old && !old.admin && !access(target).login, "관리자 계정은 보호됩니다.")
      if (op === "admin.rename") {
        const alias = field(req.id,32)
        check(/^[가-힣\w.-]+$/u.test(alias) && !alias.endsWith(".") && old.login, "표시 이름을 확인하세요.")
        const existing = mentionNames(accounts)
        check(!Object.values(accounts).some(u => u.id !== old.id && (u.id === alias || existing[u.id] === alias)), "이미 사용 중인 이름입니다.")
        db.prepare("UPDATE profiles SET alias=? WHERE account=?").run(alias,target)
      } else {
        check(op === "admin.disable" || op === "admin.enable")
        db.prepare("INSERT INTO members VALUES (?,?,NULL,?) ON CONFLICT(account) DO UPDATE SET disabled=excluded.disabled")
          .run(target,old.id,op === "admin.disable" ? 1 : 0)
      }
    }
    const updated = members()
    const names = mentionNames(updated)
    const staff = Object.entries(updated).map(([account,u]) => {
      const role = access(account)
      return { account, id:names[u.id], login:role.login ?? u.login, name:u.name, last:u.last,
        admin:!!role.login, legacy:role.legacy, protected:!!u.admin, disabled:!!u.disabled }
    })
    if (actor && access(actor).login !== accounts[actor].login) return { staff, local, rolesOnly:true }
    return { staff, local, uptime:Math.floor(process.uptime()), backup:latest(), version:releases?.version ?? "직접 실행",
      deployment:{beeper:monitor?.status(),signal:releases?.signal,now:Date.now(),devices:db.prepare("SELECT * FROM deployments ORDER BY seen DESC LIMIT 200").all()
        .map(({device,account,running,disk,seen})=>({id:device.slice(0,8),name:updated[account]?.name || "직원",running,disk,seen}))},
      phoneAlerts:phones.status().lines.filter(line=>line.enabled && (line.blocked || line.state==="module")).map(line=>line.slot),
      images:images.status(),
      update:releases?.status ?? null,
      pending:all().filter(n => n.pending).length, fallbacks:fallbacks() }
  }
  const all = () => db.prepare("SELECT body FROM notes").all().map(r => JSON.parse(r.body)).sort((a,b) => b.updated - a.updated)
  const read = (id) => JSON.parse(db.prepare("SELECT body FROM notes WHERE id=?").get(id)?.body ?? "null")
  function handle(account, token, req, local=false) {
    // 전용 요청을 사용해 구버전 서버가 비공개 메모를 공개로 등록하지 못하게 한다.
    const { id } = req
    const op = req.op === "createPrivate" ? "create" : req.op
    const admin = typeof op === "string" && op.startsWith("admin.")
    const deny = () => { throw Object.assign(new Error("접근 권한을 확인해 주세요."),{status:403}) }
    if (typeof account !== "string" || !/^[1-9]\d*:[1-9]\d*$/.test(account) || account.split(":")[0] !== company) deny()
    let accounts = members()
    if (accounts[account]?.disabled) deny()
    if (admin && token) {
      const owner = users[account]
      if (!access(account).legacy || owner.hash !== hash(token)) deny()
      return manage({...req,account},accounts)
    }
    if (!token && req.profile) {
      // v0.1.9 이전 탭은 직원별 user_id와 함께 공용 user_m_no를 보낸다.
      // 목록 및 쓰기 모두 v0.1.10의 직원 키로 연결해 관리자 프로필 덮어쓰기를 막는다.
      if (account === "1042:2511" && req.profile.login !== "334061") {
        const login = req.profile.login
        if (typeof login !== "string" || !/^[1-9]\d{0,15}$/.test(login) || !Number.isSafeInteger(Number(login))) deny()
        account = "1042:9" + login.padStart(16,"0")
        if (accounts[account]?.disabled) deny()
      }
      if (op === "list") accounts = syncProfile(account,req.profile,accounts)
      if (!accounts[account]?.login || accounts[account].login !== req.profile.login) deny()
    } else if (!token || accounts[account]?.hash !== hash(token)) deny()
    const user = accounts[account]
    const authorized = !!user.login && access(account).login === user.login
    if (admin) {
      const assignment = op === "admin.grant" || op === "admin.revoke"
      if (assignment ? !local : !authorized && !(local && op === "admin.status")) deny()
      return manage(req,accounts,local,account)
    }
    if (op==="deployment.report") {
      const {device,running,disk,observed}=req
      check(typeof device==="string" && /^[a-f0-9]{32}$/.test(device) && releaseVersion(running) &&
        (disk===null || releaseVersion(disk)) && releaseVersion(observed))
      const previous=db.prepare("SELECT * FROM deployments WHERE device=?").get(device)
      if (!previous || previous.account!==account || previous.running!==running || previous.disk!==disk || Date.now()-previous.seen>=15000) {
        db.prepare("INSERT OR REPLACE INTO deployments VALUES (?,?,?,?,?)").run(device,account,running,disk,Date.now())
        db.exec("DELETE FROM deployments WHERE device IN (SELECT device FROM deployments ORDER BY seen DESC LIMIT -1 OFFSET 200)")
      }
      return {version:releases?.version}
    }
    if (op==="sms.accounts" || op==="sms.send" || op==="sms.status") return sms(req,account,()=>phones.outlets(account).length>0)
    if (op==="image.sign") {
      if (req.replaces===undefined) return images(req,account,shelf.vacant(req.sha256,req.type))
      check(authorized,"이미지 덮어쓰기는 관리자만 할 수 있습니다.")
      check(isImage(req.sha256,req.type))
      return images(req,account,"versions/"+imageFile(req.sha256,req.type))
    }
    // 저장소 연결이 끊겨도 보관한 이미지는 꺼내 쓴다. library가 없으면 보관함을 모르는 이전 서버다.
    if (op==="image.config") { const config=images(req,account); return {...config,library:config.ready || shelf.any()} }
    if (op==="phone.lines") return phones.outlets(account)
    if (op==="phone.dial") return phones.dial(account,req)
    if (op==="phone.history") return phones.incoming(account,true)
    if (op==="phone.answer") return phones.answer(account,id)
    if (op==="phone.incoming") return phones.incoming(account)
    const staff = Object.values(accounts).filter(u => !u.disabled).map(u => u.id)
    const by = user.id
    const names = mentionNames(accounts)
    const logins = Object.fromEntries(Object.values(accounts).filter(u=>!u.disabled).map(u=>[u.id,u.login]))
    if (op === "event") return record(account, req.event)
    if (typeof op === "string" && op.startsWith("image.")) {
      const name = ({ quick, shared, ...image }) => ({ ...image, by:names[image.by] ?? "", ...(shared && { shared:{ version:shared.version, at:shared.at, by:names[shared.by] ?? "",
        previous:shared.previous.map(({ file, ...old }) => ({ ...old, by:names[old.by] ?? "", url:image.url.replace(/[^/]+$/, "versions/" + file) })) } }) })
      const send = result => result.images ? { ...result, images:result.images.map(name) } : result
      const result = shelf(req, by, authorized)
      return result instanceof Promise ? result.then(send) : send(result)
    }
    if (typeof op === "string" && op.startsWith("price.")) {
      const name = id => names[id] ?? ""
      const send = run => ({ ...run, by:name(run.by), log:run.log.map(entry => ({ ...entry, by:name(entry.by) })) })
      const result = prices(req, by)
      return { ...result, ...(result.run ? { run:send(result.run) } : {}), ...(result.runs ? { runs:result.runs.map(send) } : {}) }
    }
    if (typeof op === "string" && op.startsWith("recheck.")) return rechecks(req, by, staff)
    if (op === "list") return { prices:prices.summary(), rechecks:rechecks.list(), privateNotes:true, consultationNotes:true, consultation:true, deployment:!!releases?.signal, phoneAssigned:phones.status().lines.some(l=>l.enabled && l.accounts.includes(account)), completionActions:true, messageActions:true, receiptDeletion:true, importantActions:true, notices:true, erpFlags:true, holdFlags:true, me:by, staff, names, logins, notes:all().filter(n => !n.privateOwner || n.privateOwner === account), flags:flags(),
      beeperAlert:authorized?monitor?.status().alert:undefined, admin:token ? access(account).legacy : authorized, assignRoles:local }
    if (op === "flag") {
      check(req.reason === undefined || req.reason === "hold")
      const memo = field(req.memo, 20), target = field(req.target, 30)
      check(/^[1-9]\d*$/.test(memo) && /^[1-9]\d*$/.test(target) && ["uniq","ol_shop_no","prod_no"].includes(req.code))
      check(typeof req.important === "boolean")
      const exists = !!db.prepare("SELECT memo FROM flags WHERE memo=?").get(memo)
      check(exists !== req.important, "메모 상태를 다시 확인해 주세요.")
      if (req.important) db.prepare("INSERT INTO flags VALUES (?,?)").run(memo, JSON.stringify({ code:req.code, target, by, at:Date.now(), author:names[by], ...(req.reason ? { reason:req.reason } : {}) }))
      else db.prepare("DELETE FROM flags WHERE memo=?").run(memo)
      return { flags:flags() }
    }
    // 한 프로세스에서 읽기부터 갱신까지 동기적으로 처리한다. ERP 호출 전에도 접수 상태를 디스크에 남긴다.
    const now = Date.now()
    const note = op === "create" ? { id: randomUUID(), created: now, messages: [], version: 0 } : read(field(id, 36))
    check(note && (!note.privateOwner || note.privateOwner === account), "메모를 찾을 수 없습니다.")
    if (req.op === "createPrivate") note.privateOwner = account
    if (note.privateOwner) {
      check(op !== "claim" && !req.auto && req.source !== "phone", "비공개 메모는 주문이나 전화상담에 연결할 수 없습니다.")
    }
    // 확인: 버튼을 누르거나, 답글을 쓰거나, 완료했을 때. 열어 본 것만으로는 확인하지 않는다.
    const confirm = through => {
      for (const m of note.messages) if (m.to.includes(by) && through >= m.seq && !m.seen.includes(by)) m.seen.push(by)
      if (note.notice && !note.notice.seen.includes(by)) note.notice.seen.push(by)
    }
    // 공지는 모두가 읽는 일반 메모다. 주문이나 전화상담에 접수되는 메모에는 붙이지 않는다.
    const post = () => {
      check(!note.privateOwner && !note.auto && !note.link && !note.pending && note.source !== "phone" && req.source !== "phone",
        "비공개 메모와 주문·전화상담 메모는 공지로 올릴 수 없습니다.")
      note.notice = {by,at:now,author:names[by],seen:[by]}
      delete note.important
    }
    // 접수한 메모는 원본이 플토 주문에 있다. 주문에서 지웠거나 더 필요 없으면 작성자나 접수한 직원이 사내 기록을 지운다.
    // 접수한 뒤에는 대화가 바뀌지 않으므로 고정만 달라진 이전 버전으로도 지울 수 있다.
    if (op === "discard") {
      check(note.link && req.uniq === note.link.uniq, "주문에 접수된 메모만 삭제할 수 있습니다.")
      check(note.link.by === by || note.messages[0]?.by === by, "메모를 작성하거나 주문에 접수한 직원만 삭제할 수 있습니다.")
      db.prepare("DELETE FROM notes WHERE id=?").run(note.id)
      return {id:note.id,deleted:true}
    }
    if (op === "seen") confirm(req.through)
    else {
      check(op === "create" || note.version === req.version, "다른 직원이 먼저 변경했습니다. 새로고침 후 확인해 주세요.")
      if (op === "complete" || op === "reopen") {
        check(!note.link && !note.pending && !note.auto, "일반 메모만 완료할 수 있습니다.")
        check(Boolean(note.completed) === (op === "reopen"), "메모 상태를 다시 확인해 주세요.")
        if (op === "complete") {
          confirm(Infinity)
          note.completed = {by,at:now,author:names[by]}
          delete note.important
          delete note.notice
        } else delete note.completed
      } else if (op === "important") {
        // 중요 표시는 완료 전까지 모든 직원의 메모 창 상단에 고정된다.
        check(!note.completed, "완료되지 않은 메모만 고정을 바꿀 수 있습니다.")
        check(typeof req.important === "boolean" && Boolean(note.important) !== req.important, "메모 상태를 다시 확인해 주세요.")
        if (req.important) {
          note.important = {by,at:now,author:names[by]}
          delete note.notice
        } else delete note.important
      } else if (op === "notice") {
        // 공지는 내릴 때까지 메모 창 위에 남고, 직원마다 확인하면 그 직원에게만 강조를 푼다.
        check(!note.completed, "완료되지 않은 메모만 공지로 올릴 수 있습니다.")
        check(typeof req.notice === "boolean" && Boolean(note.notice) !== req.notice, "메모 상태를 다시 확인해 주세요.")
        if (req.notice) post()
        else delete note.notice
      } else if (op === "release") {
        check(note.pending?.by === by && req.uniq === note.pending.uniq)
        delete note.pending
        note.auto = false
      } else if (op === "finish") {
        check(note.pending && req.uniq === note.pending.uniq)
        note.link = note.pending
        delete note.pending
      } else {
        check(!note.pending && !note.link, "이미 주문 접수가 진행되었어요.")
        if (note.completed) check(op === "editMessage" || op === "deleteMessage", "먼저 완료를 취소해 주세요.")
        if (op === "create" || op === "settings") {
          note.name = field(req.name, 60)
          note.phone = field(req.phone, 24).replace(/[\s()-]/g, "")
          note.compare = !note.privateOwner && req.compare === true
          note.auto = note.compare && req.auto === true
          check(!note.auto || !note.notice, "공지는 주문에 자동 접수할 수 없습니다. 공지를 먼저 해제해 주세요.")
          check((!note.phone && !note.compare) || /^0\d{8,10}$/.test(note.phone), "연락처를 확인해 주세요.")
        }
        if (op === "create" && req.important === true) note.important = {by,at:now,author:names[by]}
        if (op === "create" && req.notice === true) post()
        if (op === "reply") confirm(Infinity)
        const changing = op === "editMessage" || op === "deleteMessage"
        const message = changing && note.messages.find(m => m.seq === req.seq)
        if (changing) check(message && message.by === by, "본인이 작성한 메시지만 변경할 수 있습니다.")
        if (op === "deleteMessage") {
          note.lastSeq ??= note.messages.at(-1).seq
          note.messages = note.messages.filter(m => m !== message)
          if (!note.messages.length) {
            db.prepare("DELETE FROM notes WHERE id=?").run(note.id)
            return {id:note.id,deleted:true}
          }
        } else if (op === "create" || op === "reply" || op === "editMessage") {
          if ((op==="create" || op==="reply") && req.source==="phone") note.source="phone"
          const text = field(req.text, 1000)
          check(text && (message || note.messages.length < 100))
          const tags = [...text.matchAll(/(?:^|\s)@([가-힣\w.-]+)/gu)].map(m => m[1].replace(/\.+$/, ""))
          check(!note.privateOwner || !tags.length, "비공개 메모에서는 직원을 멘션할 수 없습니다.")
          const recipients = tags.map(tag => staff.find(id => names[id] === tag || id === tag))
          check(recipients.every(Boolean), "등록되지 않은 @아이디가 있습니다.")
          const to = staff.filter(id => id !== by && recipients.includes(id))
          if (message) {
            Object.assign(message,{text,to,seen:message.seen.filter(id => to.includes(id)),editedAt:now})
          } else {
            note.lastSeq = (note.lastSeq ?? note.messages.at(-1)?.seq ?? 0) + 1
            note.messages.push({ by, author:names[by], text, at:now, seq:note.lastSeq, to, seen:[] })
          }
        } else if (op === "claim") {
          const uniq = field(req.uniq, 30)
          check(/^[1-9]\d*$/.test(uniq))
          if (req.auto) check(note.auto && all().filter(n => n.compare && !n.completed && !n.link && n.phone === note.phone).length === 1,
            "같은 번호의 메모가 여러 건입니다. 직접 연결해 주세요.")
          check(!note.notice, "공지는 주문에 연결할 수 없습니다. 공지를 먼저 해제해 주세요.")
          note.pending = { uniq, number: field(req.number, 128), by, at: now }
        } else check(op === "settings")
      }
      note.updated = now
      note.version++
    }
    db.prepare("INSERT OR REPLACE INTO notes VALUES (?,?)").run(note.id, JSON.stringify(note))
    return note
  }
  function dailyBackup() {
    const last = latest()
    if (!last || Date.now() - Number(last.slice(5,18)) >= 86400000) backup()
  }
  return { handle, dailyBackup, close: () => {phones.close();db.close()} }
}

const relayOrigin = "https://plto-release-signal.master-b5e.workers.dev"
const releaseVersion = value => typeof value==="string" && /^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(value)
const newer = (a,b) => releaseVersion(a) && (!releaseVersion(b) || a.localeCompare(b,"en",{numeric:true})>0)

export function releaseListener(releases,key,origin=relayOrigin,Socket=WebSocket) {
  const state={status:"연결 중",target:releases.version}
  const waiting=new Set()
  let ws,retry,pulse,recheck,closed=false,attempt=0,alive
  function wait(version,res) {
    const finish=()=>{
      clearTimeout(timer)
      waiting.delete(finish)
      if(!res.destroyed) res.end(JSON.stringify({version:state.target}))
    }
    const timer=setTimeout(finish,20000)
    if (newer(state.target,version)) return finish()
    waiting.add(finish)
    res.once("close",()=>{clearTimeout(timer);waiting.delete(finish)})
  }
  function connect() {
    if(closed) return
    let socket
    function reconnect() {
      if(closed || socket!==ws) return
      ws=undefined
      clearInterval(pulse)
      state.status="재연결 대기"
      retry=setTimeout(connect,Math.min(60000,2000*2**Math.min(attempt++,5)))
    }
    try {
      socket=ws=new Socket(origin.replace(/^https:/,"wss:")+"/updates")
      alive=true
      pulse=setInterval(()=>{
        if(!alive || socket.readyState!==1) {reconnect();socket.close();return}
        alive=false
        socket.send("ping")
      },30000)
      socket.onopen=()=>{if(socket===ws){attempt=0;state.status="연결됨"}}
      socket.onclose=reconnect
      socket.onerror=()=>{reconnect();socket.close()}
      socket.onmessage=({data})=>{
        if (closed || ws!==socket || typeof data!=="string" || data.length>512) return
        if (data==="pong") {alive=true;return}
        try {
          const {version,signature}=JSON.parse(data)
          if(!newer(version,state.target) || !verify(null,Buffer.from("plto-release-v1\n"+version),key,Buffer.from(signature,"base64"))) return
          state.target=version
          state.received=Date.now()
          for(const finish of waiting) finish()
          releases.command("admin.check")
          // 신호는 파일 공개 직후에 온다. GitHub의 최신 주소가 바뀌거나 다운로드가 될 때까지 5초마다, 최대 5분 동안 다시 확인한다.
          clearInterval(recheck)
          let left=60
          recheck=setInterval(()=>{
            // 알린 버전을 찾았으면 적용은 관리자 프로세스가 맡는다. 적용에 실패한 버전도 다시 받지 않는다.
            if(!left-- || !newer(state.target,releases.version) || !newer(state.target,releases.status?.available)) return clearInterval(recheck)
            releases.command("admin.check")
          },5000)
        } catch { /* ignore invalid messages */ }
      }
    } catch { reconnect() }
  }
  if(key && /^https:\/\/[a-z0-9.-]+\.workers\.dev$/.test(origin)) connect()
  else state.status="주기 확인"
  return {state,wait,close(){
    closed=true
    clearTimeout(retry)
    clearInterval(recheck)
    clearInterval(pulse)
    ws?.close()
    for(const finish of waiting) finish()
  }}
}

export function start(config, releases) {
  const { host = "127.0.0.1", port = 8743, cert, key } = config
  check((cert && key) || host === "127.0.0.1", "사내망 서비스에는 HTTPS 인증서가 필요합니다.")
  const tokenPath=config.beeperTokenFile ?? join(dirname(config.database),"beeper.token")
  const monitor=beeperMonitor(tokenPath)
  const store = createStore(config.database, config.users, releases, config.company, centrexRuntime(config.database),
    smsGateway(tokenPath),monitor,imageGateway(config.imageStoreFile ?? join(dirname(config.database),"r2.json")))
  const channel=releases && releaseListener(releases,config.updatePublicKey ? createPublicKey(readFileSync(config.updatePublicKey)) : null,config.releaseSignal ?? relayOrigin)
  if(channel) releases.signal=channel.state
  const listener = async (req, res) => {
    const ip = req.socket.remoteAddress?.replace(/^::ffff:/,"")
    if (ip !== "127.0.0.1" && ip !== "::1" && !/^192\.168\.0\.\d+$/.test(ip)) return res.writeHead(403).end()
    res.setHeader("Cache-Control", "no-store")
    res.setHeader("Content-Type", "application/json")
    if (channel && req.method==="GET" && req.url==="/deployment" && !req.headers.origin &&
        releaseVersion(req.headers["x-plto-version"])) return channel.wait(req.headers["x-plto-version"],res)
    if (req.headers.origin !== "https://app.playauto.io" || req.url !== "/memos") return res.writeHead(403).end()
    res.setHeader("Access-Control-Allow-Origin", req.headers.origin)
    res.setHeader("Access-Control-Allow-Headers", "Authorization,Content-Type")
    res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS")
    res.setHeader("Access-Control-Allow-Private-Network", "true")
    if (req.method === "OPTIONS") return res.writeHead(204).end()
    if (req.method !== "POST") return res.writeHead(405).end()
    try {
      const parts = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        check(size <= 16384)
        parts.push(chunk)
      }
      const body = JSON.parse(Buffer.concat(parts).toString())
      // 직접 연결된 서버 PC만 권한을 지정한다. 요청 본문이나 전달 헤더로 로컬 여부를 결정하지 않는다.
      const local = ip === req.socket.localAddress?.replace(/^::ffff:/,"") &&
        !("forwarded" in req.headers || "x-forwarded-for" in req.headers || "x-real-ip" in req.headers)
      const result = await store.handle(body.account, req.headers.authorization?.match(/^Bearer (.+)$/)?.[1] ?? "", body, local)
      if (body.op==="deployment.report" && channel) {
        if (body.quick===true) return res.end(JSON.stringify({version:channel.state.target}))
        return channel.wait(body.observed,res)
      }
      res.end(JSON.stringify(result))
    } catch (err) {
      res.writeHead(err.status || 400).end(JSON.stringify({ error: err.status ? err.message : "메모 요청을 처리하지 못했습니다." }))
    }
  }
  const server = cert ? https({ cert: readFileSync(cert), key: readFileSync(key) }, listener) : http(listener)
  server.once("listening",()=>{
    void monitor.poll()
    const timer=setInterval(()=>void monitor.poll(),60000)
    timer.unref()
    server.on("close",()=>clearInterval(timer))
  })
  server.on("close", store.close)
  if (config.dailyBackup === true) {
    const run = () => {
      try { store.dailyBackup() }
      catch { console.error("공동 메모 백업 실패 · 저장 경로와 권한을 확인하세요.") }
    }
    server.once("listening",run)
    const timer = setInterval(run,3600000)
    server.on("close",()=>clearInterval(timer))
  }
  // 관리자에 의한 교체 시 장기 요청이 서버 종료와 백업을 지연시키지 않도록 해제한다.
  if (channel) {
    const close=server.close.bind(server)
    server.close=callback=>{channel.close();return close(callback)}
  }
  return server.listen(port, host)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === "key") {
    const token = randomBytes(32).toString("hex")
    console.log({ token, hash: hash(token) })
  } else start(JSON.parse(readFileSync(process.argv[2], "utf8").replace(/^\uFEFF/, "")))
}
