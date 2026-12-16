import { DatabaseSync } from "node:sqlite"
import { randomUUID, randomBytes, createHash } from "node:crypto"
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

export function createStore(path, users, releases) {
  const staff = Object.values(users).map(u => u.id)
  check(staff.length && new Set(staff).size === staff.length &&
    staff.every(id => /^[가-힣\w.-]{1,32}$/u.test(id)) &&
    new Set(Object.values(users).map(u => u.hash)).size === staff.length &&
    Object.values(users).every(u => /^[a-f0-9]{64}$/.test(u.hash)), "직원 ID와 키 해시 설정을 확인하세요.")
  const tenants = new Set(Object.keys(users).map(key => key.split(":")[0]))
  check(tenants.size === 1 && Object.keys(users).every(key => /^\d+:\d+$/.test(key)), "한 서버에는 같은 회사의 계정만 등록하세요.")
  const db = new DatabaseSync(path)
  db.exec("CREATE TABLE IF NOT EXISTS notes (id TEXT PRIMARY KEY, body TEXT); CREATE TABLE IF NOT EXISTS owner (company TEXT PRIMARY KEY)")
  const company = [...tenants][0]
  const owner = db.prepare("SELECT company FROM owner").get()
  if (!owner) db.prepare("INSERT INTO owner VALUES (?)").run(company)
  else check(owner.company === company, "다른 회사의 데이터베이스입니다.")
  db.exec("CREATE TABLE IF NOT EXISTS members (account TEXT PRIMARY KEY, id TEXT UNIQUE, hash TEXT, disabled INTEGER)")
  const members = () => {
    const result = {...users}
    for (const row of db.prepare("SELECT * FROM members").all()) {
      const base = users[row.account]
      check(!base || base.id === row.id, "직원 계정이 설정과 다릅니다.")
      if (!base?.admin) result[row.account] = { id:row.id, hash:row.hash ?? base?.hash, disabled:!!row.disabled }
    }
    return result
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
  function manage(req, accounts) {
    const { op, target } = req
    let token
    if (op === "admin.backup") backup()
    else if (op === "admin.check" || op === "admin.apply") {
      check(releases, "업데이트 서비스가 연결되지 않았습니다.")
      releases.command(op, req.version)
    } else if (op !== "admin.status") {
      check(typeof target === "string" && /^\d+:\d+$/.test(target) && target.split(":")[0] === company)
      const old = accounts[target]
      check(!old?.admin, "관리자 계정은 서버 설정에서 보호됩니다.")
      if (op === "admin.add") {
        check(!old && typeof req.id === "string" && /^[가-힣\w.-]{1,32}$/u.test(req.id) &&
          !req.id.endsWith(".") && !Object.values(accounts).some(u => u.id === req.id), "계정 번호와 멘션 ID를 확인하세요.")
      } else check(old && ["admin.rotate","admin.disable","admin.enable"].includes(op))
      if (op === "admin.add" || op === "admin.rotate") token = randomBytes(32).toString("hex")
      const disabled = op === "admin.disable" || (op === "admin.rotate" && old.disabled)
      db.prepare("INSERT INTO members VALUES (?,?,?,?) ON CONFLICT(account) DO UPDATE SET hash=COALESCE(excluded.hash,members.hash),disabled=excluded.disabled")
        .run(target,old?.id ?? req.id,token ? hash(token) : null,disabled ? 1 : 0)
    }
    return { token, uptime:Math.floor(process.uptime()), backup:latest(), version:releases?.version ?? "직접 실행",
      update:releases?.status ?? null,
      staff:Object.entries(members()).map(([account,u]) => ({ account, id:u.id, admin:u.admin === true, disabled:!!u.disabled })),
      pending:all().filter(n => n.pending).length }
  }
  const all = () => db.prepare("SELECT body FROM notes").all().map(r => JSON.parse(r.body)).sort((a,b) => b.updated - a.updated)
  const read = (id) => JSON.parse(db.prepare("SELECT body FROM notes WHERE id=?").get(id)?.body ?? "null")
  function handle(account, token, req) {
    const accounts = members()
    const user = accounts[account]
    if (!user || user.disabled || user.hash !== hash(token))
      throw Object.assign(new Error("계정과 연결 키를 확인해 주세요."),{status:403})
    const staff = Object.values(accounts).filter(u => !u.disabled).map(u => u.id)
    const by = user.id
    const { op, id } = req
    if (op === "list") return { me: by, staff, notes: all(), admin:user.admin === true }
    if (typeof op === "string" && op.startsWith("admin.")) {
      check(user.admin === true, "관리자 권한이 필요합니다.")
      return manage(req, accounts)
    }
    // 한 프로세스에서 읽기부터 갱신까지 동기적으로 처리한다. ERP 호출 전에도 접수 상태를 디스크에 남긴다.
    const now = Date.now()
    const note = op === "create" ? { id: randomUUID(), created: now, messages: [], version: 0 } : read(field(id, 36))
    check(note, "메모를 찾을 수 없습니다.")
    if (op === "seen") {
      for (const m of note.messages) if (m.to.includes(by) && req.through >= m.seq && !m.seen.includes(by)) m.seen.push(by)
    } else {
      check(op === "create" || note.version === req.version, "다른 직원이 먼저 변경했습니다. 새로고침 후 확인해 주세요.")
      if (op === "release") {
        check(note.pending?.by === by && req.uniq === note.pending.uniq)
        delete note.pending
        note.auto = false
      } else if (op === "finish") {
        check(note.pending && req.uniq === note.pending.uniq)
        note.link = note.pending
        delete note.pending
      } else {
        check(!note.pending && !note.link, "이미 주문 접수가 진행되었어요.")
        if (op === "create" || op === "settings") {
          note.name = field(req.name, 60)
          note.phone = field(req.phone, 24).replace(/[\s()-]/g, "")
          note.compare = req.compare === true
          note.auto = note.compare && req.auto === true
          check((!note.phone && !note.compare) || /^0\d{8,10}$/.test(note.phone), "연락처를 확인해 주세요.")
        }
        if (op === "create" || op === "reply") {
          const text = field(req.text, 1000)
          check(text && note.messages.length < 100)
          const tags = [...text.matchAll(/(?:^|\s)@([가-힣\w.-]+)/gu)].map(m => m[1].replace(/\.+$/, ""))
          check(tags.every(tag => staff.includes(tag)), "등록되지 않은 @아이디가 있습니다.")
          note.messages.push({ by, text, at: now, seq: note.messages.length+1, to: staff.filter(id => id !== by && tags.includes(id)), seen: [] })
        } else if (op === "claim") {
          const uniq = field(req.uniq, 30)
          check(/^[1-9]\d*$/.test(uniq))
          if (req.auto) check(note.auto && all().filter(n => n.compare && !n.link && n.phone === note.phone).length === 1,
            "같은 번호의 메모가 여러 건입니다. 직접 연결해 주세요.")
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
  return { handle, dailyBackup, close: () => db.close() }
}

export function start(config, releases) {
  const { host = "127.0.0.1", port = 8743, cert, key } = config
  check((cert && key) || host === "127.0.0.1", "사내망 서비스에는 HTTPS 인증서가 필요합니다.")
  const store = createStore(config.database, config.users, releases)
  const listener = async (req, res) => {
    res.setHeader("Cache-Control", "no-store")
    res.setHeader("Content-Type", "application/json")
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
      const result = store.handle(body.account, req.headers.authorization?.match(/^Bearer (.+)$/)?.[1] ?? "", body)
      res.end(JSON.stringify(result))
    } catch (err) {
      res.writeHead(err.status || 400).end(JSON.stringify({ error: err.status ? err.message : "메모 요청을 처리하지 못했습니다." }))
    }
  }
  const server = cert ? https({ cert: readFileSync(cert), key: readFileSync(key) }, listener) : http(listener)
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
  return server.listen(port, host)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === "key") {
    const token = randomBytes(32).toString("hex")
    console.log({ token, hash: hash(token) })
  } else start(JSON.parse(readFileSync(process.argv[2], "utf8").replace(/^\uFEFF/, "")))
}
